"""
Test Arena SSE Real-time Sync functionality.
This tests the critical fix where SSE URL was corrected from /api/sse/{sid} to /api/sse/session/{sid}.

Tests:
1. SSE endpoint connection works
2. Position updates broadcast arena_positions_updated event
3. Adding enemy broadcasts arena_enemy_added event
4. Removing enemy broadcasts arena_enemy_removed event
5. Updating enemy broadcasts arena_enemy_updated event
6. Combat reset broadcasts arena_combat_reset event
7. Combat close broadcasts arena_combat_closed event
"""

import pytest
import requests
import os
import threading
import time
import json
import uuid
from queue import Queue, Empty

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
SESSION_ID = "49207105-eb01-4680-9682-83b57a906ebb"

class SSEListener:
    """Helper class to listen to SSE events in a background thread"""
    
    def __init__(self, url, timeout=10):
        self.url = url
        self.timeout = timeout
        self.events = Queue()
        self.thread = None
        self.running = False
    
    def start(self):
        """Start listening to SSE in a background thread"""
        self.running = True
        self.thread = threading.Thread(target=self._listen)
        self.thread.daemon = True
        self.thread.start()
        # Wait for initial connection events
        time.sleep(1)
    
    def _listen(self):
        """Listen for SSE events"""
        try:
            with requests.get(self.url, stream=True, timeout=self.timeout) as response:
                for line in response.iter_lines():
                    if not self.running:
                        break
                    if line:
                        decoded = line.decode('utf-8')
                        if decoded.startswith('data: '):
                            data = decoded[6:]  # Remove 'data: ' prefix
                            try:
                                event = json.loads(data)
                                self.events.put(event)
                            except json.JSONDecodeError:
                                pass
        except Exception as e:
            print(f"SSE listener error: {e}")
    
    def stop(self):
        """Stop listening"""
        self.running = False
        if self.thread:
            self.thread.join(timeout=2)
    
    def get_events(self, timeout=3):
        """Get all events received so far"""
        events = []
        try:
            while True:
                event = self.events.get(timeout=timeout)
                events.append(event)
        except Empty:
            pass
        return events
    
    def wait_for_event(self, event_type, timeout=5):
        """Wait for a specific event type"""
        start = time.time()
        while time.time() - start < timeout:
            try:
                event = self.events.get(timeout=0.5)
                if event.get('type') == event_type:
                    return event
            except Empty:
                continue
        return None


