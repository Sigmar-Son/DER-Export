import { http, extractErrorMessage } from './apiClient';

export class SessionService {
  // Session Management
  static async createSession(sessionData) {
    try {
      const response = await http.post('/sessions/', sessionData);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Erstellen der Session:', error);
      throw new Error(extractErrorMessage(error, 'Session konnte nicht erstellt werden.'));
    }
  }

  static async getAllSessions() {
    try {
      const response = await http.get('/sessions/');
      return response.data;
    } catch (error) {
      console.error('Fehler beim Laden der Sessions:', error);
      throw new Error('Sessions konnten nicht geladen werden.');
    }
  }

  static async getSession(sessionId) {
    try {
      const response = await http.get(`/sessions/${sessionId}`);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Laden der Session:', error);
      if (error.response?.status === 404) {
        throw new Error('Session nicht gefunden.');
      }
      throw new Error('Session konnte nicht geladen werden.');
    }
  }

  static async deleteSession(sessionId, password) {
    try {
      const response = await http.delete(`/sessions/${sessionId}`, {
        data: { password },
      });
      return response.data;
    } catch (error) {
      console.error('Fehler beim Löschen der Session:', error);
      throw new Error(extractErrorMessage(error, 'Session konnte nicht gelöscht werden.'));
    }
  }

  static async verifySessionPassword(sessionId, password) {
    try {
      const response = await http.post(`/sessions/${sessionId}/verify-password`, { password });
      return response.data.valid;
    } catch (error) {
      console.error('Fehler bei Passwort-Verifizierung:', error);
      return false;
    }
  }

  // Profile Management
  static async addProfileToSession(sessionId, profileData) {
    try {
      const response = await http.post(`/sessions/${sessionId}/profiles`, profileData);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Hinzufügen des Profils:', error);
      throw new Error(extractErrorMessage(error, 'Profil konnte nicht hinzugefügt werden.'));
    }
  }

  static async getSessionProfiles(sessionId) {
    try {
      const response = await http.get(`/sessions/${sessionId}/profiles`);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Laden der Profile:', error);
      throw new Error('Profile konnten nicht geladen werden.');
    }
  }

  // Transfer: Export
  static async exportSession(sessionId, partyName) {
    try {
      const response = await http.get(`/sessions/${sessionId}/export`, { responseType: 'blob' });
      const blob = new Blob([response.data], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const ts = new Date().toISOString().replace(/[:.]/g, '-');
      a.href = url;
      a.download = `session-${partyName || sessionId}-backup-${ts}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Fehler beim Export:', error);
      throw new Error(extractErrorMessage(error, 'Export fehlgeschlagen.'));
    }
  }

  // Transfer: Import (replace)
  static async importSession(sessionId, file, mode = 'replace') {
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const response = await http.post(`/sessions/${sessionId}/import`, json, { params: { mode } });
      return response.data;
    } catch (error) {
      console.error('Fehler beim Import:', error);
      throw new Error(extractErrorMessage(error, 'Import fehlgeschlagen.'));
    }
  }

  static async undoLastImport(sessionId) {
    try {
      const response = await http.post(`/sessions/${sessionId}/import/undo`);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Rückgängig machen:', error);
      throw new Error(extractErrorMessage(error, 'Rückgängig fehlgeschlagen.'));
    }
  }

  // Online Status Management
  static async setUserOnline(sessionId, profileId) {
    try {
      const response = await http.post(`/sessions/${sessionId}/online`, { profileId });
      return response.data;
    } catch (error) {
      console.error('Fehler beim Setzen des Online-Status:', error);
      throw error;
    }
  }

  static async setUserOffline(sessionId, profileId) {
    try {
      const response = await http.post(`/sessions/${sessionId}/offline`, { profileId });
      return response.data;
    } catch (error) {
      console.error('Fehler beim Setzen des Offline-Status:', error);
      throw error;
    }
  }

  // Profile Management
  static async updateProfile(sessionId, profileId, profileData) {
    try {
      const response = await http.put(`/sessions/${sessionId}/profiles/${profileId}`, profileData);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Aktualisieren des Profils:', error);
      throw new Error(extractErrorMessage(error, 'Profil konnte nicht aktualisiert werden.'));
    }
  }

  // Utility Functions
  static generateSessionId(partyName) {
    const cleanName = partyName.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `${cleanName}-${timestamp}-${random}`;
  }

  static generateSessionLink(sessionId) {
    return `${window.location.origin}/join/${sessionId}`;
  }
}