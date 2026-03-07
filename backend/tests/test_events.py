"""
Backend tests for Session Events API
Tests: GET /sessions/{id}/events, POST /sessions/{id}/events, POST /sessions/{id}/events/{id}/archive
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
SESSION_ID = "49207105-eb01-4680-9682-83b57a906ebb"

@pytest.fixture
def api_client():
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

class TestSessionEventsAPI:
    """Tests for /api/sessions/{id}/events endpoints"""

    def test_get_events_returns_list(self, api_client):
        """GET /api/sessions/{id}/events should return 200 with list"""
        res = api_client.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/events")
        assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
        data = res.json()
        assert isinstance(data, list), f"Expected list, got {type(data)}"
        print(f"✅ GET events returned {len(data)} events")

    def test_get_events_structure(self, api_client):
        """GET /api/sessions/{id}/events items must have required fields"""
        res = api_client.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/events")
        assert res.status_code == 200
        data = res.json()
        if len(data) > 0:
            ev = data[0]
            assert "id" in ev, "Missing 'id' field"
            assert "sessionId" in ev, "Missing 'sessionId' field"
            assert "eventType" in ev, "Missing 'eventType' field"
            assert "status" in ev, "Missing 'status' field"
            print(f"✅ Event structure valid: {ev.get('eventType')} / {ev.get('status')}")
        else:
            print("ℹ️ No events found - structure check skipped")

    def test_create_kampf_event(self, api_client):
        """POST /api/sessions/{id}/events with eventType=kampf should return 200 with correct data"""
        payload = {"eventType": "kampf", "eventName": "TEST_Kampf_Event"}
        res = api_client.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/events", json=payload)
        assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
        data = res.json()
        assert data.get("eventType") == "kampf", f"Expected 'kampf', got {data.get('eventType')}"
        assert data.get("eventName") == "TEST_Kampf_Event", f"Expected event name, got {data.get('eventName')}"
        assert "id" in data, "Missing 'id' in response"
        assert data.get("sessionId") == SESSION_ID
        assert data.get("status") == "vorbereitung", f"Expected 'vorbereitung', got {data.get('status')}"
        print(f"✅ Created Kampf event: {data['id']}")
        return data["id"]

    def test_create_reise_event(self, api_client):
        """POST /api/sessions/{id}/events with eventType=reise should return 200 with correct data"""
        payload = {"eventType": "reise", "eventName": "TEST_Reise_Event"}
        res = api_client.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/events", json=payload)
        assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
        data = res.json()
        assert data.get("eventType") == "reise", f"Expected 'reise', got {data.get('eventType')}"
        assert data.get("eventName") == "TEST_Reise_Event"
        assert "id" in data
        print(f"✅ Created Reise event: {data['id']}")
        return data["id"]

    def test_create_event_appears_in_list(self, api_client):
        """After POST, event should appear in GET /events list"""
        # Create event
        payload = {"eventType": "kampf", "eventName": "TEST_Verify_Persistence"}
        create_res = api_client.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/events", json=payload)
        assert create_res.status_code == 200
        created_id = create_res.json()["id"]

        # Fetch list and verify
        get_res = api_client.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/events")
        assert get_res.status_code == 200
        event_ids = [e["id"] for e in get_res.json()]
        assert created_id in event_ids, f"Created event {created_id} not found in list"
        print(f"✅ Persisted event {created_id} found in GET response")

    def test_archive_event(self, api_client):
        """POST /api/sessions/{id}/events/{id}/archive should return 200 and mark event as archiviert"""
        # First create an event to archive
        payload = {"eventType": "kampf", "eventName": "TEST_Archive_Event"}
        create_res = api_client.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/events", json=payload)
        assert create_res.status_code == 200
        event_id = create_res.json()["id"]

        # Archive it
        archive_payload = {"eventName": "TEST_Archive_Event"}
        archive_res = api_client.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/events/{event_id}/archive",
            json=archive_payload
        )
        assert archive_res.status_code == 200, f"Expected 200, got {archive_res.status_code}: {archive_res.text}"
        archive_data = archive_res.json()
        assert "archiveId" in archive_data or "message" in archive_data, \
            f"Expected archiveId or message in response: {archive_data}"
        print(f"✅ Archived event {event_id}, response: {archive_data}")

    def test_archived_event_has_archiviert_status(self, api_client):
        """After archiving, event should have status 'archiviert' in list"""
        # Create
        payload = {"eventType": "reise", "eventName": "TEST_Status_After_Archive"}
        create_res = api_client.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/events", json=payload)
        assert create_res.status_code == 200
        event_id = create_res.json()["id"]

        # Archive
        archive_res = api_client.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/events/{event_id}/archive",
            json={"eventName": "TEST_Status_After_Archive"}
        )
        assert archive_res.status_code == 200

        # Verify status in list
        get_res = api_client.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/events")
        assert get_res.status_code == 200
        events = get_res.json()
        target = next((e for e in events if e["id"] == event_id), None)
        assert target is not None, f"Event {event_id} not found after archiving"
        assert target["status"] == "archiviert", \
            f"Expected status 'archiviert', got '{target['status']}'"
        print(f"✅ Archived event has status: {target['status']}")

    def test_get_active_events_only(self, api_client):
        """Verify active events (status != archiviert) can be filtered correctly"""
        res = api_client.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/events")
        assert res.status_code == 200
        data = res.json()
        active = [e for e in data if e.get("status") != "archiviert"]
        print(f"✅ Total events: {len(data)}, Active events: {len(active)}")
        # All events should have valid statuses
        valid_statuses = {"vorbereitung", "aktiv", "archiviert"}
        for ev in data:
            assert ev.get("status") in valid_statuses, \
                f"Unexpected status '{ev.get('status')}' for event {ev.get('id')}"

    def test_event_no_mongodb_id(self, api_client):
        """Events should not expose MongoDB _id field"""
        res = api_client.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/events")
        assert res.status_code == 200
        data = res.json()
        for ev in data:
            assert "_id" not in ev, f"Event {ev.get('id')} exposes MongoDB _id"
        print("✅ No MongoDB _id fields exposed in events response")

    def test_cleanup_test_events(self, api_client):
        """Archive all TEST_ events created during this test run"""
        res = api_client.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/events")
        assert res.status_code == 200
        events = res.json()
        test_events = [
            e for e in events
            if e.get("eventName", "").startswith("TEST_") and e.get("status") != "archiviert"
        ]
        for ev in test_events:
            api_client.post(
                f"{BASE_URL}/api/sessions/{SESSION_ID}/events/{ev['id']}/archive",
                json={"eventName": ev['eventName']}
            )
        print(f"✅ Cleaned up {len(test_events)} test events")
