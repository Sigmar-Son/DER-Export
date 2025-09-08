// Force local backend URL for development/preview
const BACKEND_URL = process.env.NODE_ENV === 'development' || window.location.hostname === 'localhost'
  ? 'http://localhost:8001'
  : process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

class CharacterService {
  /**
   * Create a new character sheet for a player
   */
  static async createCharacterSheet(sessionId, playerId, playerName, characterData, customPages = []) {
    const backendUrl = BACKEND_URL;
    const response = await fetch(`${backendUrl}/api/character/sheets/${sessionId}/${playerId}?player_name=${encodeURIComponent(playerName)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        data: characterData,
        customPages: customPages
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Failed to create character sheet');
    }

    return response.json();
  }

  /**
   * Get character sheet for a specific player
   */
  static async getCharacterSheet(sessionId, playerId) {
    const backendUrl = BACKEND_URL;
    const response = await fetch(`${backendUrl}/api/character/sheets/${sessionId}/${playerId}`);

    if (response.status === 404) {
      return null; // Character sheet doesn't exist yet
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Failed to get character sheet');
    }

    return response.json();
  }

  /**
   * Update an existing character sheet
   */
  static async updateCharacterSheet(sessionId, playerId, updateData) {
    const backendUrl = BACKEND_URL;
    const response = await fetch(`${backendUrl}/api/character/sheets/${sessionId}/${playerId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updateData),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Failed to update character sheet');
    }

    return response.json();
  }

  /**
   * Delete a character sheet
   */
  static async deleteCharacterSheet(sessionId, playerId) {
    const backendUrl = BACKEND_URL;
    const response = await fetch(`${backendUrl}/api/character/sheets/${sessionId}/${playerId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Failed to delete character sheet');
    }

    return response.json();
  }

  /**
   * Add a custom page to a character sheet
   */
  static async addCustomPage(sessionId, playerId, title, content = '') {
    const backendUrl = BACKEND_URL;
    const response = await fetch(`${backendUrl}/api/character/sheets/${sessionId}/${playerId}/pages?title=${encodeURIComponent(title)}&content=${encodeURIComponent(content)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Failed to add custom page');
    }

    return response.json();
  }

  /**
   * Update a custom page
   */
  static async updateCustomPage(sessionId, playerId, pageId, title, content) {
    const backendUrl = BACKEND_URL;
    const response = await fetch(`${backendUrl}/api/character/sheets/${sessionId}/${playerId}/pages/${pageId}?title=${encodeURIComponent(title)}&content=${encodeURIComponent(content)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Failed to update custom page');
    }

    return response.json();
  }

  /**
   * Delete a custom page
   */
  static async deleteCustomPage(sessionId, playerId, pageId) {
    const backendUrl = BACKEND_URL;
    const response = await fetch(`${backendUrl}/api/character/sheets/${sessionId}/${playerId}/pages/${pageId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || 'Failed to delete custom page');
    }

    return response.json();
  }

  /**
   * Get the PDF URL for the character sheet template
   */
  static getCharacterSheetPdfUrl() {
    return 'https://customer-assets.emergentagent.com/job_aba1e11a-d2f0-470c-8a1d-c0600d2161ca/artifacts/swdlgfj2_Charakterbogen%20%28ausf%C3%BCllbar%29.pdf';
  }
}

export { CharacterService };