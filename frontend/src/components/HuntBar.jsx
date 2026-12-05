import React, { useState, useEffect, useCallback, useRef } from 'react';
import { HelpCircle, X } from 'lucide-react';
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
  const [newMod, setNewMod] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [pos, setPos] = useState({ x: 200, y: 120 });
  const dragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  useEffect(() => {
    setRows({
      jagd: (modifiers?.jagd || []).map(r => ({ ...r })),
      schwelle: (modifiers?.schwelle || []).map(r => ({ ...r })),
    });
  }, [modifiers]);

  const onMouseDown = (e) => {
    if (e.target.closest('input, button, textarea')) return;
    dragging.current = true;
    dragOffset.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    e.preventDefault();
  };
  useEffect(() => {
    const onMove = (e) => { if (dragging.current) setPos({ x: e.clientX - dragOffset.current.x, y: e.clientY - dragOffset.current.y }); };
    const onUp = () => { dragging.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, []);

  // Reset input fields when switching tabs
  useEffect(() => { setNewMod(''); setNewDesc(''); }, [activeTab]);

  const currentRows = rows[activeTab] || [];

  const addEntry = () => {
    if (!newMod && !newDesc) return;
    const entry = { mod: newMod || '0', desc: newDesc || '' };
    const updated = { ...rows, [activeTab]: [entry, ...rows[activeTab]] };
    setRows(updated);
    onSave(updated);
    setNewMod('');
    setNewDesc('');
  };

  const removeRow = (idx) => {
    const updated = { ...rows, [activeTab]: rows[activeTab].filter((_, i) => i !== idx) };
    setRows(updated);
    onSave(updated);
  };

  const sum = currentRows.reduce((s, r) => s + (parseInt(r.mod, 10) || 0), 0);
  const isJagd = activeTab === 'jagd';

  // Color themes
  const theme = isJagd ? {
    bg: 'linear-gradient(145deg, #3d2a14 0%, #2a1a0a 100%)',
    border: '#8b6914',
    header: 'linear-gradient(90deg, #5a3a10, #8b6914, #5a3a10)',
    toggleBg: 'bg-amber-800/60',
    toggleText: 'text-amber-100',
    label: 'Jagdwert',
    labelAlt: 'Schwellenwert',
    accent: '#c4944a',
    inputBorder: 'border-amber-700/50',
    inputBg: 'bg-amber-950/60',
    textMuted: 'text-amber-500/70',
    textBody: 'text-amber-200/90',
    textSum: 'text-amber-300',
    sumVal: 'text-amber-100',
    footerBorder: 'rgba(139,105,20,0.3)',
  } : {
    bg: 'linear-gradient(145deg, #2a0a0a 0%, #1a0505 100%)',
    border: '#8b1a1a',
    header: 'linear-gradient(90deg, #4a0e0e, #8b1a1a, #4a0e0e)',
    toggleBg: 'bg-red-900/60',
    toggleText: 'text-red-100',
    label: 'Schwellenwert',
    labelAlt: 'Jagdwert',
    accent: '#d44a4a',
    inputBorder: 'border-red-800/50',
    inputBg: 'bg-red-950/60',
    textMuted: 'text-red-500/70',
    textBody: 'text-red-200/90',
    textSum: 'text-red-300',
    sumVal: 'text-red-100',
    footerBorder: 'rgba(139,20,20,0.3)',
  };

  return (
    <div
      className="fixed z-50 rounded-xl shadow-2xl transition-colors duration-300"
      style={{
        left: pos.x, top: pos.y, width: '420px',
        background: theme.bg,
        border: `2px solid ${theme.border}`,
        boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
      }}
      data-testid="hunt-popup"
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-2 rounded-t-xl select-none transition-colors duration-300"
        style={{ background: theme.header, cursor: 'grab' }}
        onMouseDown={onMouseDown}
      >
        <button
          onClick={() => setActiveTab(isJagd ? 'schwelle' : 'jagd')}
          className={`px-3 py-1 text-sm font-bold rounded transition-colors ${theme.toggleBg} ${theme.toggleText}`}
          data-testid="hunt-popup-toggle"
        >
          {theme.label}
        </button>
        <button onClick={onClose} className="text-amber-400 hover:text-amber-200 transition-colors p-1" data-testid="hunt-popup-close">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* DM Input row at top */}
      {isDM && (
        <div className="px-4 pt-3 pb-1">
          <div className="flex gap-2 items-center">
            <input
              type="text"
              value={newMod}
              onChange={(e) => setNewMod(e.target.value.replace(/[^0-9+\-]/g, ''))}
              onKeyDown={(e) => { if (e.key === 'Enter') addEntry(); }}
              placeholder="±"
              className={`w-14 text-center ${theme.inputBg} border ${theme.inputBorder} rounded px-1 py-1.5 text-sm ${theme.toggleText} placeholder-gray-500 focus:outline-none focus:ring-1`}
              style={{ focusRingColor: theme.accent }}
              data-testid="hunt-new-mod"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addEntry(); }}
              placeholder="Beschreibung eingeben..."
              className={`flex-1 ${theme.inputBg} border ${theme.inputBorder} rounded px-2 py-1.5 text-sm ${theme.toggleText} placeholder-gray-500 focus:outline-none focus:ring-1`}
              data-testid="hunt-new-desc"
            />
            <button
              onClick={addEntry}
              className="px-2.5 py-1.5 rounded text-xs font-bold transition-colors"
              style={{ background: theme.accent, color: '#1a0a05' }}
              data-testid="hunt-add-entry"
            >
              +
            </button>
          </div>
        </div>
      )}

      {/* Table header */}
      <div className={`flex gap-2 px-4 pt-2 pb-1 text-[10px] uppercase tracking-wider ${theme.textMuted} font-semibold`}>
        <div className="w-14 text-center">Mod.</div>
        <div className="flex-1">Erklärung</div>
      </div>

      {/* Entries — newest first */}
      <div className="px-4 pb-2 max-h-[260px] overflow-y-auto">
        {currentRows.map((row, idx) => (
          <div key={idx} className="flex gap-2 items-center py-1 group" style={{ borderBottom: `1px solid ${theme.footerBorder}` }}>
            <div className={`w-14 text-center text-sm font-semibold ${theme.toggleText}`}>{row.mod}</div>
            <div className={`flex-1 text-sm ${theme.textBody}`}>{row.desc || '—'}</div>
            {isDM && (
              <button
                onClick={() => removeRow(idx)}
                className="opacity-0 group-hover:opacity-100 p-0.5 transition-opacity"
                style={{ color: theme.accent }}
                data-testid={`hunt-row-delete-${idx}`}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
        {currentRows.length === 0 && (
          <div className={`text-center ${theme.textMuted} text-xs italic py-4`}>Keine Einträge</div>
        )}
      </div>

      {/* Footer — Sum */}
      <div className="px-4 py-2 rounded-b-xl transition-colors duration-300"
        style={{ borderTop: `1px solid ${theme.footerBorder}`, background: 'rgba(0,0,0,0.15)' }}>
        <div className={`text-sm font-bold ${theme.textSum}`} style={{ fontFamily: 'serif' }}>
          Summe: <span className={theme.sumVal}>{sum}</span>
        </div>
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
      if (evt.type === '_reconnected') {
        fetch(`${API}/api/sessions/${sessionId}/hunt`)
          .then(r => r.json())
          .then(data => {
            setJagdwert(data.jagdwert ?? 0);
            setSchwellenwert(data.schwellenwert ?? 0);
            setHuntModifiers(data.huntModifiers ?? { jagd: [], schwelle: [] });
          }).catch(() => {});
        return;
      }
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
  const bannerSrc = huntActive ? '/tokens/banner-jagd.png' : '/tokens/banner-reise.png';

  return (
    <div className="mx-1 my-1 rounded-lg relative overflow-hidden"
      style={{
        border: '1px solid rgba(139,105,20,0.5)',
        boxShadow: 'inset 0 1px 4px rgba(0,0,0,0.3), 0 2px 8px rgba(0,0,0,0.2)',
        height: '148px',
      }}
      data-testid="hunt-bar">

      {/* Background banner — behind everything */}
      <img
        key={bannerSrc}
        src={bannerSrc}
        alt=""
        className="absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
        style={{ opacity: 0.85, objectPosition: huntActive ? 'center 35%' : 'center center' }}
        draggable={false}
      />
      {/* Dark overlay for readability */}
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.25) 100%)' }} />

      {/* Gradient fade to tokens (left + right) */}
      <div className="absolute left-0 top-0 bottom-0 z-10" style={{ width: '80px', background: 'linear-gradient(to right, rgba(30,18,8,0.9) 0%, rgba(30,18,8,0.5) 50%, transparent 100%)' }} />
      <div className="absolute right-0 top-0 bottom-0 z-10" style={{ width: '80px', background: 'linear-gradient(to left, rgba(30,18,8,0.9) 0%, rgba(30,18,8,0.5) 50%, transparent 100%)' }} />

      {/* Foreground: Tokens + Help button */}
      <div className="relative z-20 flex items-center justify-between h-full px-0">
        {/* Jagd-Token (links) */}
        <div className="relative flex-shrink-0" style={{ width: '144px', height: '144px' }}>
          <img src="/tokens/jagd-token.png" alt="Jagd-Token" className="w-full h-full object-contain" draggable={false} data-testid="jagd-token-img" />
          <div className="absolute flex items-center justify-center" style={{ top: '78.3%', left: '50%', transform: 'translate(-50%, -50%)', width: '26px', height: '26px' }}>
            <TokenValue value={jagdwert} onChange={isDM ? (v) => updateValue('jagdwert', v) : null} readOnly={!isDM} testId="jagdwert-display" lightText={false} />
          </div>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Schwellen-Token (rechts) */}
        <div className="relative flex-shrink-0" style={{ width: '144px', height: '144px' }}>
          <img src="/tokens/schwellen-token.png" alt="Schwellen-Token" className="w-full h-full object-contain" draggable={false} data-testid="schwellen-token-img" />
          <div className="absolute flex items-center justify-center" style={{ top: '80.5%', left: '50%', transform: 'translate(-50%, -50%)', width: '22px', height: '22px' }}>
            <TokenValue value={schwellenwert} onChange={isDM ? (v) => updateValue('schwellenwert', v) : null} readOnly={!isDM} testId="schwellenwert-display" lightText={true} />
          </div>
        </div>
      </div>

      {/* Help button — bottom right, foreground */}
      <button
        onClick={() => setShowPopup(true)}
        className="absolute bottom-1.5 right-2 z-30 transition-all hover:scale-110 hover:opacity-80"
        title="Erklärung der Zahlenwerte"
        data-testid="hunt-help-btn"
      >
        <HelpCircle className="w-5 h-5" style={{ color: huntActive ? '#d44a4a' : '#c4944a', filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.7))' }} />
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
