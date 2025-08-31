import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export class DiceService {
  static async rollDice(config) {
    try {
      const response = await axios.post(`${API}/dice/roll`, config);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Würfeln:', error);
      throw new Error('Würfeln fehlgeschlagen. Bitte versuchen Sie es erneut.');
    }
  }

  static async getDiceHistory() {
    try {
      const response = await axios.get(`${API}/dice/history`);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Laden der Historie:', error);
      throw new Error('Historie konnte nicht geladen werden.');
    }
  }
}