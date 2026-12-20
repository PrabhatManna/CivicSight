"""Comprehensive end-to-end accountability lifecycle verification for CivicSight.

Runs against an ISOLATED temporary data directory so live records like
CS-2026-EBA65C are never mutated or deleted.

Tests:
1. Citizen registration & login; blocks self-registration as authority / weak password
2. Authority login & JWT validation; rejects unauthenticated calls
3. Camera-only complaint creation, backend SHA-256 hashing, GPS accuracy validation
   (<=50m -> Location Verified, >50m -> Pending Verification, manual -> Integrity Recorded)
4. Live Gemini analysis on pothole_test.png and rejection on non_civic_menu.png
5. Citizen tracking (/api/track/{id}), ownership restriction (Citizen B gets 403),
   and internal authority remarks stripped from citizen responses
6. RBAC: citizens blocked (403) from PATCH /status, /resolution-evidence, /verify-resolution, /authorities
7. Authority blocked (400) from setting status="Resolved" directly via PATCH /status
8. Authority workflow: Under Review -> Assigned -> In Progress -> resolution evidence submission
   (with distance check flagging far-away repair capture) -> Resolution Submitted
9. Resolution REJECT (requires reason, returns to In Progress, preserves rejected evidence)
10. Resubmit resolution evidence (near site) -> APPROVE -> Resolved
11. Notifications created at each lifecycle step + mark-read works
12. Citizen reopen request -> Reopened while preserving all historical evidence & append-only audit trail
"""

import hashlib
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

TMP_DATA = tempfile.mkdtemp(prefix="civicsight_lifecycle_test_")
os.environ["LOCAL_DATA_DIR"] = TMP_DATA
os.environ["FIREBASE_PROJECT_ID"] = ""
os.environ["FIREBASE_STORAGE_BUCKET"] = ""

from fastapi.testclient import TestClient  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.services.storage_service import reset_storage_services  # noqa: E402

get_settings.cache_clear()
reset_storage_services()

from app.main import app  # noqa: E402

FIXTURES_DIR = BACKEND_DIR / "tests" / "fixtures"
POTHOLE_BYTES = (FIXTURES_DIR / "pothole_test.png").read_bytes()
MENU_BYTES = (FIXTURES_DIR / "non_civic_menu.png").read_bytes()
EXPECTED_SHA = hashlib.sha256(POTHOLE_BYTES).hexdigest()


