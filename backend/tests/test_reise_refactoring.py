"""
Test suite for Reise component refactoring verification
Tests the backend APIs that support the refactored Reise sub-components:
- ReisePearlChain (days, currentDayId)
- ReiseRollen (roles)
- ReisendeBadges (exhaustion)
- ReiseEreignisse (ereignisse with W6/W12 dice)
- Reisetagebuch (tagebuch)
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
SESSION_ID = "68e0aeb0-2f79-406a-b82e-95b12d756a0e"


class TestReiseEventsAPI:
    """Test Reise event CRUD operations"""
    
    def test_list_events(self):
        """Test listing all events for a session"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/events")
        assert response.status_code == 200
        
        events = response.json()
        assert isinstance(events, list)
        print(f"✅ Found {len(events)} events")
        
        # Check for reise events
        reise_events = [e for e in events if e.get('eventType') == 'reise']
        print(f"✅ Found {len(reise_events)} Reise events")
        assert len(reise_events) > 0, "Should have at least one Reise event"
    
    def test_create_reise_event(self):
        """Test creating a new Reise event"""
        payload = {
            "eventType": "reise",
            "eventName": "TEST_Reise_Refactoring"
        }
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/events",
            json=payload
        )
        assert response.status_code == 200
        
        event = response.json()
        assert event.get('eventType') == 'reise'
        assert event.get('status') == 'vorbereitung'
        assert 'id' in event
        print(f"✅ Created Reise event: {event['id']}")
        
        # Store for cleanup
        self.__class__.test_event_id = event['id']
        return event['id']
    
    def test_update_reise_event_startpoint_destination(self):
        """Test updating Reise startPoint and destination"""
        event_id = getattr(self.__class__, 'test_event_id', None)
        if not event_id:
            event_id = self.test_create_reise_event()
        
        payload = {
            "startPoint": "TEST_Bree",
            "destination": "TEST_Mordor"
        }
        response = requests.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/events/{event_id}",
            json=payload
        )
        assert response.status_code == 200
        
        event = response.json()
        assert event.get('startPoint') == 'TEST_Bree'
        assert event.get('destination') == 'TEST_Mordor'
        print("✅ Updated startPoint and destination")
    
    def test_update_reise_event_days_pearlchain(self):
        """Test updating days for PearlChain component"""
        event_id = getattr(self.__class__, 'test_event_id', None)
        if not event_id:
            event_id = self.test_create_reise_event()
        
        days = [
            {"id": str(uuid.uuid4()), "number": 1},
            {"id": str(uuid.uuid4()), "number": 2},
            {"id": str(uuid.uuid4()), "number": 3}
        ]
        payload = {
            "days": days,
            "currentDayId": days[1]["id"]  # Set to day 2
        }
        response = requests.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/events/{event_id}",
            json=payload
        )
        assert response.status_code == 200
        
        event = response.json()
        assert len(event.get('days', [])) == 3
        assert event.get('currentDayId') == days[1]["id"]
        print("✅ Updated days (PearlChain) - 3 days, current day 2")
    
    def test_update_reise_event_roles(self):
        """Test updating roles for ReiseRollen component"""
        event_id = getattr(self.__class__, 'test_event_id', None)
        if not event_id:
            event_id = self.test_create_reise_event()
        
        payload = {
            "roles": {
                "anfuehrer": ["player1"],
                "jaeger": ["player2"],
                "spaeher": ["player3"],
                "kundschafter": ["player4"]
            }
        }
        response = requests.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/events/{event_id}",
            json=payload
        )
        assert response.status_code == 200
        
        event = response.json()
        roles = event.get('roles', {})
        assert roles.get('anfuehrer') == ['player1']
        assert roles.get('jaeger') == ['player2']
        assert roles.get('spaeher') == ['player3']
        assert roles.get('kundschafter') == ['player4']
        print("✅ Updated roles (ReiseRollen) - all 4 roles assigned")
    
    def test_update_reise_event_exhaustion(self):
        """Test updating exhaustion for ReisendeBadges component"""
        event_id = getattr(self.__class__, 'test_event_id', None)
        if not event_id:
            event_id = self.test_create_reise_event()
        
        payload = {
            "exhaustion": {
                "player1": 3,
                "player2": 5,
                "player3": 0,
                "player4": 10
            }
        }
        response = requests.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/events/{event_id}",
            json=payload
        )
        assert response.status_code == 200
        
        event = response.json()
        exhaustion = event.get('exhaustion', {})
        assert exhaustion.get('player1') == 3
        assert exhaustion.get('player2') == 5
        assert exhaustion.get('player4') == 10
        print("✅ Updated exhaustion (ReisendeBadges)")
    
    def test_update_reise_event_ereignisse(self):
        """Test updating ereignisse for ReiseEreignisse component"""
        event_id = getattr(self.__class__, 'test_event_id', None)
        if not event_id:
            event_id = self.test_create_reise_event()
        
        ereignisse = [
            {
                "id": "test_w6_1",
                "type": "w6",
                "result": 4,
                "createdAt": "2026-04-11T14:00:00.000Z"
            },
            {
                "id": "test_w12_1",
                "type": "w12",
                "result": 7,
                "secondRoll": None,
                "gelaende": "wildesland",
                "rollType": "normal",
                "createdAt": "2026-04-11T14:00:01.000Z"
            },
            {
                "id": "test_completed_1",
                "day": 1,
                "ereignis": "Missgeschick",
                "roll": 5,
                "verantwortlich": "Kundschafter",
                "w6Roll": 2,
                "createdAt": "2026-04-11T14:00:02.000Z"
            }
        ]
        payload = {"ereignisse": ereignisse}
        response = requests.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/events/{event_id}",
            json=payload
        )
        assert response.status_code == 200
        
        event = response.json()
        stored_ereignisse = event.get('ereignisse', [])
        assert len(stored_ereignisse) == 3
        
        # Verify W6 roll
        w6_roll = next((e for e in stored_ereignisse if e.get('type') == 'w6'), None)
        assert w6_roll is not None
        assert w6_roll.get('result') == 4
        
        # Verify W12 roll
        w12_roll = next((e for e in stored_ereignisse if e.get('type') == 'w12'), None)
        assert w12_roll is not None
        assert w12_roll.get('result') == 7
        assert w12_roll.get('gelaende') == 'wildesland'
        
        # Verify completed event
        completed = next((e for e in stored_ereignisse if e.get('day') is not None), None)
        assert completed is not None
        assert completed.get('ereignis') == 'Missgeschick'
        
        print("✅ Updated ereignisse (ReiseEreignisse) - W6, W12, and completed event")
    
    def test_update_reise_event_status(self):
        """Test updating event status (vorbereitung -> aktiv)"""
        event_id = getattr(self.__class__, 'test_event_id', None)
        if not event_id:
            event_id = self.test_create_reise_event()
        
        payload = {"status": "aktiv"}
        response = requests.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/events/{event_id}",
            json=payload
        )
        assert response.status_code == 200
        
        event = response.json()
        assert event.get('status') == 'aktiv'
        print("✅ Updated status to 'aktiv'")


