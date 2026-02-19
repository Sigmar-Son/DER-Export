import { http, extractErrorMessage } from './apiClient';

export class ArenaService {
  // ===== Bibliothek-Gegner (Templates) =====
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

  // ===== Arena-Kampf-Status =====
  static async getCombatStatus(sessionId) {
    try {
      const res = await http.get(`/sessions/${sessionId}/arena/combat-status`);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Kampf-Status konnte nicht geladen werden.'));
    }
  }

  static async startCombat(sessionId) {
    try {
      const res = await http.post(`/sessions/${sessionId}/arena/combat/start`);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Kampf konnte nicht gestartet werden.'));
    }
  }

  static async endCombat(sessionId) {
    try {
      const res = await http.post(`/sessions/${sessionId}/arena/combat/end`);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Kampf konnte nicht beendet werden.'));
    }
  }

  static async closeCombatAndArchive(sessionId, eventName) {
    try {
      const res = await http.post(`/sessions/${sessionId}/arena/combat/close`, { eventName });
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Kampf konnte nicht archiviert werden.'));
    }
  }

  static async listArchives(sessionId) {
    try {
      const res = await http.get(`/sessions/${sessionId}/arena/archives`);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Archiv konnte nicht geladen werden.'));
    }
  }

  // ===== Aktive Arena-Gegner (im Kampf) =====
  static async getActiveEnemies(sessionId) {
    try {
      const res = await http.get(`/sessions/${sessionId}/arena/active-enemies`);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Aktive Gegner konnten nicht geladen werden.'));
    }
  }

  static async addEnemyToArena(sessionId, enemyData) {
    try {
      const res = await http.post(`/sessions/${sessionId}/arena/active-enemies`, enemyData);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Gegner konnte nicht zur Arena hinzugefügt werden.'));
    }
  }

  static async updateActiveEnemy(sessionId, enemyId, enemyData) {
    try {
      const res = await http.put(`/sessions/${sessionId}/arena/active-enemies/${enemyId}`, enemyData);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Aktiver Gegner konnte nicht aktualisiert werden.'));
    }
  }

  static async removeEnemyFromArena(sessionId, enemyId) {
    try {
      const res = await http.delete(`/sessions/${sessionId}/arena/active-enemies/${enemyId}`);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Gegner konnte nicht aus der Arena entfernt werden.'));
    }
  }

  // ===== Combat Positions (Helden-Positionierung) =====
  static async getCombatPositions(sessionId) {
    try {
      const res = await http.get(`/sessions/${sessionId}/arena/combat-positions`);
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Kampf-Positionen konnten nicht geladen werden.'));
    }
  }

  static async updateCombatPositions(sessionId, positions) {
    try {
      const res = await http.post(`/sessions/${sessionId}/arena/combat-positions/update`, { positions });
      return res.data;
    } catch (e) {
      throw new Error(extractErrorMessage(e, 'Kampf-Positionen konnten nicht aktualisiert werden.'));
    }
  }
}

