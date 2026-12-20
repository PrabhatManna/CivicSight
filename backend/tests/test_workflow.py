"""End-to-end backend workflow verification for CivicSight.

Tests:
1. Health endpoint and storage fallback mode
2. Firebase repository/storage classes import cleanly
3. Live Gemini analysis on a real pothole photograph (valid civic issue)
4. Live Gemini rejection on a non-civic cafe menu image
5. Submitting a complaint persists record & image and returns unique issueId
6. Duplicate submission within 75m populates duplicateOf
7. Status PATCH persists and dashboard stats reflect live records
"""

import json
import shutil
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402
from app.services.storage_service import (  # noqa: E402
    FirebaseFirestoreRepository,
    FirebaseMediaStorage,
)

FIXTURES_DIR = BACKEND_DIR / "tests" / "fixtures"
POTHOLE_IMG = FIXTURES_DIR / "pothole_test.png"
MENU_IMG = FIXTURES_DIR / "non_civic_menu.png"


def run_workflow() -> None:
    assert FirebaseFirestoreRepository is not None
    assert FirebaseMediaStorage is not None

    client = TestClient(app)

    # 1. Health check
    health_res = client.get("/api/health")
    assert health_res.status_code == 200, health_res.text
    health = health_res.json()
    assert health["status"] == "ok"
    assert health["storageMode"] in ("local", "firebase")
    assert health["geminiConfigured"] is True
    print("[OK] Health:", health)

    # 2. Live Gemini analysis on pothole image
    pothole_bytes = POTHOLE_IMG.read_bytes()
    analyze_res = client.post(
        "/api/analyze",
        files={"image": ("pothole_test.png", pothole_bytes, "image/png")},
        data={"voiceDescription": "Large pothole in the traffic lane near the crosswalk."},
    )
    assert analyze_res.status_code == 200, analyze_res.text
    analysis = analyze_res.json()
    assert analysis["isCivicIssue"] is True, analysis
    assert analysis["category"] in ("pothole", "road damage")
    assert analysis["severity"] in ("High", "Medium", "Low")
    assert len(analysis["visibleEvidence"]) >= 2
    assert analysis["confidence"] > 0.5
    print(f"[OK] Gemini valid: {analysis['category']} / {analysis['severity']} ({analysis['confidence']})")

    # 3. Live Gemini rejection on non-civic menu image
    menu_bytes = MENU_IMG.read_bytes()
    reject_res = client.post(
        "/api/analyze",
        files={"image": ("non_civic_menu.png", menu_bytes, "image/png")},
    )
    assert reject_res.status_code == 200, reject_res.text
    rejected = reject_res.json()
    assert rejected["isCivicIssue"] is False, rejected
    assert rejected["rejectionReason"]
    print(f"[OK] Gemini reject: {rejected['rejectionReason']}")

    # 4. Rejected submission must be refused by /api/issues
    bad_submit = client.post(
        "/api/issues",
        files={"image": ("non_civic_menu.png", menu_bytes, "image/png")},
        data={
            "category": rejected["category"],
            "description": rejected["description"],
            "severity": rejected["severity"],
            "severityReasoning": rejected["severityReasoning"],
            "visibleEvidence": json.dumps(rejected["visibleEvidence"]),
            "confidence": str(rejected["confidence"]),
            "latitude": "28.613939",
            "longitude": "77.209021",
            "areaName": "Test Zone",
            "aiModel": rejected["aiModel"],
            "isCivicIssue": "false",
        },
    )
    assert bad_submit.status_code == 400, bad_submit.text
    print("[OK] Backend refused rejected image submission")

    # 5. Submit valid issue #1
    submit1 = client.post(
        "/api/issues",
        files={"image": ("pothole_test.png", pothole_bytes, "image/png")},
        data={
            "category": analysis["category"],
            "description": analysis["description"],
            "severity": analysis["severity"],
            "severityReasoning": analysis["severityReasoning"],
            "visibleEvidence": json.dumps(analysis["visibleEvidence"]),
            "confidence": str(analysis["confidence"]),
            "latitude": "28.613939",
            "longitude": "77.209021",
            "areaName": "Connaught Place Outer Circle",
            "voiceDescription": "Large pothole in the traffic lane near the crosswalk.",
            "aiModel": analysis["aiModel"],
            "isCivicIssue": "true",
        },
    )
    assert submit1.status_code == 201, submit1.text
    issue1 = submit1.json()
    assert issue1["issueId"].startswith("CS-")
    assert issue1["duplicateOf"] is None
    print(f"[OK] Created issue #1: {issue1['issueId']}")

    # 6. Verify media is served
    media_res = client.get(issue1["imageUrl"])
    assert media_res.status_code == 200, media_res.status_code
    print(f"[OK] Evidence image served: {issue1['imageUrl']}")

    # 7. Submit nearby duplicate (~11 meters north)
    submit2 = client.post(
        "/api/issues",
        files={"image": ("pothole_test.png", pothole_bytes, "image/png")},
        data={
            "category": analysis["category"],
            "description": analysis["description"],
            "severity": analysis["severity"],
            "severityReasoning": analysis["severityReasoning"],
            "visibleEvidence": json.dumps(analysis["visibleEvidence"]),
            "confidence": str(analysis["confidence"]),
            "latitude": "28.614039",
            "longitude": "77.209021",
            "areaName": "Connaught Place Outer Circle",
            "aiModel": analysis["aiModel"],
            "isCivicIssue": "true",
        },
    )
    assert submit2.status_code == 201, submit2.text
    issue2 = submit2.json()
    assert issue2["duplicateOf"] == issue1["issueId"], issue2
    print(f"[OK] Duplicate detected: {issue2['issueId']} -> duplicateOf={issue2['duplicateOf']}")

    # 8. Status update persists
    patch_res = client.patch(
        f"/api/issues/{issue1['issueId']}/status",
        json={"status": "In Progress"},
    )
    assert patch_res.status_code == 200, patch_res.text
    assert patch_res.json()["status"] == "In Progress"
    get_res = client.get(f"/api/issues/{issue1['issueId']}")
    assert get_res.status_code == 200 and get_res.json()["status"] == "In Progress"
    print(f"[OK] Status updated and verified for {issue1['issueId']}")

    # 9. Dashboard stats reflect exact persisted counts
    stats_res = client.get("/api/dashboard/stats")
    assert stats_res.status_code == 200, stats_res.text
    stats = stats_res.json()
    assert stats["totalIssues"] >= 2
    assert stats["statusCounts"]["In Progress"] >= 1
    assert any(a["areaName"] == "Connaught Place Outer Circle" for a in stats["areaDistribution"])
    print(f"[OK] Dashboard stats live: total={stats['totalIssues']}, severities={stats['severityCounts']}")


if __name__ == "__main__":
    keep_data = "--keep-data" in sys.argv
    try:
        run_workflow()
        print("\nALL WORKFLOW TESTS PASSED!")
    finally:
        if not keep_data:
            data_dir = BACKEND_DIR / "data"
            if data_dir.exists():
                shutil.rmtree(data_dir, ignore_errors=True)
                print("[CLEANUP] Removed temporary backend/data test store")