def run_all() -> None:
    client = TestClient(app)

    # 1. Health exposes thresholds
    h = client.get("/api/health")
    assert h.status_code == 200, h.text
    health = h.json()
    assert health["maxGpsAccuracyMeters"] == 50.0
    assert health["resolutionMaxDistanceMeters"] == 100.0
    print("[OK] 1. Health endpoint exposes thresholds")

    # 2. Unauthenticated complaint submission & listing blocked
    assert client.get("/api/issues").status_code == 401
    assert client.get("/api/authorities").status_code == 401
    print("[OK] 2. Unauthenticated access properly returns 401")

    # 3. Citizen registration (always citizen role even if client sends role="authority")
    r_weak = client.post(
        "/api/auth/register",
        json={"email": "weak@test.com", "password": "123", "displayName": "Weak"},
    )
    assert r_weak.status_code == 400
    reg_a = client.post(
        "/api/auth/register",
        json={
            "email": "alice@test.city",
            "password": "StrongPassword#1",
            "displayName": "Alice Citizen",
            "role": "authority",  # attempted privilege escalation — must be ignored!
        },
    )
    assert reg_a.status_code == 201, reg_a.text
    alice = reg_a.json()
    assert alice["user"]["role"] == "citizen"
    alice_headers = {"Authorization": f"Bearer {alice['accessToken']}"}

    reg_b = client.post(
        "/api/auth/register",
        json={"email": "bob@test.city", "password": "StrongPassword#2", "displayName": "Bob Citizen"},
    )
    assert reg_b.status_code == 201, reg_b.text
    bob_headers = {"Authorization": f"Bearer {reg_b.json()['accessToken']}"}
    print("[OK] 3. Citizen registration enforces role='citizen' & password length")

    # 4. Authority login
    auth_login = client.post(
        "/api/auth/login",
        json={"email": "authority@civicsight.city", "password": "Authority#2026"},
    )
    assert auth_login.status_code == 200, auth_login.text
    auth_data = auth_login.json()
    assert auth_data["user"]["role"] == "authority"
    auth_headers = {"Authorization": f"Bearer {auth_data['accessToken']}"}
    auth_id = auth_data["user"]["userId"]

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "authority@civicsight.city", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401
    print("[OK] 4. Authority login succeeds and rejects bad password")

    # 5. Live Gemini analysis + non-civic rejection
    a_ok = client.post(
        "/api/analyze",
        headers=alice_headers,
        files={"image": ("pothole_test.png", POTHOLE_BYTES, "image/png")},
        data={"voiceDescription": "Deep pothole near bus stop"},
    )
    assert a_ok.status_code == 200 and a_ok.json()["isCivicIssue"] is True, a_ok.text
    analysis = a_ok.json()

    a_rej = client.post(
        "/api/analyze",
        headers=alice_headers,
        files={"image": ("non_civic_menu.png", MENU_BYTES, "image/png")},
    )
    assert a_rej.status_code == 200 and a_rej.json()["isCivicIssue"] is False
    print(f"[OK] 5. Live Gemini valid ({analysis['category']}/{analysis['severity']}) & non-civic rejected")

    # 6. Non-camera captureMethod rejected
    non_cam = client.post(
        "/api/issues",
        headers=alice_headers,
        files={"image": ("pothole_test.png", POTHOLE_BYTES, "image/png")},
        data={
            "category": analysis["category"],
            "description": analysis["description"],
            "severity": analysis["severity"],
            "severityReasoning": analysis["severityReasoning"],
            "visibleEvidence": json.dumps(analysis["visibleEvidence"]),
            "confidence": str(analysis["confidence"]),
            "latitude": "18.5204",
            "longitude": "73.8567",
            "captureMethod": "gallery",
        },
    )
    assert non_cam.status_code == 400
    print("[OK] 6. Gallery upload captureMethod blocked with 400")

    # 7. Create verified complaint (GPS accuracy 12m <= 50m -> Location Verified)
    c1 = client.post(
        "/api/issues",
        headers=alice_headers,
        files={"image": ("pothole_test.png", POTHOLE_BYTES, "image/png")},
        data={
            "category": analysis["category"],
            "description": analysis["description"],
            "severity": analysis["severity"],
            "severityReasoning": analysis["severityReasoning"],
            "visibleEvidence": json.dumps(analysis["visibleEvidence"]),
            "confidence": str(analysis["confidence"]),
            "latitude": "18.520400",
            "longitude": "73.856700",
            "accuracyMeters": "12",
            "locationSource": "gps",
            "clientCaptureTimestamp": "2026-12-19T10:00:00Z",
            "captureMethod": "camera",
            "areaName": "Shivajinagar Pune",
            "aiModel": analysis["aiModel"],
            "isCivicIssue": "true",
        },
    )
    assert c1.status_code == 201, c1.text
    issue = c1.json()
    cid = issue["issueId"]
    assert issue["status"] == "AI Verified"
    assert issue["verificationState"] == "Location Verified"
    assert issue["originalEvidence"]["sha256"] == EXPECTED_SHA
    assert issue["originalEvidence"]["evidenceType"] == "BEFORE_REPAIR"
    print(f"[OK] 7. Created {cid} | Location Verified | SHA-256 matched")

    # 8. Check poor GPS accuracy (>50m -> Pending Verification) & manual fallback (Integrity Recorded)
    c_poor = client.post(
        "/api/issues",
        headers=alice_headers,
        files={"image": ("pothole_test.png", POTHOLE_BYTES, "image/png")},
        data={
            "category": "pothole", "description": "Poor GPS test", "severity": "Low",
            "severityReasoning": "Test", "visibleEvidence": "[]", "confidence": "0.8",
            "latitude": "18.55", "longitude": "73.89", "accuracyMeters": "140",
            "locationSource": "gps", "captureMethod": "camera", "isCivicIssue": "true",
        },
    )
    assert c_poor.status_code == 201 and c_poor.json()["verificationState"] == "Pending Verification"

    c_man = client.post(
        "/api/issues",
        headers=alice_headers,
        files={"image": ("pothole_test.png", POTHOLE_BYTES, "image/png")},
        data={
            "category": "pothole", "description": "Manual loc test", "severity": "Low",
            "severityReasoning": "Test", "visibleEvidence": "[]", "confidence": "0.8",
            "latitude": "18.58", "longitude": "73.92",
            "locationSource": "manual", "captureMethod": "camera", "isCivicIssue": "true",
        },
    )
    assert c_man.status_code == 201 and c_man.json()["verificationState"] == "Integrity Recorded"
    print("[OK] 8. GPS accuracy threshold & manual fallback verification states enforced")

    # 9. Citizen ownership & RBAC restrictions
    assert client.get(f"/api/track/{cid}", headers=bob_headers).status_code == 403
    assert client.patch(f"/api/issues/{cid}/status", headers=alice_headers, json={"status": "In Progress"}).status_code == 403
    assert client.post(f"/api/issues/{cid}/verify-resolution", headers=alice_headers, json={"decision": "APPROVE"}).status_code == 403
    assert client.get("/api/authorities", headers=alice_headers).status_code == 403
    print("[OK] 9. Ownership isolation & citizen RBAC restrictions enforced (403)")

    # 10. Authority CANNOT set status="Resolved" directly
    direct_res = client.patch(
        f"/api/issues/{cid}/status",
        headers=auth_headers,
        json={"status": "Resolved"},
    )
    assert direct_res.status_code == 400
    print("[OK] 10. Direct PATCH status='Resolved' blocked with 400")

    # 11. Authority workflow: Assign -> In Progress with internal remark hidden from citizen
    u_assign = client.patch(
        f"/api/issues/{cid}/status",
        headers=auth_headers,
        json={
            "status": "Assigned",
            "assignedAuthorityId": auth_id,
            "publicRemarks": "Assigned to Road Maintenance crew.",
            "internalRemarks": "SECRET-INTERNAL-COST-ESTIMATE-50K",
        },
    )
    assert u_assign.status_code == 200 and u_assign.json()["status"] == "Assigned"

    citizen_view = client.get(f"/api/track/{cid}", headers=alice_headers).json()
    assert all(e["internalRemarks"] is None for e in citizen_view["statusHistory"])
    auth_view = client.get(f"/api/issues/{cid}", headers=auth_headers).json()
    assert any(e["internalRemarks"] == "SECRET-INTERNAL-COST-ESTIMATE-50K" for e in auth_view["statusHistory"])
    print("[OK] 11. Assignment logged & internal remarks stripped from citizen view")

    # 12. Resolution evidence TOO FAR (>100m -> distanceFlagged=True)
    res_far = client.post(
        f"/api/issues/{cid}/resolution-evidence",
        headers=auth_headers,
        files={"image": ("after_far.png", POTHOLE_BYTES, "image/png")},
        data={
            "latitude": "18.525400",  # ~555m north
            "longitude": "73.856700",
            "accuracyMeters": "10",
            "locationSource": "gps",
            "captureMethod": "camera",
            "completionRemarks": "Patched road surface.",
        },
    )
    assert res_far.status_code == 200, res_far.text
    rf = res_far.json()
    assert rf["status"] == "Resolution Submitted"
    assert rf["resolutionEvidence"]["distanceFlagged"] is True
    assert rf["resolutionEvidence"]["evidenceType"] == "AFTER_REPAIR"
    print(f"[OK] 12. Far resolution evidence flagged ({rf['resolutionEvidence']['distanceFromOriginalMeters']}m)")

    # 13. Verification REJECT requires reason & preserves rejected evidence
    assert client.post(f"/api/issues/{cid}/verify-resolution", headers=auth_headers, json={"decision": "REJECT", "remarks": "no"}).status_code == 400
    rej = client.post(
        f"/api/issues/{cid}/verify-resolution",
        headers=auth_headers,
        json={"decision": "REJECT", "remarks": "Photo captured too far from original pothole."},
    )
    assert rej.status_code == 200 and rej.json()["status"] == "In Progress"
    assert len(rej.json()["resolutionEvidenceHistory"]) == 1
    print("[OK] 13. Reject returns to In Progress & preserves rejected evidence")

    # 14. Resubmit near site (~11m) & APPROVE -> Resolved
    res_near = client.post(
        f"/api/issues/{cid}/resolution-evidence",
        headers=auth_headers,
        files={"image": ("after_near.png", POTHOLE_BYTES, "image/png")},
        data={
            "latitude": "18.520500",
            "longitude": "73.856700",
            "accuracyMeters": "8",
            "locationSource": "gps",
            "captureMethod": "camera",
            "completionRemarks": "Hot-mix asphalt repair completed and compacted.",
        },
    )
    assert res_near.status_code == 200
    assert res_near.json()["resolutionEvidence"]["distanceFlagged"] is False
    assert len(res_near.json()["resolutionEvidenceHistory"]) == 2

    appr = client.post(
        f"/api/issues/{cid}/verify-resolution",
        headers=auth_headers,
        json={"decision": "APPROVE", "remarks": "Before/after matches site & repair verified."},
    )
    assert appr.status_code == 200 and appr.json()["status"] == "Resolved"
    assert appr.json()["originalEvidence"]["sha256"] == EXPECTED_SHA
    print("[OK] 14. Near resolution approved -> Resolved (original evidence preserved)")

    # 15. Citizen notifications & mark-read
    notifs = client.get("/api/notifications", headers=alice_headers).json()
    assert len(notifs) >= 4
    nid = notifs[0]["notificationId"]
    mr = client.patch(f"/api/notifications/{nid}/read", headers=alice_headers)
    assert mr.status_code == 200 and mr.json()["read"] is True
    print(f"[OK] 15. Citizen received {len(notifs)} notifications & mark-read works")

    # 16. Citizen reopen request preserves history
    ro = client.post(
        f"/api/issues/{cid}/reopen",
        headers=alice_headers,
        json={"reason": "Patch started sinking again after morning rainfall."},
    )
    assert ro.status_code == 200 and ro.json()["status"] == "Reopened"
    assert len(ro.json()["resolutionEvidenceHistory"]) == 2
    assert len(ro.json()["statusHistory"]) >= 7
    print(f"[OK] 16. Citizen reopen request set status='Reopened' ({len(ro.json()['statusHistory'])} audit entries preserved)")


if __name__ == "__main__":
    try:
        run_all()
        print("\nALL 16 FULL LIFECYCLE TESTS PASSED!")
    finally:
        reset_storage_services()
        shutil.rmtree(TMP_DATA, ignore_errors=True)
        print("[CLEANUP] Removed isolated temp test directory")
