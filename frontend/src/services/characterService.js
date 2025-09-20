import { http } from './apiClient';

export class CharacterService {
  static async setBaseByUrl(url) {
    const res = await http.post('/character/base/by-url', { url });
    return res.data;
  }
  static async importMapping(url) {
    const res = await http.post('/character/mapping/import', { url });
    return res.data;
  }
  static async getMapping() {
    const res = await http.get('/character/mapping');
    return res.data;
  }

  // Overlay values
  static async getOverlay(sessionId, playerId) {
    const res = await http.get(`/character/overlay/${sessionId}/${playerId}`);
    return res.data;
  }
  static async updateOverlay(sessionId, playerId, values) {
    const res = await http.put(`/character/overlay/${sessionId}/${playerId}`, { values });
    return res.data;
  }

  // Notes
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
}