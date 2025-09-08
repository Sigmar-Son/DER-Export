import axios from 'axios';

// Force local backend URL for development/preview  
const BACKEND_URL = process.env.NODE_ENV === 'development' || window.location.hostname === 'localhost'
  ? 'http://localhost:8001'
  : process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';
const API = `${BACKEND_URL}/api`;

export class DiceService {
  static async rollDice(config, sessionId) {
    try {
      const response = await axios.post(`${API}/dice/roll/${sessionId}`, config);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Würfeln:', error);
      throw new Error('Würfeln fehlgeschlagen. Bitte versuchen Sie es erneut.');
    }
  }

  static async getDiceHistory(sessionId) {
    try {
      const response = await axios.get(`${API}/dice/history/${sessionId}`);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Laden der Historie:', error);
      throw new Error('Historie konnte nicht geladen werden.');
    }
  }

  static async getLatestResult(sessionId) {
    try {
      const response = await axios.get(`${API}/dice/latest/${sessionId}`);
      return response.data;
    } catch (error) {
      if (error.response?.status === 404) {
        // Kein Ergebnis vorhanden - das ist normal für neue Sessions
        return null;
      }
      console.error('Fehler beim Laden des neuesten Ergebnisses:', error);
      throw new Error('Neuestes Ergebnis konnte nicht geladen werden.');
    }
  }

  static connectToSSE(sessionId, onEvent, onError) {
    const sseUrl = `${API}/sse/session/${sessionId}`;
    const eventSource = new EventSource(sseUrl);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (onEvent) {
          onEvent(data);
        }
      } catch (error) {
        console.error('Error parsing SSE event:', error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE connection error:', error);
      if (onError) {
        onError(error);
      }
    };

    return eventSource;
  }
}