class TestArenaSSE:
    """Test Arena SSE real-time synchronization - Critical Bug Fix Verification"""
    
    def test_sse_endpoint_works(self):
        """Verify SSE endpoint /api/sse/session/{sid} works correctly"""
        sse_url = f"{BASE_URL}/api/sse/session/{SESSION_ID}"
        
        listener = SSEListener(sse_url)
        listener.start()
        time.sleep(2)
        listener.stop()
        
        events = listener.get_events(timeout=1)
        event_types = [e.get('type') for e in events]
        
        # Should receive connection and user_joined events
        assert 'connection' in event_types, f"Expected 'connection' event, got: {event_types}"
        assert 'user_joined' in event_types, f"Expected 'user_joined' event, got: {event_types}"
        print(f"✓ SSE endpoint works, received events: {event_types}")
    
    def test_old_sse_url_returns_404(self):
        """Verify old wrong SSE URL /api/sse/{sid} returns 404"""
        wrong_url = f"{BASE_URL}/api/sse/{SESSION_ID}"
        response = requests.get(wrong_url, timeout=5)
        
        assert response.status_code == 404, f"Expected 404 for wrong URL, got {response.status_code}"
        print("✓ Old SSE URL correctly returns 404")
    
    def test_position_update_broadcasts_sse(self):
        """Verify position updates broadcast arena_positions_updated event"""
        sse_url = f"{BASE_URL}/api/sse/session/{SESSION_ID}"
        positions_url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat-positions/update"
        
        # Start SSE listener
        listener = SSEListener(sse_url)
        listener.start()
        time.sleep(1)  # Wait for connection
        
        # Update positions
        test_positions = {
            "TEST_enemy_id": {
                "fernkampf": ["TestHero1"],
                "defensiv": [],
                "bereitschaft": [],
                "offensiv": []
            }
        }
        response = requests.post(positions_url, json={"positions": test_positions})
        assert response.status_code == 200, f"Position update failed: {response.status_code}"
        
        # Wait for SSE event
        time.sleep(1)
        listener.stop()
        
        event = listener.wait_for_event('arena_positions_updated', timeout=0.5)
        assert event is not None, "Expected arena_positions_updated event"
        assert 'positions' in event, "Event should contain positions"
        print(f"✓ Position update broadcast event: {event.get('type')}")
        
        # Cleanup - reset positions
        requests.post(positions_url, json={"positions": {}})
    
    def test_add_enemy_broadcasts_sse(self):
        """Verify adding enemy broadcasts arena_enemy_added event"""
        sse_url = f"{BASE_URL}/api/sse/session/{SESSION_ID}"
        add_enemy_url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies"
        
        # Start SSE listener
        listener = SSEListener(sse_url)
        listener.start()
        time.sleep(2)  # Increased wait for connection
        
        # Add enemy
        test_enemy = {
            "id": f"TEST_sse_enemy_{uuid.uuid4().hex[:8]}",
            "name": "TEST SSE Enemy",
            "creatureType": "enemy",
            "ausdauer": "10",
            "macht": "2"
        }
        response = requests.post(add_enemy_url, json=test_enemy)
        assert response.status_code == 200, f"Add enemy failed: {response.status_code}"
        created_enemy = response.json()
        
        # Wait for SSE event
        time.sleep(2)  # Increased wait for event
        
        event = listener.wait_for_event('arena_enemy_added', timeout=2)
        listener.stop()
        
        assert event is not None, "Expected arena_enemy_added event"
        assert 'enemy' in event, "Event should contain enemy data"
        print(f"✓ Add enemy broadcast event: {event.get('type')}")
        
        # Cleanup - remove enemy
        enemy_id = created_enemy.get('id')
        if enemy_id:
            requests.delete(f"{add_enemy_url}/{enemy_id}")
    
    def test_remove_enemy_broadcasts_sse(self):
        """Verify removing enemy broadcasts arena_enemy_removed event"""
        sse_url = f"{BASE_URL}/api/sse/session/{SESSION_ID}"
        active_enemies_url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies"
        
        # First create an enemy to remove
        test_enemy = {
            "id": f"TEST_sse_remove_{uuid.uuid4().hex[:8]}",
            "name": "TEST SSE Remove Enemy",
            "creatureType": "enemy"
        }
        create_response = requests.post(active_enemies_url, json=test_enemy)
        assert create_response.status_code == 200, f"Create enemy failed: {create_response.status_code}"
        created = create_response.json()
        enemy_id = created.get('id')
        
        # Start SSE listener
        listener = SSEListener(sse_url)
        listener.start()
        time.sleep(1)
        
        # Remove enemy
        response = requests.delete(f"{active_enemies_url}/{enemy_id}")
        assert response.status_code == 200, f"Remove enemy failed: {response.status_code}"
        
        # Wait for SSE event
        time.sleep(1)
        listener.stop()
        
        event = listener.wait_for_event('arena_enemy_removed', timeout=0.5)
        assert event is not None, "Expected arena_enemy_removed event"
        assert event.get('enemyId') == enemy_id, "Event should contain correct enemyId"
        print(f"✓ Remove enemy broadcast event: {event.get('type')}")
    
    def test_update_enemy_broadcasts_sse(self):
        """Verify updating enemy broadcasts arena_enemy_updated event"""
        sse_url = f"{BASE_URL}/api/sse/session/{SESSION_ID}"
        active_enemies_url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies"
        
        # First create an enemy to update
        test_enemy = {
            "id": f"TEST_sse_update_{uuid.uuid4().hex[:8]}",
            "name": "TEST SSE Update Enemy",
            "creatureType": "enemy",
            "ausdauer": "10"
        }
        create_response = requests.post(active_enemies_url, json=test_enemy)
        assert create_response.status_code == 200, f"Create enemy failed: {create_response.status_code}"
        created = create_response.json()
        enemy_id = created.get('id')
        
        # Start SSE listener
        listener = SSEListener(sse_url)
        listener.start()
        time.sleep(2)  # Increased wait for connection
        
        # Update enemy
        update_data = {
            "name": "TEST SSE Updated Enemy",
            "ausdauer": "5"
        }
        response = requests.put(f"{active_enemies_url}/{enemy_id}", json=update_data)
        assert response.status_code == 200, f"Update enemy failed: {response.status_code}"
        
        # Wait for SSE event
        time.sleep(2)  # Increased wait for event
        
        event = listener.wait_for_event('arena_enemy_updated', timeout=2)
        listener.stop()
        
        assert event is not None, "Expected arena_enemy_updated event"
        assert 'enemy' in event, "Event should contain enemy data"
        print(f"✓ Update enemy broadcast event: {event.get('type')}")
        
        # Cleanup
        requests.delete(f"{active_enemies_url}/{enemy_id}")
    
    def test_combat_reset_broadcasts_sse(self):
        """Verify combat end (reset) broadcasts arena_combat_reset event"""
        sse_url = f"{BASE_URL}/api/sse/session/{SESSION_ID}"
        end_combat_url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat/end"
        
        # Start SSE listener
        listener = SSEListener(sse_url)
        listener.start()
        time.sleep(1)
        
        # End combat (triggers reset)
        response = requests.post(end_combat_url)
        assert response.status_code == 200, f"End combat failed: {response.status_code}"
        
        # Wait for SSE event
        time.sleep(1)
        listener.stop()
        
        event = listener.wait_for_event('arena_combat_reset', timeout=0.5)
        assert event is not None, "Expected arena_combat_reset event"
        assert event.get('sessionId') == SESSION_ID, "Event should contain correct sessionId"
        print(f"✓ Combat reset broadcast event: {event.get('type')}")


