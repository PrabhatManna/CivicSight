"""End-to-end verification for Multi-Model Gemini Router, Telemetry, Live WS, and Auth Redesign.

Runs against an ISOLATED temporary data directory so live CS-2026-EBA65C is untouched.
"""

import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

TMP_DATA = tempfile.mkdtemp(prefix="civicsight_multimodel_test_")
os.environ["LOCAL_DATA_DIR"] = TMP_DATA
os.environ["FIREBASE_PROJECT_ID"] = ""
os.environ["FIREBASE_STORAGE_BUCKET"] = ""

from fastapi.testclient import TestClient  # noqa: E402
from starlette.websockets import WebSocketDisconnect  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.services.storage_service import reset_storage_services  # noqa: E402

get_settings.cache_clear()
reset_storage_services()

from app.main import app  # noqa: E402

FIXTURES_DIR = BACKEND_DIR / "tests" / "fixtures"
POTHOLE_BYTES = (FIXTURES_DIR / "pothole_test.png").read_bytes()
MENU_BYTES = (FIXTURES_DIR / "non_civic_menu.png").read_bytes()


def run_all() -> None:
    client = TestClient(app)

    # 1. /api/health exposes honest initial AI engine telemetry separate from storageMode
    h = client.get("/api/health")
    assert h.status_code == 200, h.text
    hj = h.json()
    assert hj["storageMode"] == "local"
    ai = hj["aiEngine"]
    assert ai["primaryModel"] == "gemini-4-carbon"
    assert ai["fallbackModel"] == "gemini-4-hydrogen"
    assert ai["liveModel"] == "gemini-3.8-live"
    assert ai["liveAvatarSupported"] is False
    assert ai["connectionStatus"] == "configured_unverified", ai["connectionStatus"]
    print("[OK] 1. /api/health exposes multi-model AI telemetry separately from storageMode")

    # 2. Authority login via email & Authority ID + portal RBAC rejection for citizen
    r_auth_email = client.post(
        "/api/auth/login",
        json={"email": "authority@civicsight.city", "password": "Authority#2026", "portal": "authority"},
    )
    assert r_auth_email.status_code == 200, r_auth_email.text
    auth_token = r_auth_email.json()["accessToken"]
    auth_headers = {"Authorization": f"Bearer {auth_token}"}

    r_auth_id = client.post(
        "/api/auth/login",
        json={"identifier": "USR-AUTH-01", "password": "Authority#2026", "portal": "authority"},
    )
    assert r_auth_id.status_code == 200, r_auth_id.text
    assert r_auth_id.json()["user"]["role"] == "authority"

    r_cit_portal_block = client.post(
        "/api/auth/login",
        json={"email": "citizen@civicsight.city", "password": "Citizen#2026", "portal": "authority"},
    )
    assert r_cit_portal_block.status_code == 403, r_cit_portal_block.text

    r_cit_ok = client.post(
        "/api/auth/login",
        json={"email": "citizen@civicsight.city", "password": "Citizen#2026"},
    )
    assert r_cit_ok.status_code == 200, r_cit_ok.text
    cit_token = r_cit_ok.json()["accessToken"]
    cit_headers = {"Authorization": f"Bearer {cit_token}"}
    print("[OK] 2. Authority login (email & USR-AUTH-01) works; citizen blocked from authority portal (403)")

    # 3. Live /api/analyze on pothole_test.png exercises router & failover
    a_ok = client.post(
        "/api/analyze",
        headers=cit_headers,
        files={"image": ("pothole_test.png", POTHOLE_BYTES, "image/png")},
        data={"voiceDescription": "Large pothole blocking lane"},
    )
    assert a_ok.status_code == 200, a_ok.text
    res_ok = a_ok.json()
    assert res_ok["isCivicIssue"] is True, res_ok
    assert res_ok["category"] in ("pothole", "road damage"), res_ok
    assert res_ok["safetyReasoning"], res_ok
    assert res_ok["recommendedAction"], res_ok
    assert res_ok["latencyMs"] is not None and res_ok["latencyMs"] > 0
    assert "gemini-4-carbon" in res_ok["attemptedModels"]
    print(
        f"[OK] 3. Live pothole analysis succeeded via actual model={res_ok['aiModel']} "
        f"fallbackUsed={res_ok['fallbackUsed']} attempted={res_ok['attemptedModels']} latency={res_ok['latencyMs']}ms"
    )

    # 4. Live /api/analyze on non_civic_menu.png preserves rejection
    a_rej = client.post(
        "/api/analyze",
        headers=cit_headers,
        files={"image": ("non_civic_menu.png", MENU_BYTES, "image/png")},
    )
    assert a_rej.status_code == 200, a_rej.text
    res_rej = a_rej.json()
    assert res_rej["isCivicIssue"] is False, res_rej
    assert res_rej["rejectionReason"], res_rej
    print(f"[OK] 4. Live non-civic rejection preserved via model={res_rej['aiModel']}")

    # 5. Telemetry updated honestly
    tel = client.get("/api/ai/telemetry", headers=auth_headers)
    assert tel.status_code == 200, tel.text
    tj = tel.json()
    assert tj["successfulAnalysisCount"] >= 2, tj
    assert tj["averageLatencyMs"] is not None and tj["averageLatencyMs"] > 0, tj
    assert tj["activeModel"] == res_rej["aiModel"], tj
    assert tj["lastSuccessfulRequestAt"] is not None, tj
    print(
        f"[OK] 5. Telemetry accurate: status={tj['connectionStatus']} active={tj['activeModel']} "
        f"ok={tj['successfulAnalysisCount']} fail={tj['failedRequestCount']} fallback={tj['fallbackInvocationCount']}"
    )

    # 6. POST /api/ai/probe RBAC (citizen 403, authority 200)
    assert client.post("/api/ai/probe", headers=cit_headers).status_code == 403
    pr = client.post("/api/ai/probe", headers=auth_headers)
    assert pr.status_code == 200, pr.text
    pj = pr.json()
    assert pj["activeModel"] is not None, pj
    print(f"[OK] 6. /api/ai/probe enforced RBAC and verified activeModel={pj['activeModel']}")

    # 7. Live WebSocket /api/live/ws (unauth 4401 + live gemini-3.8-live turn)
    rejected = False
    try:
        with client.websocket_connect("/api/live/ws"):
            pass
    except WebSocketDisconnect as exc:
        rejected = exc.code == 4401
    assert rejected, "Expected unauthenticated WebSocket to close with 4401"

    audio_bytes = 0
    transcript_chunks: list[str] = []
    ready_msg = None
    with client.websocket_connect(f"/api/live/ws?token={cit_token}") as ws:
        ready_msg = ws.receive_json()
        assert ready_msg["type"] == "ready", ready_msg
        assert ready_msg["avatarSupported"] is False
        ws.send_json({"type": "text", "text": "Is an open manhole dangerous? Answer in one short sentence."})
        for _ in range(200):
            ev = ws.receive_json()
            if ev["type"] == "audio":
                audio_bytes += len(ev["data"])
            elif ev["type"] == "transcript" and ev.get("source") == "model":
                transcript_chunks.append(ev["text"])
            elif ev["type"] == "turn_complete":
                break
        ws.send_json({"type": "stop"})

    assert audio_bytes > 0, "Expected audio bytes from Gemini Live"
    full_transcript = "".join(transcript_chunks).strip()
    assert full_transcript, "Expected transcript from Gemini Live"

    tel_after = client.get("/api/ai/telemetry", headers=auth_headers).json()
    assert tel_after["liveActiveSessions"] == 0, tel_after
    assert tel_after["liveTotalSessions"] >= 1, tel_after
    print(
        f"[OK] 7. Live WS ({ready_msg['model']}) returned audio_b64_len={audio_bytes}, "
        f"transcript={full_transcript!r}, activeSessions cleaned to 0"
    )
    print("\nALL 7 MULTI-MODEL & LIVE TESTS PASSED")


if __name__ == "__main__":
    try:
        run_all()
    finally:
        shutil.rmtree(TMP_DATA, ignore_errors=True)
