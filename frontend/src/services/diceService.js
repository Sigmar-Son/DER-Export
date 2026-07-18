/* global EventSource */

import { http, sseUrl } from './apiClient';

/**
 * SSE Manager — Singleton pro Session.
 * Eine einzige SSE-Verbindung pro Session mit Auto-Reconnect.
 * Alle Komponenten registrieren sich als Listener.
 */
class SSEManager {
  constructor() {
    this.connections = {}; // sessionId -> { es, listeners, reconnectTimer, retryCount }
  }

  subscribe(sessionId, onEvent) {
    if (!sessionId) return () => {};

    if (!this.connections[sessionId]) {
      this.connections[sessionId] = {
        es: null,
        listeners: new Set(),
        reconnectTimer: null,
        retryCount: 0,
      };
      this._connect(sessionId);
    }

    this.connections[sessionId].listeners.add(onEvent);

    // Return unsubscribe function
    return () => {
      const conn = this.connections[sessionId];
      if (!conn) return;
      conn.listeners.delete(onEvent);
      // Close connection if no more listeners
      if (conn.listeners.size === 0) {
        this._disconnect(sessionId);
      }
    };
  }

  _connect(sessionId) {
    const conn = this.connections[sessionId];
    if (!conn) return;

    // Clean up old connection
    if (conn.es) {
      try { conn.es.close(); } catch (_) { /* safe close */ }
    }
    clearTimeout(conn.reconnectTimer);

    const url = sseUrl(`/sse/session/${sessionId}`);
    const es = new EventSource(url);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'ping') return; // Ignore keepalive pings
        conn.retryCount = 0; // Reset on successful message
        conn.listeners.forEach(fn => {
          try { fn(data); } catch (e) { console.error('SSE listener error:', e); }
        });
      } catch (e) {
        console.error('SSE parse error:', e);
      }
    };

    es.onerror = () => {
      // Connection lost — schedule reconnect with backoff
      try { es.close(); } catch (_) { /* safe close */ }
      conn.es = null;

      if (conn.listeners.size === 0) {
        // No listeners left, don't reconnect
        delete this.connections[sessionId];
        return;
      }

      const delay = Math.min(1000 * Math.pow(2, conn.retryCount), 15000); // 1s, 2s, 4s, 8s, max 15s
      conn.retryCount++;
      console.log(`SSE reconnecting in ${delay}ms (attempt ${conn.retryCount})...`);
      conn.reconnectTimer = setTimeout(() => this._connect(sessionId), delay);
    };

    es.onopen = () => {
      conn.retryCount = 0;
    };

    conn.es = es;
  }

  _disconnect(sessionId) {
    const conn = this.connections[sessionId];
    if (!conn) return;
    clearTimeout(conn.reconnectTimer);
    if (conn.es) {
      try { conn.es.close(); } catch (_) { /* safe close */ }
    }
    delete this.connections[sessionId];
  }
}

export const sseManager = new SSEManager();

export class DiceService {
  static async rollDice(config, sessionId) {
    try {
      const response = await http.post(`/dice/roll/${sessionId}`, config);
      return response.data;
    } catch (error) {
      console.error('Fehler beim Würfeln:', error);
      throw new Error('Würfeln fehlgeschlagen. Bitte versuchen Sie es erneut.');
    }
  }

  static async getDiceHistory(sessionId) {
    try {
      const response = await http.get(`/dice/history/${sessionId}`);
      return response.data;
    } catch (error) {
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
        return null;
      }
      console.error('Fehler beim Laden des neuesten Ergebnisses:', error);
      throw new Error('Neuestes Ergebnis konnte nicht geladen werden.');
    }
  }

  /**
   * @deprecated Use sseManager.subscribe() instead for shared connection
   */
  static connectToSSE(sessionId, onEvent, onError) {
    const url = sseUrl(`/sse/session/${sessionId}`);
    const eventSource = new EventSource(url);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (onEvent) onEvent(data);
      } catch (error) {
        console.error('Error parsing SSE event:', error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE connection error:', error);
      if (onError) onError(error);
    };

    return eventSource;
  }
}
