import { http, extractErrorMessage } from './apiClient';

export class ArenaService {
  static async listEnemies(sessionId) {
    try {
      const res = await http.get(`/sessions/${sessionId}/arena/enemies`);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Gegner konnten nicht geladen werden.'));
    }
  }

  static async createEnemy(sessionId, enemy) {
    try {
      const res = await http.post(`/sessions/${sessionId}/arena/enemies`, enemy);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Gegner konnte nicht erstellt werden.'));
    }
  }

  static async updateEnemy(sessionId, enemyId, enemy) {
    try {
      const res = await http.put(`/sessions/${sessionId}/arena/enemies/${enemyId}`, enemy);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Gegner konnte nicht aktualisiert werden.'));
    }
  }

  static async deleteEnemy(sessionId, enemyId) {
    try {
      const res = await http.delete(`/sessions/${sessionId}/arena/enemies/${enemyId}`);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Gegner konnte nicht gelöscht werden.'));
    }
  }
}
