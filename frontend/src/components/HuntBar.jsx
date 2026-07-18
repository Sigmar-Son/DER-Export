import React, { useState, useEffect, useCallback, useRef } from 'react';
import { HelpCircle, X, Plus, Trash2 } from 'lucide-react';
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

/* ──────────────────────────────────────
   Draggable Hunt Explanation Popup
   ────────────────────────────────────── */
const HuntPopup = ({ isDM, modifiers, onSave, onClose }) => {
  const [activeTab, setActiveTab] = useState('jagd');
  const [rows, setRows] = useState({ jagd: [], schwelle: [] });
  const dragRef = useRef(null);
  const [pos, setPos] = useState({ x: 200, y: 120 });
  const dragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  useEffect(() => {
    setRows({
      jagd: (modifiers?.jagd || []).map(r => ({ ...r })),
      schwelle: (modifiers?.schwelle || []).map(r => ({ ...r })),
    });
  }, [modifiers]);

  // Drag handlers
  const onMouseDown = (e) => {
    if (e.target.closest('input, button, textarea')) return;
    dragging.current = true;
    dragOffset.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    e.preventDefault();
  };
  useEffect(() => {
    const onMove = (e) => {
      if (!dragging.current) return;
      setPos({ x: e.clientX - dragOffset.current.x, y: e.clientY - dragOffset.current.y });
    };
    const onUp = () => { dragging.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, []);

  const currentRows = rows[activeTab] || [];

  const updateRow = (idx, field, value) => {
    setRows(prev => {
      const copy = { ...prev, [activeTab]: prev[activeTab].map((r, i) => i === idx ? { ...r, [field]: value } : r) };
      return copy;
    });
  };

  const addRow = () => {
    setRows(prev => ({
      ...prev,
      [activeTab]: [...prev[activeTab], { mod: 0, desc: '' }],
    }));
  };

  const removeRow = (idx) => {
    setRows(prev => ({
      ...prev,
      [activeTab]: prev[activeTab].filter((_, i) => i !== idx),
    }));
  };

  const handleSave = () => {
    onSave(rows);
  };

  const sum = currentRows.reduce((s, r) => s + (parseInt(r.mod, 10) || 0), 0);

  return (
    <div
      ref={dragRef}
      className="fixed z-50 rounded-xl shadow-2xl"
      style={{
        left: pos.x, top: pos.y,
        width: '420px',
        background: 'linear-gradient(145deg, #3d2a14 0%, #2a1a0a 100%)',
        border: '2px solid #8b6914',
        boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
        cursor: dragging.current ? 'grabbing' : 'default',
      }}
      data-testid="hunt-popup"
    >
      {/* Header — draggable */}
      <div
        className="flex items-center justify-between px-4 py-2 rounded-t-xl select-none"
        style={{ background: 'linear-gradient(90deg, #5a3a10, #8b6914, #5a3a10)', cursor: 'grab' }}
        onMouseDown={onMouseDown}
      >
        {/* Tabs */}
        <div className="flex gap-1">
          <button
            onClick={() => setActiveTab('jagd')}
            className={`px-3 py-1 text-xs font-bold rounded transition-colors ${
              activeTab === 'jagd'
                ? 'bg-amber-900/80 text-amber-100'
                : 'text-amber-300/70 hover:text-amber-200'
            }`}
            data-testid="hunt-popup-tab-jagd"
          >
            Jagdwert
          </button>
          <button
            onClick={() => setActiveTab('schwelle')}
            className={`px-3 py-1 text-xs font-bold rounded transition-colors ${
              activeTab === 'schwelle'
                ? 'bg-amber-900/80 text-amber-100'
                : 'text-amber-300/70 hover:text-amber-200'
            }`}
            data-testid="hunt-popup-tab-schwelle"
          >
            Schwellenwert
          </button>
        </div>
        <button onClick={onClose} className="text-amber-400 hover:text-amber-200 transition-colors p-1" data-testid="hunt-popup-close">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Table */}
      <div className="px-4 py-3 max-h-[320px] overflow-y-auto">
        {/* Table header */}
        <div className="flex gap-2 mb-2 text-[10px] uppercase tracking-wider text-amber-500/70 font-semibold">
          <div className="w-16 text-center">Mod.</div>
          <div className="flex-1">Erklärung</div>
          {isDM && <div className="w-7" />}
        </div>

        {/* Rows */}
        {currentRows.map((row, idx) => (
          <div key={idx} className="flex gap-2 items-start mb-1.5">
            {isDM ? (
              <input
                type="text"
                value={row.mod}
                onChange={(e) => updateRow(idx, 'mod', e.target.value.replace(/[^0-9+\-]/g, ''))}
                onBlur={handleSave}
                className="w-16 text-center bg-amber-950/60 border border-amber-700/50 rounded px-1 py-1 text-sm text-amber-100 focus:outline-none focus:ring-1 focus:ring-amber-500/50"
                data-testid={`hunt-mod-input-${idx}`}
              />
            ) : (
              <div className="w-16 text-center text-sm text-amber-200 font-semibold py-1">{row.mod}</div>
            )}
            {isDM ? (
              <input
                type="text"
                value={row.desc}
                onChange={(e) => updateRow(idx, 'desc', e.target.value)}
                onBlur={handleSave}
                placeholder="Beschreibung..."
                className="flex-1 bg-amber-950/60 border border-amber-700/50 rounded px-2 py-1 text-sm text-amber-100 placeholder-amber-600/50 focus:outline-none focus:ring-1 focus:ring-amber-500/50"
                data-testid={`hunt-desc-input-${idx}`}
              />
            ) : (
              <div className="flex-1 text-sm text-amber-200/90 py-1">{row.desc || '—'}</div>
            )}
            {isDM && (
              <button onClick={() => { removeRow(idx); setTimeout(handleSave, 50); }}
                className="w-7 h-7 flex items-center justify-center text-amber-600 hover:text-red-400 transition-colors flex-shrink-0"
                data-testid={`hunt-row-delete-${idx}`}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}

        {currentRows.length === 0 && (
          <div className="text-center text-amber-600/50 text-xs italic py-4">Keine Einträge</div>
        )}
      </div>

      {/* Footer — Sum + Add */}
      <div className="px-4 py-2 flex items-center justify-between rounded-b-xl"
        style={{ borderTop: '1px solid rgba(139,105,20,0.3)', background: 'rgba(0,0,0,0.15)' }}>
        <div className="text-sm font-bold text-amber-300" style={{ fontFamily: 'serif' }}>
          Summe: <span className="text-amber-100">{sum}</span>
        </div>
        {isDM && (
          <button onClick={addRow}
            className="flex items-center gap-1 text-xs text-amber-400 hover:text-amber-200 transition-colors px-2 py-1 rounded hover:bg-amber-900/30"
            data-testid="hunt-add-row">
            <Plus className="w-3.5 h-3.5" /> Zeile
          </button>
        )}
      </div>
    </div>
  );
};

const HuntBar = ({ sessionData }) => {
  const isDM = sessionData?.role === 'dm';
  const sessionId = sessionData?.sessionId;
  const [jagdwert, setJagdwert] = useState(0);
  const [schwellenwert, setSchwellenwert] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [huntModifiers, setHuntModifiers] = useState({ jagd: [], schwelle: [] });

  // Load initial values
  useEffect(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/hunt`)
      .then(r => r.json())
      .then(data => {
        setJagdwert(data.jagdwert ?? 0);
        setSchwellenwert(data.schwellenwert ?? 0);
        setHuntModifiers(data.huntModifiers ?? { jagd: [], schwelle: [] });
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
        if (evt.data.huntModifiers) setHuntModifiers(evt.data.huntModifiers);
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

  const saveModifiers = useCallback((mods) => {
    setHuntModifiers(mods);
    fetch(`${API}/api/sessions/${sessionId}/hunt`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ huntModifiers: mods }),
    }).catch(() => {});
  }, [sessionId]);

  if (!loaded) return null;

  const huntActive = jagdwert >= schwellenwert && schwellenwert > 0;

  return (
    <div className="mx-1 my-1 rounded-lg px-2 py-1 relative"
      style={{
        background: 'linear-gradient(180deg, rgba(90,58,16,0.25) 0%, rgba(42,21,9,0.35) 100%)',
        border: '1px solid rgba(139,105,20,0.4)',
        boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.2)',
      }}
      data-testid="hunt-bar">

      <div className="flex items-center justify-between">
        {/* Jagd-Token (links) */}
        <div className="relative flex-shrink-0" style={{ width: '144px', height: '144px' }}>
          <img src="/tokens/jagd-token.png" alt="Jagd-Token" className="w-full h-full object-contain" draggable={false} data-testid="jagd-token-img" />
          <div className="absolute flex items-center justify-center" style={{ top: '78.3%', left: '50%', transform: 'translate(-50%, -50%)', width: '26px', height: '26px' }}>
            <TokenValue value={jagdwert} onChange={isDM ? (v) => updateValue('jagdwert', v) : null} readOnly={!isDM} testId="jagdwert-display" lightText={false} />
          </div>
        </div>

        {/* Center */}
        <div className="flex-1 flex items-center justify-center" data-testid="hunt-bar-center">
          {huntActive ? (
            <div className="text-red-600 font-bold text-xs text-center animate-pulse" style={{ fontFamily: 'serif', textShadow: '0 0 8px rgba(220,38,38,0.5)' }}>
              Die Jagd ist eröffnet!
            </div>
          ) : null}
        </div>

        {/* Schwellen-Token (rechts) */}
        <div className="relative flex-shrink-0" style={{ width: '144px', height: '144px' }}>
          <img src="/tokens/schwellen-token.png" alt="Schwellen-Token" className="w-full h-full object-contain" draggable={false} data-testid="schwellen-token-img" />
          <div className="absolute flex items-center justify-center" style={{ top: '80.5%', left: '50%', transform: 'translate(-50%, -50%)', width: '22px', height: '22px' }}>
            <TokenValue value={schwellenwert} onChange={isDM ? (v) => updateValue('schwellenwert', v) : null} readOnly={!isDM} testId="schwellenwert-display" lightText={true} />
          </div>
        </div>
      </div>

      {/* Help button — bottom right */}
      <button
        onClick={() => setShowPopup(true)}
        className="absolute bottom-1.5 right-2.5 w-6 h-6 flex items-center justify-center rounded-full transition-all hover:scale-110"
        style={{
          background: 'radial-gradient(circle at 35% 35%, #8b6914, #5a3a10 80%)',
          border: '1px solid #c4944a40',
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
        }}
        title="Erklärung der Zahlenwerte"
        data-testid="hunt-help-btn"
      >
        <HelpCircle className="w-3.5 h-3.5 text-amber-200" />
      </button>

      {/* Popup */}
      {showPopup && (
        <HuntPopup
          isDM={isDM}
          modifiers={huntModifiers}
          onSave={saveModifiers}
          onClose={() => setShowPopup(false)}
        />
      )}
    </div>
  );
};

export default HuntBar;
