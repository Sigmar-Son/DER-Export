import axios from 'axios';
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
}
