import React, { useState, useEffect, useCallback, useRef } from 'react';
import { sseManager } from '../services/diceService';

const API = process.env.REACT_APP_BACKEND_URL;

const TokenValue = ({ value, onChange, readOnly, testId, lightText }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const inputRef = useRef(null);

  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const commit = () => {
    setEditing(false);
    const num = parseInt(draft, 10);
    if (!isNaN(num) && num !== value) onChange(num);
  };

  const textColor = lightText ? '#e8d5b0' : '#3a2510';
  const shadowColor = lightText ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.3)';

  if (readOnly || !onChange) {
    return (
      <span className="text-xl font-bold" style={{
        color: textColor,
        fontFamily: 'serif',
        textShadow: `0 1px 2px ${shadowColor}`,
      }} data-testid={testId}>
        {value}
      </span>
    );
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/[^0-9-]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(); }}
        className="w-10 text-center text-xl font-bold bg-transparent outline-none border-none"
        style={{
          color: textColor,
          fontFamily: 'serif',
          caretColor: lightText ? '#e8d5b0' : '#8b4513',
        }}
        data-testid={`${testId}-input`}
      />
    );
  }

  return (
    <button
      onClick={() => setEditing(true)}
      className="text-xl font-bold cursor-pointer hover:opacity-80 transition-opacity"
      style={{
        color: textColor,
        fontFamily: 'serif',
        textShadow: `0 1px 2px ${shadowColor}`,
        background: 'none',
        border: 'none',
        padding: 0,
      }}
      data-testid={testId}
    >
      {value}
    </button>
  );
};

const HuntBar = ({ sessionData }) => {
  const isDM = sessionData?.role === 'dm';
  const sessionId = sessionData?.sessionId;
  const [jagdwert, setJagdwert] = useState(0);
  const [schwellenwert, setSchwellenwert] = useState(0);
  const [loaded, setLoaded] = useState(false);

  // Load initial values
  useEffect(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/hunt`)
      .then(r => r.json())
      .then(data => {
        setJagdwert(data.jagdwert ?? 0);
        setSchwellenwert(data.schwellenwert ?? 0);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [sessionId]);

  // SSE listener
  useEffect(() => {
    if (!sessionId) return;
    const unsub = sseManager.subscribe(sessionId, (evt) => {
      if (evt.type === 'hunt_updated' && evt.data) {
        if (evt.data.jagdwert !== undefined) setJagdwert(evt.data.jagdwert);
        if (evt.data.schwellenwert !== undefined) setSchwellenwert(evt.data.schwellenwert);
      }
    });
    return unsub;
  }, [sessionId]);

  const updateValue = useCallback((field, val) => {
    fetch(`${API}/api/sessions/${sessionId}/hunt`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: val }),
    }).catch(() => {});
    if (field === 'jagdwert') setJagdwert(val);
    else setSchwellenwert(val);
  }, [sessionId]);

  if (!loaded) return null;

  const huntActive = jagdwert >= schwellenwert && schwellenwert > 0;

  return (
    <div className="mx-1 my-1 rounded-lg px-2 py-1"
      style={{
        background: 'linear-gradient(180deg, rgba(90,58,16,0.25) 0%, rgba(42,21,9,0.35) 100%)',
        border: '1px solid rgba(139,105,20,0.4)',
        boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.2)',
      }}
      data-testid="hunt-bar">

      <div className="flex items-center justify-between">
        {/* Jagd-Token (links) — Pergament-Kreis bei 78.3% von oben, 50% horizontal */}
        <div className="relative flex-shrink-0" style={{ width: '144px', height: '144px' }}>
          <img
            src="/tokens/jagd-token.png"
            alt="Jagd-Token"
            className="w-full h-full object-contain"
            draggable={false}
            data-testid="jagd-token-img"
          />
          <div className="absolute flex items-center justify-center"
            style={{
              top: '78.3%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: '26px',
              height: '26px',
            }}>
            <TokenValue
              value={jagdwert}
              onChange={isDM ? (v) => updateValue('jagdwert', v) : null}
              readOnly={!isDM}
              testId="jagdwert-display"
              lightText={false}
            />
          </div>
        </div>

        {/* Center space — for future banner */}
        <div className="flex-1 flex items-center justify-center"
          data-testid="hunt-bar-center">
          {huntActive ? (
            <div className="text-red-600 font-bold text-xs text-center animate-pulse"
              style={{ fontFamily: 'serif', textShadow: '0 0 8px rgba(220,38,38,0.5)' }}>
              Die Jagd ist eröffnet!
            </div>
          ) : null}
        </div>

        {/* Schwellen-Token (rechts) — Pergament-Kreis bei 80.5% von oben, 50% horizontal */}
        <div className="relative flex-shrink-0" style={{ width: '144px', height: '144px' }}>
          <img
            src="/tokens/schwellen-token.png"
            alt="Schwellen-Token"
            className="w-full h-full object-contain"
            draggable={false}
            data-testid="schwellen-token-img"
          />
          <div className="absolute flex items-center justify-center"
            style={{
              top: '80.5%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: '22px',
              height: '22px',
            }}>
            <TokenValue
              value={schwellenwert}
              onChange={isDM ? (v) => updateValue('schwellenwert', v) : null}
              readOnly={!isDM}
              testId="schwellenwert-display"
              lightText={true}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default HuntBar;
