/* global EventSource */

import { http, sseUrl } from './apiClient';

export class DiceService {
  static async rollDice(config, sessionId) {
    try {
      const response = await http.post(`/dice/roll/${sessionId}`, config);
      return response.data;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Fehler beim Würfeln:', error);
      throw new Error('Würfeln fehlgeschlagen. Bitte versuchen Sie es erneut.');
    }
  }

  static async getDiceHistory(sessionId) {
    try {
      const response = await http.get(`/dice/history/${sessionId}`);
      return response.data;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Fehler beim Laden der Historie:', error);
      throw new Error('Historie konnte nicht geladen werden.');
    }
  }

  static async getLatestResult(sessionId) {
    try {
      const response = await http.get(`/dice/latest/${sessionId}`);
      return response.data;
    } catch (error) {
      if (error.response?.status === 404) {
        // Kein Ergebnis vorhanden - das ist normal für neue Sessions
        return null;
      }
      // eslint-disable-next-line no-console
      console.error('Fehler beim Laden des neuesten Ergebnisses:', error);
      throw new Error('Neuestes Ergebnis konnte nicht geladen werden.');
    }
  }

  static connectToSSE(sessionId, onEvent, onError) {
    const url = sseUrl(`/sse/session/${sessionId}`);
    const eventSource = new EventSource(url);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (onEvent) onEvent(data);
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Error parsing SSE event:', error);
      }
    };

    eventSource.onerror = (error) => {
      // eslint-disable-next-line no-console
      console.error('SSE connection error:', error);
      if (onError) onError(error);
    };

    return eventSource;
  }
}