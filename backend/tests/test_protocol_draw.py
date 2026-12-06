# Protokoll-Los (protocol-draw) endpoint tests
import os
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
SID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"


@pytest.fixture(scope="module")
def s():
    return requests.Session()


@pytest.fixture(scope="module")
def profiles(s):
    d = s.get(f"{BASE_URL}/api/sessions/{SID}").json()
    return d["profiles"]


# Draw only from online profiles + never same winner twice in a row
def test_repeated_draws_no_repeat(s, profiles):
    for p in profiles:
        s.post(f"{BASE_URL}/api/sessions/{SID}/heartbeat", json={"profileId": p["id"]})
    online_ids = {p["id"] for p in profiles}
    prev = None
    winners = []
    for _ in range(15):
        r = s.post(f"{BASE_URL}/api/sessions/{SID}/protocol-draw", json={"drawnBy": "TEST_runner"})
        assert r.status_code == 200, r.text
        d = r.json()
        assert isinstance(d["drawId"], str) and d["drawId"]
        assert d["winnerId"] in online_ids
        assert d["winnerName"] in d["candidates"]
        assert d["drawnBy"] == "TEST_runner"
        assert d["winnerId"] != prev
        prev = d["winnerId"]
        winners.append(d["winnerId"])
    assert len(set(winners)) >= 2


def test_draw_404_unknown_session(s):
    r = s.post(f"{BASE_URL}/api/sessions/nonexistent-xyz/protocol-draw", json={})
    assert r.status_code == 404


# Single online user who was the last writer -> 400 with German detail (uses a TEST_ session)
def test_only_last_writer_online_400(s):
    r = s.post(f"{BASE_URL}/api/sessions/", json={"partyName": "TEST_Los", "dmName": "TEST_DM", "password": "TEST_pw"})
    assert r.status_code == 200, r.text
    tsid = r.json()["id"]
    try:
        r = s.post(f"{BASE_URL}/api/sessions/{tsid}/protocol-draw", json={})
        assert r.status_code == 400 and "online" in r.json()["detail"].lower()
        p = s.post(f"{BASE_URL}/api/sessions/{tsid}/profiles", json={"role": "player", "ingameName": "TEST_Solo"}).json()
        s.post(f"{BASE_URL}/api/sessions/{tsid}/heartbeat", json={"profileId": p["id"]})
        r1 = s.post(f"{BASE_URL}/api/sessions/{tsid}/protocol-draw", json={})
        assert r1.status_code == 200 and r1.json()["winnerId"] == p["id"]
        r2 = s.post(f"{BASE_URL}/api/sessions/{tsid}/protocol-draw", json={})
        assert r2.status_code == 400
        assert "letzte Protokollant" in r2.json()["detail"]
        # second user online -> must pick the other one
        p2 = s.post(f"{BASE_URL}/api/sessions/{tsid}/profiles", json={"role": "player", "ingameName": "TEST_Duo"}).json()
        s.post(f"{BASE_URL}/api/sessions/{tsid}/heartbeat", json={"profileId": p2["id"]})
        for expected in [p2["id"], p["id"], p2["id"]]:
            r3 = s.post(f"{BASE_URL}/api/sessions/{tsid}/protocol-draw", json={})
            assert r3.status_code == 200 and r3.json()["winnerId"] == expected
    finally:
        s.delete(f"{BASE_URL}/api/sessions/{tsid}", json={"password": "TEST_pw"})
