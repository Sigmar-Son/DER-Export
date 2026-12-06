# Protokoll-Los (protocol-draw) endpoint tests: DM-only, no-repeat, stats (last 30)
import os
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
SID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"
DM_ID = "8d165faf-285a-466c-b70c-ea04add23c53"
UMBRA_ID = "c0c3e065-1b94-4a1a-881a-5b5cd1759212"


@pytest.fixture(scope="module")
def s():
    return requests.Session()


@pytest.fixture(scope="module")
def profiles(s):
    d = s.get(f"{BASE_URL}/api/sessions/{SID}").json()
    for p in d["profiles"]:
        s.post(f"{BASE_URL}/api/sessions/{SID}/heartbeat", json={"profileId": p["id"]})
    return d["profiles"]


# Permission: players / missing / unknown profileId -> 403
@pytest.mark.parametrize("body", [{"profileId": UMBRA_ID}, {}, {"profileId": "nope"}])
def test_non_dm_forbidden(s, profiles, body):
    r = s.post(f"{BASE_URL}/api/sessions/{SID}/protocol-draw", json={**body, "drawnBy": "TEST_runner"})
    assert r.status_code == 403, r.text
    assert r.json()["detail"] == "Nur der Spielleiter darf auslosen"


# DM draws: only online profiles + never same winner twice in a row; stats reflect it
def test_dm_draws_no_repeat_and_stats(s, profiles):
    online_ids = {p["id"] for p in profiles}
    prev = None
    winners = []
    for _ in range(35):
        r = s.post(f"{BASE_URL}/api/sessions/{SID}/protocol-draw", json={"profileId": DM_ID, "drawnBy": "TEST_runner"})
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["winnerId"] in online_ids
        assert d["winnerName"] in d["candidates"]
        assert d["winnerId"] != prev
        prev = d["winnerId"]
        winners.append(d)
    st = s.get(f"{BASE_URL}/api/sessions/{SID}/protocol-draw/stats").json()
    assert len(st["draws"]) == 30
    assert "_id" not in st["draws"][0] and "sessionId" not in st["draws"][0]
    # newest first, matches last 30 draws
    assert [x["drawId"] for x in st["draws"]] == [w["drawId"] for w in reversed(winners)][:30]
    times = [x["createdAt"] for x in st["draws"]]
    assert times == sorted(times, reverse=True)
    assert sum(c["count"] for c in st["counts"]) == 30
    cnts = [c["count"] for c in st["counts"]]
    assert cnts == sorted(cnts, reverse=True)


def test_stats_unknown_session_empty(s):
    r = s.get(f"{BASE_URL}/api/sessions/nonexistent-xyz/protocol-draw/stats")
    assert r.status_code in (200, 404)
    if r.status_code == 200:
        assert r.json() == {"draws": [], "counts": []}


def test_draw_404_unknown_session(s):
    r = s.post(f"{BASE_URL}/api/sessions/nonexistent-xyz/protocol-draw", json={"profileId": DM_ID})
    assert r.status_code == 404
