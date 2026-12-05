# SSE rewrite regression tests (iteration 13): connect, ping, disconnect cleanup,
# multi-client broadcast, hunt/music/dice SSE broadcasts, queue overflow (unit).
import os
import sys
import json
import time
import uuid
import asyncio
import threading
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
REAL_SESSION_ID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"


class SSEClient:
    """Background-thread SSE reader collecting parsed events."""

    def __init__(self, session_id):
        self.session_id = session_id
        self.events = []
        self.resp = None
        self.headers = {}
        self.status = None
        self.connected = threading.Event()
        self._stop = False
        self.t = threading.Thread(target=self._run, daemon=True)
        self.t.start()
        assert self.connected.wait(25), "SSE connection not established (headers delayed >25s)"

    def _run(self):
        try:
            self.resp = requests.get(f"{BASE_URL}/api/sse/session/{self.session_id}", stream=True, timeout=(10, 60))
            self.status = self.resp.status_code
            self.headers = self.resp.headers
            self.connected.set()
            for line in self.resp.iter_lines(decode_unicode=True):
                if self._stop:
                    break
                if line and line.startswith("data:"):
                    try:
                        self.events.append((time.time(), json.loads(line[5:].strip())))
                    except Exception:
                        pass
        except Exception:
            self.connected.set()

    def wait_for(self, etype, timeout=10):
        end = time.time() + timeout
        while time.time() < end:
            for _, e in self.events:
                if e.get("type") == etype:
                    return e
            time.sleep(0.2)
        return None

    def close(self):
        self._stop = True
        try:
            self.resp.raw._fp.fp.raw._sock.shutdown(2)
        except Exception:
            pass
        try:
            self.resp.close()
        except Exception:
            pass


def conn_count(session_id):
    r = requests.get(f"{BASE_URL}/api/sse/sessions", timeout=10)
    assert r.status_code == 200
    return r.json()["active_sessions"].get(session_id, {}).get("connection_count", 0)


@pytest.fixture
def test_session():
    return f"TEST_sse_{uuid.uuid4().hex[:8]}"


# --- Connection + headers ---
class TestSSEConnection:
    def test_connect_headers_and_count(self, test_session):
        c = SSEClient(test_session)
        try:
            assert c.status == 200
            assert "text/event-stream" in c.headers.get("content-type", "")
            print("HEADERS:", dict(c.headers))
            # NOTE: X-Accel-Buffering is set by backend but stripped by Cloudflare/ingress, so not asserted publicly
            time.sleep(1)
            assert conn_count(test_session) == 1
        finally:
            c.close()

    def test_ping_within_20s(self, test_session):
        c = SSEClient(test_session)
        try:
            ping = c.wait_for("ping", timeout=22)
            assert ping is not None, "No ping received within 22s"
        finally:
            c.close()

    def test_disconnect_cleanup(self, test_session):
        c = SSEClient(test_session)
        time.sleep(1)
        assert conn_count(test_session) == 1
        c.close()
        # disconnect detection may take up to one ping interval (15s) + proxy lag
        end = time.time() + 40
        cnt = 1
        while time.time() < end:
            cnt = conn_count(test_session)
            if cnt == 0:
                break
            time.sleep(2)
        print(f"cleanup took {40 - (end - time.time()):.1f}s")
        assert cnt == 0, f"Connection not cleaned up after disconnect: count={cnt}"


# --- Broadcasts via API ---
class TestSSEBroadcasts:
    def test_music_broadcast_multi_client(self, test_session):
        c1, c2 = SSEClient(test_session), SSEClient(test_session)
        try:
            time.sleep(1)
            assert conn_count(test_session) == 2
            r = requests.put(f"{BASE_URL}/api/sessions/{test_session}/music",
                             json={"videoId": "TEST_vid", "isPlaying": True, "currentTime": 12}, timeout=10)
            assert r.status_code == 200 and r.json()["ok"] is True
            for c in (c1, c2):
                e = c.wait_for("music_state", 10)
                assert e is not None
                assert e["data"]["videoId"] == "TEST_vid"
                assert e["data"]["isPlaying"] is True
        finally:
            c1.close(); c2.close()

    def test_dice_roll_broadcast(self, test_session):
        c = SSEClient(test_session)
        try:
            time.sleep(1)
            r = requests.post(f"{BASE_URL}/api/dice/roll/{test_session}",
                              json={"numD6": 2, "rolledBy": "TEST_roller"}, timeout=10)
            assert r.status_code == 200
            rid = r.json()["id"]
            e = c.wait_for("dice_roll", 10)
            assert e is not None
            assert e["data"]["id"] == rid
            assert e["data"]["rolledBy"] == "TEST_roller"
        finally:
            c.close()

    def test_hunt_broadcast_real_session(self):
        orig = requests.get(f"{BASE_URL}/api/sessions/{REAL_SESSION_ID}/hunt", timeout=10).json()
        c = SSEClient(REAL_SESSION_ID)
        try:
            time.sleep(1)
            r = requests.put(f"{BASE_URL}/api/sessions/{REAL_SESSION_ID}/hunt",
                             json={"jagdwert": orig["jagdwert"], "schwellenwert": orig["schwellenwert"]}, timeout=10)
            assert r.status_code == 200
            e = c.wait_for("hunt_updated", 10)
            assert e is not None
            assert e["data"]["jagdwert"] == orig["jagdwert"]
            assert e["data"]["schwellenwert"] == orig["schwellenwert"]
        finally:
            c.close()
            # restore (values unchanged anyway)
            requests.put(f"{BASE_URL}/api/sessions/{REAL_SESSION_ID}/hunt",
                         json={"jagdwert": orig["jagdwert"], "schwellenwert": orig["schwellenwert"],
                               "huntModifiers": orig.get("huntModifiers", {"jagd": [], "schwelle": []})}, timeout=10)

    def test_burst_order_preserved(self, test_session):
        c = SSEClient(test_session)
        try:
            time.sleep(1)
            for i in range(20):
                requests.put(f"{BASE_URL}/api/sessions/{test_session}/music",
                             json={"videoId": f"TEST_{i}"}, timeout=10)
            time.sleep(3)
            vids = [e["data"]["videoId"] for _, e in c.events if e.get("type") == "music_state"]
            assert vids == [f"TEST_{i}" for i in range(20)], vids
        finally:
            c.close()


# --- Unit: queue overflow drop-oldest ---
class TestQueueOverflowUnit:
    def test_drop_oldest(self):
        sys.path.insert(0, "/app/backend")
        from services.sse_service import SSEService

        async def run():
            svc = SSEService()
            q = asyncio.Queue(maxsize=50)
            svc.connections["s"] = {"c": q}
            for i in range(60):
                await svc.broadcast_to_session("s", {"n": i})
            items = []
            while not q.empty():
                items.append(q.get_nowait()["n"])
            return items, svc.get_session_connection_count("s")

        items, cnt = asyncio.run(run())
        assert len(items) == 50
        assert items[0] == 10 and items[-1] == 59
        assert cnt == 1
