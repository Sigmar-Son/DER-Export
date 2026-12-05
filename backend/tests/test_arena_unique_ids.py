"""
Test Arena Unique ID Bug Fix
- BUG FIX: Adding same enemy from library multiple times should create unique instances
- BUG FIX: Each instance should have its own unique ID (UUID)
- Verify displayName can be edited separately for each instance
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
SESSION_ID = "68e0aeb0-2f79-406a-b82e-95b12d756a0e"  # Test session from main agent

class TestArenaUniqueIds:
    """Test that adding same enemy multiple times creates unique instances"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test data"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        self.created_enemy_ids = []
        self.library_enemy_id = None
        yield
        # Cleanup: Remove test enemies from arena
        for enemy_id in self.created_enemy_ids:
            try:
                self.session.delete(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies/{enemy_id}")
            except Exception:
                pass
        # Cleanup: Remove library enemy
        if self.library_enemy_id:
            try:
                self.session.delete(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies/{self.library_enemy_id}")
            except Exception:
                pass
    
    def test_api_health(self):
        """Test API is accessible"""
        response = self.session.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        print("API health check: PASS")
    
    def test_create_library_enemy(self):
        """Create a test enemy in the library"""
        enemy_data = {
            "name": "TEST_Goblin",
            "creatureType": "enemy",
            "klassifizierung": "Niedere Kreatur",
            "eigenschaften": "Klein, Flink",
            "attributsstufe": "1",
            "ausdauer": "10",
            "macht": "1",
            "hassEntschlossenheit": "5",
            "hassEntschlossenheitType": "Hass",
            "parade": "8",
            "ruestung": "2",
            "kampffaehigkeiten": "Dolch 1 (2/10)",
            "grausameFaehigkeiten": ""
        }
        response = self.session.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies",
            json=enemy_data
        )
        assert response.status_code == 200, f"Failed to create library enemy: {response.text}"
        data = response.json()
        assert "id" in data
        self.library_enemy_id = data["id"]
        print(f"Created library enemy with ID: {self.library_enemy_id}")
        return data
    
    def test_add_same_enemy_twice_generates_unique_ids(self):
        """BUG FIX TEST: Adding same enemy twice should create two instances with different IDs"""
        # First create a library enemy
        library_enemy = self.test_create_library_enemy()
        
        # Add to arena WITHOUT id (simulating frontend fix - id is removed before sending)
        enemy_copy_1 = {
            "name": library_enemy["name"],
            "originalId": library_enemy["id"],  # Reference to library
            "displayName": "",
            "creatureType": library_enemy.get("creatureType", "enemy"),
            "klassifizierung": library_enemy.get("klassifizierung", ""),
            "eigenschaften": library_enemy.get("eigenschaften", ""),
            "attributsstufe": library_enemy.get("attributsstufe", ""),
            "ausdauer": library_enemy.get("ausdauer", ""),
            "macht": library_enemy.get("macht", ""),
            "hassEntschlossenheit": library_enemy.get("hassEntschlossenheit", ""),
            "hassEntschlossenheitType": library_enemy.get("hassEntschlossenheitType", "Entschlossenheit"),
            "parade": library_enemy.get("parade", ""),
            "ruestung": library_enemy.get("ruestung", ""),
            "kampffaehigkeiten": library_enemy.get("kampffaehigkeiten", ""),
            "grausameFaehigkeiten": library_enemy.get("grausameFaehigkeiten", ""),
            "eventId": ""
        }
        
        # Add first instance
        response1 = self.session.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies",
            json=enemy_copy_1
        )
        assert response1.status_code == 200, f"Failed to add first enemy: {response1.text}"
        instance1 = response1.json()
        self.created_enemy_ids.append(instance1["id"])
        print(f"First instance ID: {instance1['id']}")
        
        # Add second instance (same enemy, no id in payload)
        enemy_copy_2 = {**enemy_copy_1}  # Same data, no id
        response2 = self.session.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies",
            json=enemy_copy_2
        )
        assert response2.status_code == 200, f"Failed to add second enemy: {response2.text}"
        instance2 = response2.json()
        self.created_enemy_ids.append(instance2["id"])
        print(f"Second instance ID: {instance2['id']}")
        
        # CRITICAL ASSERTION: IDs must be different
        assert instance1["id"] != instance2["id"], \
            f"BUG: Both instances have same ID! ID1={instance1['id']}, ID2={instance2['id']}"
        print(f"SUCCESS: IDs are unique - {instance1['id']} != {instance2['id']}")
        
        # Both should reference same original library enemy
        assert instance1.get("originalId") == instance2.get("originalId") == library_enemy["id"], \
            "Both instances should reference same library enemy"
        print("SUCCESS: Both instances reference same library enemy")
    
    def test_add_three_instances_all_unique(self):
        """Test adding same enemy 3 times creates 3 unique instances"""
        library_enemy = self.test_create_library_enemy()
        
        instances = []
        for i in range(3):
            enemy_copy = {
                "name": library_enemy["name"],
                "originalId": library_enemy["id"],
                "displayName": "",
                "creatureType": "enemy",
                "eventId": ""
            }
            response = self.session.post(
                f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies",
                json=enemy_copy
            )
            assert response.status_code == 200
            instance = response.json()
            instances.append(instance)
            self.created_enemy_ids.append(instance["id"])
            print(f"Instance {i+1} ID: {instance['id']}")
        
        # All IDs must be unique
        ids = [inst["id"] for inst in instances]
        assert len(ids) == len(set(ids)), f"BUG: Duplicate IDs found! IDs: {ids}"
        print(f"SUCCESS: All 3 instances have unique IDs: {ids}")
    
    def test_instances_can_be_updated_independently(self):
        """Test that each instance can have its displayName edited separately"""
        library_enemy = self.test_create_library_enemy()
        
        # Create two instances
        instances = []
        for i in range(2):
            enemy_copy = {
                "name": library_enemy["name"],
                "originalId": library_enemy["id"],
                "displayName": "",
                "creatureType": "enemy",
                "eventId": ""
            }
            response = self.session.post(
                f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies",
                json=enemy_copy
            )
            assert response.status_code == 200
            instance = response.json()
            instances.append(instance)
            self.created_enemy_ids.append(instance["id"])
        
        # Update displayName of first instance only
        update_data = {
            "name": instances[0]["name"],
            "displayName": "Goblin A",
            "creatureType": "enemy"
        }
        response = self.session.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies/{instances[0]['id']}",
            json=update_data
        )
        assert response.status_code == 200
        updated1 = response.json()
        assert updated1["displayName"] == "Goblin A"
        print(f"Instance 1 displayName updated to: {updated1['displayName']}")
        
        # Verify second instance is NOT affected
        response = self.session.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies")
        assert response.status_code == 200
        all_enemies = response.json()
        
        instance2_data = next((e for e in all_enemies if e["id"] == instances[1]["id"]), None)
        assert instance2_data is not None, "Second instance not found"
        assert instance2_data.get("displayName", "") != "Goblin A", \
            f"BUG: Second instance was also updated! displayName={instance2_data.get('displayName')}"
        print(f"SUCCESS: Instance 2 displayName unchanged: '{instance2_data.get('displayName', '')}'")
    
    def test_instances_have_independent_stats(self):
        """Test that updating stats on one instance doesn't affect others"""
        library_enemy = self.test_create_library_enemy()
        
        # Create two instances
        instances = []
        for i in range(2):
            enemy_copy = {
                "name": library_enemy["name"],
                "originalId": library_enemy["id"],
                "displayName": "",
                "creatureType": "enemy",
                "ausdauer": "10",
                "eventId": ""
            }
            response = self.session.post(
                f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies",
                json=enemy_copy
            )
            assert response.status_code == 200
            instance = response.json()
            instances.append(instance)
            self.created_enemy_ids.append(instance["id"])
        
        # Update ausdauer of first instance (simulating damage)
        update_data = {
            "name": instances[0]["name"],
            "displayName": "",
            "creatureType": "enemy",
            "ausdauer": "5"  # Reduced from 10 to 5
        }
        response = self.session.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies/{instances[0]['id']}",
            json=update_data
        )
        assert response.status_code == 200
        updated1 = response.json()
        assert updated1["ausdauer"] == "5"
        print(f"Instance 1 ausdauer updated to: {updated1['ausdauer']}")
        
        # Verify second instance still has original ausdauer
        response = self.session.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies")
        assert response.status_code == 200
        all_enemies = response.json()
        
        instance2_data = next((e for e in all_enemies if e["id"] == instances[1]["id"]), None)
        assert instance2_data is not None
        assert instance2_data.get("ausdauer") == "10", \
            f"BUG: Second instance ausdauer was also changed! ausdauer={instance2_data.get('ausdauer')}"
        print(f"SUCCESS: Instance 2 ausdauer unchanged: {instance2_data.get('ausdauer')}")


