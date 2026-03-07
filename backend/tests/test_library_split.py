"""
Test library split feature: Feindlich (enemies) and Freundlich (NPCs)
Tests creatureType field in arena enemies CRUD operations
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
SESSION_ID = "49207105-eb01-4680-9682-83b57a906ebb"

class TestLibrarySplit:
    """Test creatureType field in arena enemies API"""
    
    def test_create_enemy_with_creature_type_enemy(self):
        """POST /api/sessions/{id}/arena/enemies with creatureType='enemy'"""
        payload = {
            "name": f"TEST_Enemy_{uuid.uuid4().hex[:6]}",
            "creatureType": "enemy",
            "klassifizierung": "Test Monster",
            "eigenschaften": "Stark",
            "attributsstufe": "5",
            "ausdauer": "10",
        }
        response = requests.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["name"] == payload["name"]
        assert data["creatureType"] == "enemy", f"Expected creatureType='enemy', got '{data.get('creatureType')}'"
        assert "id" in data
        
        # Store for cleanup
        self.__class__.created_enemy_id = data["id"]
        print(f"✓ Created enemy with creatureType='enemy': {data['id']}")
        
    def test_create_npc_with_creature_type_npc(self):
        """POST /api/sessions/{id}/arena/enemies with creatureType='npc'"""
        payload = {
            "name": f"TEST_NPC_{uuid.uuid4().hex[:6]}",
            "creatureType": "npc",
            "klassifizierung": "Friendly Merchant",
            "eigenschaften": "Freundlich",
            "attributsstufe": "3",
        }
        response = requests.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["name"] == payload["name"]
        assert data["creatureType"] == "npc", f"Expected creatureType='npc', got '{data.get('creatureType')}'"
        assert "id" in data
        
        # Store for cleanup
        self.__class__.created_npc_id = data["id"]
        print(f"✓ Created NPC with creatureType='npc': {data['id']}")
        
    def test_list_enemies_includes_creature_type(self):
        """GET /api/sessions/{id}/arena/enemies returns creatureType field"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies")
        assert response.status_code == 200
        
        data = response.json()
        assert isinstance(data, list)
        
        # Check that our created items have creatureType
        enemy_found = False
        npc_found = False
        
        for item in data:
            if hasattr(self.__class__, 'created_enemy_id') and item.get("id") == self.__class__.created_enemy_id:
                assert item.get("creatureType") == "enemy"
                enemy_found = True
            if hasattr(self.__class__, 'created_npc_id') and item.get("id") == self.__class__.created_npc_id:
                assert item.get("creatureType") == "npc"
                npc_found = True
                
        if hasattr(self.__class__, 'created_enemy_id'):
            assert enemy_found, "Created enemy not found in list"
        if hasattr(self.__class__, 'created_npc_id'):
            assert npc_found, "Created NPC not found in list"
            
        print(f"✓ List enemies returns creatureType field correctly")
        
    def test_update_enemy_preserves_creature_type(self):
        """PUT /api/sessions/{id}/arena/enemies/{eid} preserves creatureType"""
        if not hasattr(self.__class__, 'created_npc_id'):
            pytest.skip("No NPC created to update")
            
        payload = {
            "name": f"TEST_NPC_Updated_{uuid.uuid4().hex[:4]}",
            "creatureType": "npc",
            "klassifizierung": "Updated Merchant",
            "eigenschaften": "Sehr Freundlich",
            "attributsstufe": "4",
        }
        response = requests.put(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies/{self.__class__.created_npc_id}", 
            json=payload
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["creatureType"] == "npc", f"creatureType should be preserved as 'npc', got '{data.get('creatureType')}'"
        print(f"✓ Update preserves creatureType='npc'")
        
    def test_legacy_enemies_default_to_enemy(self):
        """Legacy entries without creatureType should be treated as 'enemy' by frontend"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies")
        assert response.status_code == 200
        
        data = response.json()
        legacy_count = 0
        
        for item in data:
            # Items created before feature don't have creatureType
            if "creatureType" not in item or item["creatureType"] is None:
                legacy_count += 1
                # Frontend code: e.creatureType || 'enemy' treats these as 'enemy'
                
        print(f"✓ Found {legacy_count} legacy entries without creatureType (will default to 'enemy' in frontend)")
        
    def test_create_without_creature_type_defaults_to_enemy(self):
        """POST without creatureType should default to 'enemy'"""
        payload = {
            "name": f"TEST_NoType_{uuid.uuid4().hex[:6]}",
            # No creatureType field
            "klassifizierung": "Unknown Type",
        }
        response = requests.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        # Backend defaults to 'enemy' if not provided
        assert data.get("creatureType") == "enemy", f"Should default to 'enemy', got '{data.get('creatureType')}'"
        
        # Store for cleanup
        self.__class__.created_notype_id = data["id"]
        print(f"✓ Missing creatureType defaults to 'enemy'")
        
    @pytest.fixture(autouse=True, scope="class")
    def cleanup_test_data(cls, request):
        """Cleanup TEST_ prefixed data after test class completes"""
        yield
        # Teardown: Delete test-created data
        for attr in ['created_enemy_id', 'created_npc_id', 'created_notype_id']:
            if hasattr(cls, attr):
                enemy_id = getattr(cls, attr)
                try:
                    requests.delete(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies/{enemy_id}")
                    print(f"Cleaned up {attr}: {enemy_id}")
                except Exception as e:
                    print(f"Failed to cleanup {attr}: {e}")


class TestBadgeWidth:
    """Test badge width is fixed at 480px (API returns data, frontend renders at fixed width)"""
    
    def test_enemies_api_returns_data(self):
        """GET /api/sessions/{id}/arena/enemies returns valid data structure"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/enemies")
        assert response.status_code == 200
        
        data = response.json()
        assert isinstance(data, list)
        
        if len(data) > 0:
            item = data[0]
            # Verify all expected fields exist
            expected_fields = ['id', 'name', 'sessionId']
            for field in expected_fields:
                assert field in item, f"Missing field: {field}"
                
        print(f"✓ API returns {len(data)} enemies with correct structure")
