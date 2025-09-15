import { http, apiUrl } from './apiClient';

export class CharacterService {
  static async uploadBase(file) {
    const form = new FormData();
    form.append('file', file);
    const res = await http.post('/character/base', form, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  }

  static async getSheetMeta(sessionId, playerId) {
    const res = await http.get(`/character/sheets/${sessionId}/${playerId}`);
    return res.data;
  }

  static fileUrl(sessionId, playerId) {
    return apiUrl(`/character/sheets/${sessionId}/${playerId}/file`);
  }

  static async replaceSheet(sessionId, playerId, file) {
    const form = new FormData();
    form.append('file', file);
    const res = await http.post(`/character/sheets/${sessionId}/${playerId}`, form, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  }

  // Notes (Parchment pages)
  static async getNotes(sessionId, playerId) {
    const res = await http.get(`/character/notes/${sessionId}/${playerId}`);
    return res.data;
  }

  static async createNote(sessionId, playerId) {
    const res = await http.post(`/character/notes/${sessionId}/${playerId}`);
    return res.data;
  }

  static async updateNote(sessionId, playerId, noteId, content) {
    const res = await http.put(`/character/notes/${sessionId}/${playerId}/${noteId}`, { content });
    return res.data;
  }

  static async deleteNote(sessionId, playerId, noteId) {
    const res = await http.delete(`/character/notes/${sessionId}/${playerId}/${noteId}`);
    return res.data;
  }

  // Notes settings
  static async getNotesSettings(sessionId, playerId) {
    const res = await http.get(`/character/notes-settings/${sessionId}/${playerId}`);
    return res.data;
  }

  static async updateNotesSettings(sessionId, playerId, settings) {
    const res = await http.put(`/character/notes-settings/${sessionId}/${playerId}`, settings);
    return res.data;
  }
}