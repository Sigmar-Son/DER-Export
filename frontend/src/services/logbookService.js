import axios from 'axios';

// Force local backend URL for development/preview
const BACKEND_URL = process.env.NODE_ENV === 'development' || window.location.hostname === 'localhost'
  ? 'http://localhost:8001' 
  : process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';
const API = `${BACKEND_URL}/api`;

export class LogbookService {
  
  static async getLogbookEntries(sessionId) {
    try {
      const response = await axios.get(`${API}/logbook/${sessionId}/entries`);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Laden der Logbuch-Einträge:', error);
      throw new Error('Logbuch-Einträge konnten nicht geladen werden.');
    }
  }

  static async createLogbookEntry(sessionId, entryData) {
    try {
      const response = await axios.post(`${API}/logbook/${sessionId}/entries`, entryData);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Erstellen des Logbuch-Eintrags:', error);
      throw new Error(error.response?.data?.detail || 'Logbuch-Eintrag konnte nicht erstellt werden.');
    }
  }

  static async updateLogbookEntry(entryId, updateData) {
    try {
      const response = await axios.put(`${API}/logbook/entries/${entryId}`, updateData);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Aktualisieren des Logbuch-Eintrags:', error);
      throw new Error(error.response?.data?.detail || 'Logbuch-Eintrag konnte nicht aktualisiert werden.');
    }
  }

  static async deleteLogbookEntry(entryId) {
    try {
      const response = await axios.delete(`${API}/logbook/entries/${entryId}`);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Löschen des Logbuch-Eintrags:', error);
      throw new Error(error.response?.data?.detail || 'Logbuch-Eintrag konnte nicht gelöscht werden.');
    }
  }
}