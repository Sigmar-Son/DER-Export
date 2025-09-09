import axios from 'axios';

// Centralized API client using environment variable only
// Do not hardcode any URLs or ports
// Frontend must use REACT_APP_BACKEND_URL per platform rules

function readBackendUrl() {
  // Try both Vite-style and CRA-style env
  const viteUrl = typeof import !== 'undefined' && typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.REACT_APP_BACKEND_URL
    : undefined;
  const craUrl = typeof process !== 'undefined' && process.env
    ? process.env.REACT_APP_BACKEND_URL
    : undefined;

  const url = viteUrl || craUrl;
  if (!url) {
    // Do not fallback to localhost; surface a clear error to respect rules
    const message = 'REACT_APP_BACKEND_URL is not defined. Please set it in frontend/.env.';
    // Throwing here helps fail fast in environments without proper config
    // eslint-disable-next-line no-console
    console.error(message);
    throw new Error(message);
  }
  return url.replace(/\/$/, ''); // trim trailing slash
}

const BASE = readBackendUrl();

// Axios instance with base configuration
export const http = axios.create({
  baseURL: `${BASE}/api`,
  // Additional defaults can be configured here if needed
});

// Helper to construct API URLs (for non-axios use like EventSource)
export const apiUrl = (path) => `${BASE}/api${path}`;
export const sseUrl = (path) => `${BASE}/api${path}`;

// Unified error extractor
export function extractErrorMessage(error, fallback = 'Anfrage fehlgeschlagen.') {
  if (error?.response?.data?.detail) return error.response.data.detail;
  if (typeof error?.message === 'string') return error.message;
  return fallback;
}