class TestSSEEndpoint:
    """Test SSE endpoint for real-time synchronization"""
    
    def test_sse_endpoint_accessible(self):
        """Test that SSE endpoint is accessible"""
        response = requests.get(
            f"{BASE_URL}/api/sse/session/{SESSION_ID}",
            stream=True,
            timeout=5
        )
        # SSE returns 200 with text/event-stream
        assert response.status_code == 200
        assert 'text/event-stream' in response.headers.get('content-type', '')
        print("✅ SSE endpoint accessible")
        response.close()


class TestArenaRegressionAfterReiseRefactoring:
    """Regression tests for Arena component after Reise refactoring"""
    
    def test_arena_enemies_list(self):
        """Test Arena enemies list endpoint still works"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies")
        assert response.status_code == 200
        
        enemies = response.json()
        assert isinstance(enemies, list)
        print(f"✅ Arena enemies list works - {len(enemies)} enemies")
    
    def test_arena_active_enemies_list(self):
        """Test Arena active enemies list endpoint still works"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies")
        assert response.status_code == 200
        
        active = response.json()
        assert isinstance(active, list)
        print(f"✅ Arena active enemies list works - {len(active)} active")
    
    def test_arena_combat_status(self):
        """Test Arena combat status endpoint still works"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat-status")
        assert response.status_code == 200
        
        status = response.json()
        assert 'combatActive' in status
        print(f"✅ Arena combat status works - combatActive: {status.get('combatActive')}")
    
    def test_kampf_event_exists(self):
        """Test that Kampf events still exist and work"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/events")
        assert response.status_code == 200
        
        events = response.json()
        kampf_events = [e for e in events if e.get('eventType') == 'kampf']
        assert len(kampf_events) > 0, "Should have at least one Kampf event"
        print(f"✅ Found {len(kampf_events)} Kampf events")


class TestCleanup:
    """Cleanup test data"""
    
    def test_cleanup_test_events(self):
        """Archive test events created during testing"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/events")
        if response.status_code == 200:
            events = response.json()
            test_events = [e for e in events if 'TEST_' in e.get('eventName', '')]
            
            for event in test_events:
                archive_response = requests.post(
                    f"{BASE_URL}/api/sessions/{SESSION_ID}/events/{event['id']}/archive",
                    json={"eventName": event.get('eventName', 'TEST_Cleanup')}
                )
                if archive_response.status_code == 200:
                    print(f"✅ Archived test event: {event['id']}")
        
        print("✅ Cleanup completed")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
