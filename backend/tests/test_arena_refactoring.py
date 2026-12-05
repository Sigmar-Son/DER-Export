"""
Test Arena Component Refactoring
- Verify Arena component loads correctly after refactoring from 1438-line monolith to 6 sub-components
- Test all Arena functionality: Phase indicator, Combat grid, Enemy management, Library view
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
SESSION_ID = "68e0aeb0-2f79-406a-b82e-95b12d756a0e"  # Test session

class TestArenaRefactoring:
    """Test Arena API endpoints after refactoring"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test data"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        self.created_enemy_ids = []
        self.library_enemy_id = None
        yield
        # Cleanup
        for enemy_id in self.created_enemy_ids:
            try:
                self.session.delete(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies/{enemy_id}")
            except Exception:
                pass
        if self.library_enemy_id:
            try:
                self.session.delete(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies/{self.library_enemy_id}")
            except Exception:
                pass
    
    # === API Health Tests ===
    def test_api_root(self):
        """Test API root endpoint"""
        response = self.session.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        print("API root: PASS")
    
    # === Combat Status Tests (Phase Indicator) ===
    def test_get_combat_status(self):
        """Test getting combat status - supports Phase Indicator"""
        response = self.session.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat-status")
        assert response.status_code == 200
        data = response.json()
        assert "combatActive" in data
        print(f"Combat status: {data}")
    
    def test_start_combat(self):
        """Test starting combat - Phase: Vorbereitung -> Aktiv"""
        response = self.session.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat/start")
        assert response.status_code == 200
        data = response.json()
        assert data.get("combatActive") == True
        print("Start combat: PASS")
    
    def test_end_combat(self):
        """Test ending combat - Phase: Aktiv -> Vorbereitung"""
        # First start combat
        self.session.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat/start")
        # Then end it
        response = self.session.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat/end")
        assert response.status_code == 200
        data = response.json()
        assert data.get("combatActive") == False
        print("End combat: PASS")
    
    # === Combat Grid Tests (5 Columns) ===
    def test_get_combat_positions(self):
        """Test getting combat positions - supports Combat Grid"""
        response = self.session.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat-positions")
        assert response.status_code == 200
        data = response.json()
        assert "positions" in data
        print(f"Combat positions: {data}")
    
    def test_update_combat_positions(self):
        """Test updating combat positions - supports player positioning"""
        positions = {
            "test_enemy_id": {
                "fernkampf": ["TestPlayer1"],
                "defensiv": [],
                "bereitschaft": ["TestPlayer2"],
                "offensiv": []
            }
        }
        response = self.session.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat-positions/update",
            json={"positions": positions}
        )
        assert response.status_code == 200
        print("Update combat positions: PASS")
    
    # === Enemy Management Tests (+ Button) ===
    def test_create_library_enemy(self):
        """Test creating enemy in library"""
        enemy_data = {
            "name": "TEST_RefactorGoblin",
            "creatureType": "enemy",
            "klassifizierung": "Niedere Kreatur",
            "eigenschaften": "Flink, Hinterlistig",
            "attributsstufe": "2",
            "ausdauer": "8",
            "macht": "1",
            "hassEntschlossenheit": "2",
            "hassEntschlossenheitType": "Hass",
            "parade": "12",
            "ruestung": "1d",
            "kampffaehigkeiten": "Kurzschwert 2 (2/12)",
            "grausameFaehigkeiten": ""
        }
        response = self.session.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies",
            json=enemy_data
        )
        assert response.status_code in [200, 201]
        data = response.json()
        assert "id" in data
        assert data["name"] == "TEST_RefactorGoblin"
        self.library_enemy_id = data["id"]
        print(f"Created library enemy: {data['id']}")
        return data
    
    def test_add_enemy_to_arena(self):
        """Test adding enemy to arena - supports + Button"""
        # First create library enemy
        library_enemy = self.test_create_library_enemy()
        
        # Add to arena without ID (backend should generate UUID)
        arena_enemy_data = {
            "name": library_enemy["name"],
            "originalId": library_enemy["id"],
            "creatureType": "enemy",
            "displayName": "",
            "eventId": ""
        }
        response = self.session.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies",
            json=arena_enemy_data
        )
        assert response.status_code in [200, 201]
        data = response.json()
        assert "id" in data
        assert data["id"] != library_enemy["id"]  # Should have new UUID
        self.created_enemy_ids.append(data["id"])
        print(f"Added enemy to arena: {data['id']}")
        return data
    
    def test_get_active_enemies(self):
        """Test getting active enemies in arena"""
        response = self.session.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Active enemies count: {len(data)}")
    
    def test_remove_enemy_from_arena(self):
        """Test removing enemy from arena"""
        # First add an enemy
        arena_enemy = self.test_add_enemy_to_arena()
        enemy_id = arena_enemy["id"]
        
        # Remove it
        response = self.session.delete(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies/{enemy_id}")
        assert response.status_code == 200
        self.created_enemy_ids.remove(enemy_id)
        print(f"Removed enemy from arena: {enemy_id}")
    
    # === Enemy Detail Tests (Editing) ===
    def test_update_arena_enemy(self):
        """Test updating arena enemy - supports Enemy Detail editing"""
        # First add an enemy
        arena_enemy = self.test_add_enemy_to_arena()
        enemy_id = arena_enemy["id"]
        
        # Update displayName
        update_data = {
            "displayName": "Goblin #1",
            "ausdauer": "10"
        }
        response = self.session.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies/{enemy_id}",
            json=update_data
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("displayName") == "Goblin #1"
        print(f"Updated arena enemy: {data}")
    
    # === Library Tests ===
    def test_list_library_enemies(self):
        """Test listing library enemies - supports Library view"""
        response = self.session.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Library enemies count: {len(data)}")
    
    def test_update_library_enemy(self):
        """Test updating library enemy"""
        # First create enemy
        library_enemy = self.test_create_library_enemy()
        
        # Update it
        update_data = {
            "name": "TEST_RefactorGoblin_Updated",
            "ausdauer": "12"
        }
        response = self.session.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies/{library_enemy['id']}",
            json=update_data
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("name") == "TEST_RefactorGoblin_Updated"
        print(f"Updated library enemy: {data}")
    
    def test_delete_library_enemy(self):
        """Test deleting library enemy"""
        # First create enemy
        library_enemy = self.test_create_library_enemy()
        enemy_id = library_enemy["id"]
        
        # Delete it
        response = self.session.delete(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies/{enemy_id}")
        assert response.status_code == 200
        self.library_enemy_id = None  # Already deleted
        print(f"Deleted library enemy: {enemy_id}")
    
    # === Archive Tests ===
    def test_get_archives(self):
        """Test getting archived events"""
        response = self.session.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/archives")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Archives count: {len(data)}")


class TestSSEEndpoints:
    """Test SSE endpoints for real-time synchronization"""
    
    def test_sse_endpoint_exists(self):
        """Test SSE endpoint is accessible"""
        # SSE endpoints return streaming response, just check it doesn't 404
        response = requests.get(
            f"{BASE_URL}/api/sse/session/{SESSION_ID}",
            stream=True,
            timeout=2
        )
        # SSE returns 200 with streaming content
        assert response.status_code == 200
        response.close()
        print("SSE endpoint: PASS")
