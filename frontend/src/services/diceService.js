/* global EventSource */

import { http, sseUrl } from './apiClient';

/**
 * SSE Manager — Singleton pro Session.
 * Eine einzige SSE-Verbindung pro Session mit Auto-Reconnect + Health-Check.
 */
class SSEManager {
  constructor() {
    this.connections = {}; // sessionId -> { es, listeners, reconnectTimer, retryCount, healthInterval }
  }

  subscribe(sessionId, onEvent) {
    if (!sessionId) return () => {};

    if (!this.connections[sessionId]) {
      this.connections[sessionId] = {
        es: null,
        listeners: new Set(),
        reconnectTimer: null,
        retryCount: 0,
        healthInterval: null,
      };
      this._connect(sessionId);
    }

    const conn = this.connections[sessionId];
    conn.listeners.add(onEvent);

    // Return unsubscribe function
    return () => {
      if (!this.connections[sessionId]) return;
      this.connections[sessionId].listeners.delete(onEvent);
      if (this.connections[sessionId].listeners.size === 0) {
        this._disconnect(sessionId);
      }
    };
  }

  _connect(sessionId) {
    const conn = this.connections[sessionId];
    if (!conn) return;

    // Clean up old connection
    if (conn.es) {
      try { conn.es.close(); } catch (_) { /* safe */ }
    }
    clearTimeout(conn.reconnectTimer);
    clearInterval(conn.healthInterval);

    const url = sseUrl(`/sse/session/${sessionId}`);
    const es = new EventSource(url);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'ping') return;
        // On reconnect confirmation, notify listeners to refetch state
        if (data.type === 'connected' && conn.retryCount > 0) {
          const fns = [...conn.listeners];
          fns.forEach(fn => {
            try { fn({ type: '_reconnected' }); } catch (_) { /* safe */ }
          });
        }
        conn.retryCount = 0;
        const fns = [...conn.listeners];
        fns.forEach(fn => {
          try { fn(data); } catch (e) { console.error('SSE listener error:', e); }
        });
      } catch (e) {
        console.error('SSE parse error:', e);
      }
    };

    es.onerror = () => {
      try { es.close(); } catch (_) { /* safe */ }
      conn.es = null;

      if (!conn.listeners || conn.listeners.size === 0) {
        this._disconnect(sessionId);
        return;
      }

      const delay = Math.min(1000 * Math.pow(2, conn.retryCount), 10000);
      conn.retryCount++;
      conn.reconnectTimer = setTimeout(() => this._connect(sessionId), delay);
    };

    es.onopen = () => {
      conn.retryCount = 0;
    };

    // Health check: if EventSource is stuck in CONNECTING for >10s, force reconnect
    conn.healthInterval = setInterval(() => {
      if (conn.es && conn.es.readyState === EventSource.CONNECTING) {
        conn.retryCount++;
        if (conn.retryCount > 1) {
          console.warn('SSE health: stuck CONNECTING, reconnecting...');
          try { conn.es.close(); } catch (_) { /* safe */ }
          conn.es = null;
          this._connect(sessionId);
        }
      }
    }, 10000);

    conn.es = es;
  }

  _disconnect(sessionId) {
    const conn = this.connections[sessionId];
    if (!conn) return;
    clearTimeout(conn.reconnectTimer);
    clearInterval(conn.healthInterval);
    if (conn.es) {
      try { conn.es.close(); } catch (_) { /* safe */ }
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
}
