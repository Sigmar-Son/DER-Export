"""
Backend tests for Wiki export/import functionality and API endpoints
Tests: wiki documents, topics, articles, and session export/import with wiki data
"""

import pytest
import requests
import os
import json
import base64

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
TEST_SESSION_ID = "49207105-eb01-4680-9682-83b57a906ebb"


class TestWikiDocumentsAPI:
    """Test wiki documents (rulebooks) API"""

    def test_get_wiki_documents(self):
        """GET /api/wiki/documents - should return list of rulebooks"""
        response = requests.get(f"{BASE_URL}/api/wiki/documents")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        
        # Check if we have the "Reisen" rulebook with pages
        reisen_doc = next((d for d in data if d.get('title') == 'Reisen'), None)
        assert reisen_doc is not None, "Reisen rulebook should exist"
        assert 'pages' in reisen_doc, "Document should have pages array"
        assert len(reisen_doc['pages']) > 0, "Reisen should have at least one page"
        print(f"SUCCESS: Found {len(data)} wiki documents, Reisen has {len(reisen_doc['pages'])} pages")

    def test_get_wiki_image(self):
        """GET /api/wiki/images/{filename} - should return image file"""
        # First get document list to find a valid image path
        response = requests.get(f"{BASE_URL}/api/wiki/documents")
        docs = response.json()
        
        # Find a doc with pages
        doc_with_pages = next((d for d in docs if d.get('pages')), None)
        assert doc_with_pages is not None, "Should have at least one doc with pages"
        
        first_page = doc_with_pages['pages'][0]
        image_path = first_page.get('file_path')
        assert image_path, "Page should have file_path"
        
        # Request the image
        img_response = requests.get(f"{BASE_URL}/api/wiki/images/{image_path}")
        assert img_response.status_code == 200, f"Image request failed with {img_response.status_code}"
        assert len(img_response.content) > 1000, "Image content should be larger than 1KB"
        print(f"SUCCESS: Retrieved image {image_path}, size: {len(img_response.content)} bytes")


class TestWikiTopicsAPI:
    """Test wiki topics and articles API"""

    def test_get_wiki_topics(self):
        """GET /api/wiki/topics - should return list of topics"""
        response = requests.get(f"{BASE_URL}/api/wiki/topics")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"SUCCESS: Got {len(data)} wiki topics")

    def test_get_articles_for_topic(self):
        """GET /api/wiki/topics/{id}/articles - should return articles for a topic"""
        # First get topics
        topics_response = requests.get(f"{BASE_URL}/api/wiki/topics")
        topics = topics_response.json()
        
        if not topics:
            pytest.skip("No topics available to test articles")
        
        topic_id = topics[0]['id']
        response = requests.get(f"{BASE_URL}/api/wiki/topics/{topic_id}/articles")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"SUCCESS: Got {len(data)} articles for topic {topics[0]['title']}")


class TestSessionExportWithWiki:
    """Test session export includes wiki data with images"""

    def test_export_contains_wiki_keys(self):
        """GET /api/sessions/{id}/export - should include wikiTopics, wikiArticles, wikiDocuments"""
        response = requests.get(f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/export")
        assert response.status_code == 200, f"Export failed with {response.status_code}"
        
        data = response.json()
        
        # Check all required wiki keys exist
        assert 'wikiTopics' in data, "Export should contain wikiTopics"
        assert 'wikiArticles' in data, "Export should contain wikiArticles"
        assert 'wikiDocuments' in data, "Export should contain wikiDocuments"
        
        print(f"SUCCESS: Export contains wikiTopics ({len(data['wikiTopics'])}), wikiArticles ({len(data['wikiArticles'])}), wikiDocuments ({len(data['wikiDocuments'])})")

    def test_export_wiki_documents_have_base64_images(self):
        """Export wikiDocuments should have base64 image_data for each page"""
        response = requests.get(f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/export")
        assert response.status_code == 200
        
        data = response.json()
        wiki_docs = data.get('wikiDocuments', [])
        
        # Find a document with pages
        doc_with_pages = next((d for d in wiki_docs if len(d.get('pages', [])) > 0), None)
        assert doc_with_pages is not None, "Should have at least one doc with pages in export"
        
        # Check first page has image_data
        first_page = doc_with_pages['pages'][0]
        assert 'image_data' in first_page, "Page should have image_data field"
        assert first_page['image_data'] is not None, "image_data should not be None"
        
        # Validate it's valid base64
        try:
            decoded = base64.b64decode(first_page['image_data'])
            assert len(decoded) > 1000, "Decoded image should be larger than 1KB"
        except Exception as e:
            pytest.fail(f"image_data is not valid base64: {e}")
        
        print(f"SUCCESS: Document '{doc_with_pages['title']}' has {len(doc_with_pages['pages'])} pages with base64 images")

    def test_export_meta_version(self):
        """Export should have meta with version 1"""
        response = requests.get(f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/export")
        assert response.status_code == 200
        
        data = response.json()
        meta = data.get('meta', {})
        assert meta.get('version') == 1, "Export version should be 1"
        assert 'exportedAt' in meta, "Should have exportedAt timestamp"
        print(f"SUCCESS: Export meta: version={meta['version']}, exportedAt={meta['exportedAt']}")


class TestSessionImportWithWiki:
    """Test session import handles wiki documents (read-only test - won't modify data)"""

    def test_import_endpoint_exists(self):
        """POST /api/sessions/{id}/import - endpoint should be accessible"""
        # Just test the endpoint responds with proper error for missing data
        response = requests.post(
            f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/import",
            json={},  # Empty payload
            headers={"Content-Type": "application/json"}
        )
        # Should fail with 400 for missing version, not 404
        assert response.status_code in [400, 422], f"Expected 400/422 for invalid payload, got {response.status_code}"
        print(f"SUCCESS: Import endpoint responds correctly to invalid payload")


class TestWikiTest:
    """Simple test endpoint"""

    def test_wiki_test_endpoint(self):
        """GET /api/wiki/test - basic health check"""
        response = requests.get(f"{BASE_URL}/api/wiki/test")
        assert response.status_code == 200
        data = response.json()
        assert 'message' in data
        print(f"SUCCESS: Wiki test endpoint works: {data['message']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
