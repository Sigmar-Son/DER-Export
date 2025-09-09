import { http, extractErrorMessage } from './apiClient';

export class LogbookService {
  static async getLogbookEntries(sessionId) {
    try {
      const response = await http.get(`/logbook/${sessionId}/entries`);
      return response.data;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Fehler beim Laden der Logbuch-Einträge:', error);
      throw new Error('Logbuch-Einträge konnten nicht geladen werden.');
    }
  }

  static async createLogbookEntry(sessionId, entryData) {
    try {
      const response = await http.post(`/logbook/${sessionId}/entries`, entryData);
      return response.data;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Fehler beim Erstellen des Logbuch-Eintrags:', error);
      throw new Error(extractErrorMessage(error, 'Logbuch-Eintrag konnte nicht erstellt werden.'));
    }
  }

  static async updateLogbookEntry(entryId, updateData) {
    try {
      const response = await http.put(`/logbook/entries/${entryId}`, updateData);
      return response.data;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Fehler beim Aktualisieren des Logbuch-Eintrags:', error);
      throw new Error(extractErrorMessage(error, 'Logbuch-Eintrag konnte nicht aktualisiert werden.'));
    }
  }

  static async deleteLogbookEntry(entryId) {
    try {
      const response = await http.delete(`/logbook/entries/${entryId}`);
      return response.data;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Fehler beim Löschen des Logbuch-Eintrags:', error);
      throw new Error(extractErrorMessage(error, 'Logbuch-Eintrag konnte nicht gelöscht werden.'));
    }
  }
}