class TestBackendUuidGeneration:
    """Test that backend generates UUID when no id is provided"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        self.created_ids = []
        yield
        for enemy_id in self.created_ids:
            try:
                self.session.delete(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies/{enemy_id}")
            except Exception:
                pass
    
    def test_backend_generates_uuid_when_no_id_provided(self):
        """Backend should generate UUID when payload has no id field"""
        enemy_data = {
            "name": "TEST_NoIdEnemy",
            "creatureType": "enemy",
            "displayName": "",
            "eventId": ""
            # Note: NO 'id' field
        }
        
        response = self.session.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies",
            json=enemy_data
        )
        assert response.status_code == 200
        data = response.json()
        
        # Backend should have generated an id
        assert "id" in data, "Backend did not generate id"
        assert data["id"] is not None, "Backend generated null id"
        assert len(data["id"]) > 0, "Backend generated empty id"
        
        # Should be a valid UUID format (36 chars with dashes)
        assert len(data["id"]) == 36, f"ID doesn't look like UUID: {data['id']}"
        assert data["id"].count("-") == 4, f"ID doesn't have UUID format: {data['id']}"
        
        self.created_ids.append(data["id"])
        print(f"SUCCESS: Backend generated UUID: {data['id']}")
    
    def test_backend_uses_provided_id_if_given(self):
        """Backend should use provided id if one is given (for imports etc)"""
        custom_id = "custom-test-id-12345"
        enemy_data = {
            "id": custom_id,
            "name": "TEST_CustomIdEnemy",
            "creatureType": "enemy",
            "displayName": "",
            "eventId": ""
        }
        
        response = self.session.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies",
            json=enemy_data
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["id"] == custom_id, f"Backend didn't use provided id. Got: {data['id']}"
        self.created_ids.append(data["id"])
        print(f"SUCCESS: Backend used provided id: {data['id']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
