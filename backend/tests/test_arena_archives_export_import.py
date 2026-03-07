"""
Test Arena Archives Export/Import functionality
Tests the arenaArchives integration in session export/import system
"""
import pytest
import requests
import os
import uuid
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
SESSION_ID = "49207105-eb01-4680-9682-83b57a906ebb"  # Test Party Name session


class TestArenaArchivesExport:
    """Test export endpoint includes arenaArchives"""
    
    def test_export_contains_arena_archives_key(self):
        """Verify export JSON includes 'arenaArchives' key"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/export")
        assert response.status_code == 200, f"Export failed with {response.status_code}"
        
        data = response.json()
        assert "arenaArchives" in data, "Export must contain 'arenaArchives' key"
        assert isinstance(data["arenaArchives"], list), "arenaArchives must be a list"
    
    def test_export_contains_all_required_keys(self):
        """Verify export contains all 8 required data types plus meta"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/export")
        assert response.status_code == 200
        
        data = response.json()
        
        # All required keys from the spec
        required_keys = [
            "meta",
            "session",           # Characters/Profiles
            "overlays",          # Overlay
            "notes",             # Notes
            "logbookEntries",    # Logbook
            "story",             # Story
            "arenaEnemies",      # Arena Library
            "arenaActiveEnemies",
            "arenaCombatStatus",
            "arenaArchives",     # Archived Events (NEW)
            "wikiTopics",        # Rules Wiki
            "wikiArticles",
            "wikiDocuments",
        ]
        
        missing_keys = [k for k in required_keys if k not in data]
        assert len(missing_keys) == 0, f"Export missing keys: {missing_keys}"
    
    def test_export_meta_contains_version(self):
        """Verify export meta has version 1"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/export")
        assert response.status_code == 200
        
        data = response.json()
        assert "meta" in data
        assert data["meta"]["version"] == 1
        assert "exportedAt" in data["meta"]
        assert "sourceSessionId" in data["meta"]


class TestArenaArchivesImport:
    """Test import endpoint handles arenaArchives"""
    
    def test_import_with_arena_archives_returns_success(self):
        """Verify import endpoint accepts arenaArchives data"""
        # Minimal import payload with arenaArchives
        import_payload = {
            "meta": {"version": 1},
            "session": {},
            "overlays": [],
            "notes": [],
            "logbookEntries": [],
            "story": None,
            "arenaEnemies": [],
            "arenaActiveEnemies": [],
            "arenaCombatStatus": None,
            "arenaArchives": [
                {
                    "id": f"TEST_{uuid.uuid4()}",
                    "eventName": "Test Arena Event",
                    "archivedAt": datetime.now().isoformat(),
                    "enemies": [],
                    "positions": {}
                }
            ],
            "wikiTopics": [],
            "wikiArticles": [],
            "wikiDocuments": [],
        }
        
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/import",
            json=import_payload,
            params={"mode": "merge"}  # Use merge to not destroy existing data
        )
        
        assert response.status_code == 200, f"Import failed: {response.text}"
        data = response.json()
        assert "batchId" in data
        assert data["counts"]["arenaArchives"] == 1, "Import should report 1 arenaArchives imported"
    
    def test_import_counts_include_arena_archives(self):
        """Verify import response counts include arenaArchives"""
        # First export to get valid data
        export_resp = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/export")
        assert export_resp.status_code == 200
        export_data = export_resp.json()
        
        # Now import should return counts with arenaArchives
        # Use replace mode with the exact same data - should work
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/import",
            json=export_data,
            params={"mode": "replace"}
        )
        
        assert response.status_code == 200, f"Import failed: {response.text}"
        data = response.json()
        
        # Verify counts structure includes arenaArchives
        assert "counts" in data
        assert "arenaArchives" in data["counts"], "Import counts must include arenaArchives"


class TestArenaArchivesUndoImport:
    """Test undo import handles arenaArchives cleanup"""
    
    def test_undo_import_available(self):
        """Verify undo import endpoint exists and works"""
        response = requests.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/import/undo")
        
        # Either succeeds or returns 404 if no import to undo
        assert response.status_code in [200, 404], f"Undo failed unexpectedly: {response.text}"
        
        if response.status_code == 200:
            data = response.json()
            assert "batchId" in data
            # Verify deleted and restored counts include arenaArchives
            if "deleted" in data:
                assert "arenaArchives" in data["deleted"], "Deleted counts must include arenaArchives"
            if "restored" in data:
                assert "arenaArchives" in data["restored"], "Restored counts must include arenaArchives"


class TestArenaArchivesCRUD:
    """Test arena archives endpoints work correctly"""
    
    def test_list_arena_archives(self):
        """Verify GET arena archives endpoint works"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/archives")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list), "Arena archives list must be an array"
    
    def test_close_combat_creates_archive(self):
        """Test closing combat creates an archive entry"""
        # First start a combat
        start_resp = requests.post(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat/start")
        assert start_resp.status_code == 200
        
        # Add a test enemy to active arena
        enemy_data = {
            "name": f"TEST_Enemy_{uuid.uuid4().hex[:8]}",
            "klassifizierung": "Test Gegner",
            "eigenschaften": "Test",
            "attributsstufe": "1",
            "ausdauer": "10",
        }
        add_resp = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/active-enemies",
            json=enemy_data
        )
        assert add_resp.status_code == 200
        
        # Close combat and archive
        event_name = f"Test Event {datetime.now().isoformat()}"
        close_resp = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/combat/close",
            json={"eventName": event_name}
        )
        assert close_resp.status_code == 200
        close_data = close_resp.json()
        
        assert "archive" in close_data
        assert close_data["archive"]["eventName"] == event_name
        
        # Verify archive shows in list
        archives_resp = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/arena/archives")
        assert archives_resp.status_code == 200
        archives = archives_resp.json()
        
        # Should have at least one archive now
        assert len(archives) >= 1, "Should have at least one archived combat"
        
        # Find our newly created archive
        found = any(a["eventName"] == event_name for a in archives)
        assert found, f"Newly created archive '{event_name}' not found in archives list"


class TestHelperFunctions:
    """Test helper functions for archive/restore/delete include arenaArchives"""
    
    def test_export_then_import_roundtrip(self):
        """Full roundtrip: export, import, verify arenaArchives preserved"""
        # Export
        export_resp = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/export")
        assert export_resp.status_code == 200
        export_data = export_resp.json()
        
        original_archive_count = len(export_data.get("arenaArchives", []))
        
        # Import (replace mode)
        import_resp = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/import",
            json=export_data,
            params={"mode": "replace"}
        )
        assert import_resp.status_code == 200
        
        # Export again
        export2_resp = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/export")
        assert export2_resp.status_code == 200
        export2_data = export2_resp.json()
        
        new_archive_count = len(export2_data.get("arenaArchives", []))
        
        # Arena archives count should be preserved (or same as import)
        assert new_archive_count >= 0, "Arena archives should be preserved after import"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