class TestArenaAPIEndpoints:
    """Test Arena API endpoints work correctly"""
    
    def test_get_combat_status(self):
        """Test GET /api/sessions/{id}/arena/combat-status"""
        url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat-status"
        response = requests.get(url)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert 'combatActive' in data, "Response should contain combatActive"
        print(f"✓ Combat status: {data.get('combatActive')}")
    
    def test_get_combat_positions(self):
        """Test GET /api/sessions/{id}/arena/combat-positions"""
        url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat-positions"
        response = requests.get(url)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert 'positions' in data, "Response should contain positions"
        print(f"✓ Combat positions retrieved")
    
    def test_get_active_enemies(self):
        """Test GET /api/sessions/{id}/arena/active-enemies"""
        url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies"
        response = requests.get(url)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"✓ Active enemies: {len(data)} found")
    
    def test_start_and_end_combat(self):
        """Test combat start and end cycle"""
        start_url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat/start"
        end_url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat/end"
        status_url = f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat-status"
        
        # Start combat
        response = requests.post(start_url)
        assert response.status_code == 200, f"Start combat failed: {response.status_code}"
        data = response.json()
        assert data.get('combatActive') == True, "Combat should be active after start"
        
        # Verify status
        status_response = requests.get(status_url)
        status_data = status_response.json()
        assert status_data.get('combatActive') == True, "Status should show combat active"
        
        # End combat
        response = requests.post(end_url)
        assert response.status_code == 200, f"End combat failed: {response.status_code}"
        data = response.json()
        assert data.get('combatActive') == False, "Combat should be inactive after end"
        
        print("✓ Combat start/end cycle works correctly")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
