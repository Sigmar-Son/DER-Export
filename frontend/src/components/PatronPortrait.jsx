import React, { useState, useRef, useCallback } from 'react';
import { Upload, Crown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { sseManager } from '../services/diceService';
import { toast } from '../hooks/use-toast';

const API = process.env.REACT_APP_BACKEND_URL;

const FRAME_W = 130;
const FRAME_H = 162;
const BORDER = 11;
const IMG_W = FRAME_W - BORDER * 2;
const IMG_H = FRAME_H - BORDER * 2;

const PatronPortrait = ({ sessionData }) => {
  const isDM = sessionData?.role === 'dm';
  const sessionId = sessionData?.sessionId;
  const [portraitUrl, setPortraitUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fellowship, setFellowship] = useState('');
  const [activePatron, setActivePatron] = useState(null);
  const [patrons, setPatrons] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingFellowship, setEditingFellowship] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [fellowshipTip, setFellowshipTip] = useState(false);
  const fileRef = useRef(null);
  const hoverTimer = useRef(null);

  const load = useCallback(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/patron`)
      .then(r => { if (r.ok) return r.json(); throw new Error(); })
      .then(data => {
        setPortraitUrl(data.portraitUrl ? `${API}${data.portraitUrl}` : null);
        setFellowship(data.fellowship || '');
        setActivePatron(data.activePatron || null);
      })
      .catch(() => {});
  }, [sessionId]);

  React.useEffect(() => { load(); }, [load]);

  React.useEffect(() => {
    if (!sessionId) return;
    return sseManager.subscribe(sessionId, (evt) => {
      if (evt.type === 'patron_updated' || evt.type === '_reconnected') load();
    });
  }, [sessionId, load]);

  const openMenu = (open) => {
    setMenuOpen(open);
    if (!open) return;
    fetch(`${API}/api/sessions/${sessionId}/library/wiki?kind=patron`)
      .then(r => r.json()).then(d => setPatrons((d.entries || []).sort((a, b) => a.name.localeCompare(b.name, 'de'))))
      .catch(() => setPatrons([]));
  };

  const selectPatron = async (id) => {
    const res = await fetch(`${API}/api/sessions/${sessionId}/patron/fields`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activePatronId: id || null }),
    }).catch(() => null);
    if (res?.ok) load();
    else toast({ title: 'Fehler', description: 'Gönner konnte nicht gesetzt werden', variant: 'destructive' });
  };

  const saveField = useCallback((field, value) => {
    fetch(`${API}/api/sessions/${sessionId}/patron/fields`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: value }),
    }).catch(() => {});
  }, [sessionId]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !sessionId) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API}/api/sessions/${sessionId}/patron`, {
        method: 'POST', body: formData,
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      const data = await res.json();
      setPortraitUrl(`${API}${data.portraitUrl}`);
      setMenuOpen(false);
      toast({ title: 'Porträt hochgeladen', description: 'Das Bild liegt jetzt auch unter Bibliothek › Dateien.' });
    } catch (err) {
      toast({ title: 'Upload fehlgeschlagen', description: err.message || 'Unbekannter Fehler', variant: 'destructive' });
    }
    setLoading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  // CK3-style hover: 2s delay before showing tooltip
  const onPortraitEnter = () => {
    hoverTimer.current = setTimeout(() => setShowTooltip(true), 2000);
  };
  const onPortraitLeave = () => {
    clearTimeout(hoverTimer.current);
    setShowTooltip(false);
  };

  const commitFellowship = () => {
    setEditingFellowship(false);
    saveField('fellowship', fellowship);
  };

  return (
    <div className="relative" data-testid="patron-portrait"
      onMouseEnter={onPortraitEnter}
      onMouseLeave={onPortraitLeave}
    >
      {/* === WOODEN FRAME === */}
      <div className="relative" style={{ width: FRAME_W, height: FRAME_H }}>

        {/* Wood base */}
        <div className="absolute inset-0 rounded"
          style={{
            background: 'linear-gradient(170deg, #5c3d1e 0%, #4a3015 25%, #3d2610 50%, #4a3015 75%, #5c3d1e 100%)',
            boxShadow: '0 4px 20px rgba(0,0,0,0.6), inset 0 1px 1px rgba(255,220,160,0.1)',
          }} />

        {/* Wood grain */}
        <div className="absolute inset-0 rounded opacity-20"
          style={{
            background: `repeating-linear-gradient(95deg, transparent, transparent 4px, rgba(80,50,20,0.3) 4px, rgba(80,50,20,0.3) 5px, transparent 5px, transparent 11px, rgba(60,35,10,0.2) 11px, rgba(60,35,10,0.2) 12px)`,
          }} />

        {/* Outer carved ridge */}
        <div className="absolute inset-[2px] rounded"
          style={{
            border: '2px solid transparent',
            borderImage: 'linear-gradient(180deg, #8b6e3c, #5c3d1e 30%, #8b6e3c 50%, #5c3d1e 70%, #8b6e3c) 1',
            boxShadow: 'inset 0 0 3px rgba(0,0,0,0.4)',
          }} />

        {/* Inner channel */}
        <div className="absolute rounded-sm"
          style={{
            top: BORDER - 2, left: BORDER - 2, right: BORDER - 2, bottom: BORDER - 2,
            border: '2px solid #2a1a0a',
            boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.5), 0 1px 1px rgba(139,110,60,0.2)',
          }} />

        {/* Carved vines — top */}
        <svg className="absolute" style={{ top: 1, left: '50%', transform: 'translateX(-50%)' }} width="50" height="10" viewBox="0 0 50 10">
          <path d="M10,8 Q15,2 25,5 Q35,2 40,8" fill="none" stroke="#8b6e3c" strokeWidth="1.2" opacity="0.6"/>
          <path d="M15,7 Q20,3 25,6 Q30,3 35,7" fill="none" stroke="#a8884a" strokeWidth="0.8" opacity="0.4"/>
          <circle cx="25" cy="4" r="1.5" fill="#8b6e3c" opacity="0.5"/>
        </svg>
        {/* Carved vines — bottom */}
        <svg className="absolute" style={{ bottom: 1, left: '50%', transform: 'translateX(-50%) scaleY(-1)' }} width="50" height="10" viewBox="0 0 50 10">
          <path d="M10,8 Q15,2 25,5 Q35,2 40,8" fill="none" stroke="#8b6e3c" strokeWidth="1.2" opacity="0.6"/>
          <path d="M15,7 Q20,3 25,6 Q30,3 35,7" fill="none" stroke="#a8884a" strokeWidth="0.8" opacity="0.4"/>
          <circle cx="25" cy="4" r="1.5" fill="#8b6e3c" opacity="0.5"/>
        </svg>
        {/* Carved leaves — left */}
        <svg className="absolute" style={{ left: 0, top: '50%', transform: 'translateY(-50%)' }} width="10" height="50" viewBox="0 0 10 50">
          <path d="M8,10 Q2,15 5,25 Q2,35 8,40" fill="none" stroke="#8b6e3c" strokeWidth="1.2" opacity="0.5"/>
          <ellipse cx="4" cy="18" rx="2" ry="4" fill="#6b5a2e" opacity="0.3" transform="rotate(-15 4 18)"/>
          <ellipse cx="4" cy="32" rx="2" ry="4" fill="#6b5a2e" opacity="0.3" transform="rotate(15 4 32)"/>
        </svg>
        {/* Carved leaves — right */}
        <svg className="absolute" style={{ right: 0, top: '50%', transform: 'translateY(-50%) scaleX(-1)' }} width="10" height="50" viewBox="0 0 10 50">
          <path d="M8,10 Q2,15 5,25 Q2,35 8,40" fill="none" stroke="#8b6e3c" strokeWidth="1.2" opacity="0.5"/>
          <ellipse cx="4" cy="18" rx="2" ry="4" fill="#6b5a2e" opacity="0.3" transform="rotate(-15 4 18)"/>
          <ellipse cx="4" cy="32" rx="2" ry="4" fill="#6b5a2e" opacity="0.3" transform="rotate(15 4 32)"/>
        </svg>

        {/* Corner carvings */}
        {[{ top: 2, left: 2 }, { top: 2, right: 2 }, { bottom: 2, left: 2 }, { bottom: 2, right: 2 }].map((pos, i) => (
          <div key={`carve-${i}`} className="absolute" style={{
            ...pos, width: 8, height: 8,
            background: 'radial-gradient(circle at 40% 40%, #a8884a, #6b5a2e 70%)',
            borderRadius: '50%',
            boxShadow: 'inset 0 -1px 1px rgba(0,0,0,0.4), 0 0 2px rgba(0,0,0,0.3)',
            zIndex: 5,
          }} />
        ))}

        {/* === INNER IMAGE AREA === */}
        <div className="absolute overflow-hidden" style={{
          top: BORDER, left: BORDER, width: IMG_W, height: IMG_H,
          borderRadius: '2px',
          background: portraitUrl ? 'transparent' : 'linear-gradient(180deg, #e8d5b0 0%, #dcc8a0 40%, #d0ba88 100%)',
          boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.4)',
        }}>
          {portraitUrl ? (
            <img src={portraitUrl} alt="Gönner" className="w-full h-full object-cover" draggable={false} data-testid="patron-portrait-img" />
          ) : (
            <div className="w-full h-full relative">
              <div className="absolute inset-0 opacity-[0.07]" style={{ background: 'repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(90,58,16,0.2) 3px, rgba(90,58,16,0.2) 4px)' }} />
            </div>
          )}

          {/* DM menu: choose patron + upload */}
          {isDM && (
            <Popover open={menuOpen} onOpenChange={openMenu}>
              <PopoverTrigger asChild>
                <button
                  className="absolute inset-0 flex flex-col items-center justify-center gap-1 opacity-0 hover:opacity-100 transition-opacity duration-200"
                  style={{ background: 'rgba(30,18,8,0.75)' }} data-testid="patron-menu-btn">
                  <Crown className="w-5 h-5 text-amber-300" />
                  <span className="text-amber-300/90 text-[9px] font-semibold">Gönner wählen</span>
                </button>
              </PopoverTrigger>
              <PopoverContent side="right" align="start" className="w-64 bg-stone-950 border-amber-600 text-amber-100 p-3 space-y-3" data-testid="patron-menu">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-amber-400 mb-1">Gönner</label>
                  <select value={activePatron?.id || ''} onChange={(e) => selectPatron(e.target.value)} data-testid="patron-select"
                    className="w-full bg-red-950/70 border border-amber-700/60 rounded px-2 py-1.5 text-sm text-amber-50 focus:outline-none focus:ring-1 focus:ring-amber-400">
                    <option value="">— Kein Gönner —</option>
                    {patrons.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  {patrons.length === 0 && <p className="text-[11px] text-amber-200/50 mt-1">Lege Gönner unter Bibliothek › Charaktere › Gönner an.</p>}
                </div>
                <div className="border-t border-amber-800/60 pt-3">
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleUpload} className="hidden" data-testid="patron-upload-input" />
                  <button onClick={() => fileRef.current?.click()} disabled={loading} data-testid="patron-upload-btn"
                    className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-red-950 text-sm font-semibold transition-colors">
                    <Upload className="w-4 h-4" /> {loading ? 'Lädt hoch...' : 'Bild hochladen'}
                  </button>
                  <p className="text-[10px] text-amber-300/60 mt-1 text-center">Format 4 : 5 · {IMG_W} × {IMG_H} px</p>
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>

        {/* === FELLOWSHIP BADGE — bottom center of frame === */}
        <div className={`absolute ${fellowshipTip ? 'z-[60]' : 'z-20'} flex items-center justify-center`}
          onMouseEnter={() => setFellowshipTip(true)} onMouseLeave={() => setFellowshipTip(false)}
          data-testid="patron-fellowship-badge"
          style={{
            bottom: -10, left: '50%', transform: 'translateX(-50%)',
            width: 28, height: 28,
            background: 'radial-gradient(circle at 35% 35%, #d4a844, #8b6914 60%, #5a3a10)',
            borderRadius: '50%',
            border: '2px solid #5c3d1e',
            boxShadow: '0 2px 6px rgba(0,0,0,0.5), inset 0 1px 2px rgba(255,220,160,0.2)',
          }}>
          {isDM && editingFellowship ? (
            <input
              value={fellowship}
              onChange={(e) => setFellowship(e.target.value.replace(/[^0-9]/g, ''))}
              onBlur={commitFellowship}
              onKeyDown={(e) => { if (e.key === 'Enter') commitFellowship(); }}
              className="w-5 text-center bg-transparent outline-none text-xs font-bold"
              style={{ color: '#2a1509', fontFamily: 'serif' }}
              autoFocus
              data-testid="patron-fellowship-input"
            />
          ) : (
            <button
              onClick={() => { if (isDM) setEditingFellowship(true); }}
              className={`text-xs font-bold ${isDM ? 'cursor-pointer' : 'cursor-default'}`}
              style={{ color: '#2a1509', fontFamily: 'serif', background: 'none', border: 'none', padding: 0 }}
              data-testid="patron-fellowship-display"
            >
              {fellowship || '—'}
            </button>
          )}
          {fellowshipTip && !editingFellowship && (
            <div className="absolute pointer-events-none" style={{ top: -4, left: 34, width: 240, animation: 'patronTooltipIn 0.2s ease-out' }}
              data-testid="patron-fellowship-tooltip">
              <div className="rounded-lg overflow-hidden" style={{ background: 'linear-gradient(145deg, #2a1a0a 0%, #1a0f05 100%)', border: '2px solid #8b6914', boxShadow: '0 4px 20px rgba(0,0,0,0.7)' }}>
                <div className="px-3 py-1.5" style={{ background: 'linear-gradient(90deg, #5a3a10, #8b6914, #5a3a10)' }}>
                  <div className="text-[9px] uppercase tracking-wider font-bold" style={{ color: '#e8d5b0' }}>Gemeinschaftswert</div>
                </div>
                <div className="px-3 py-2 text-xs text-amber-200/90 text-left leading-snug">
                  Gemeinschaftspunkte können in Hoffnungspunkte umgewandelt werden. Zudem werden sie benötigt, um die Fähigkeiten eines Gönners zu nutzen.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 text-center text-amber-200 text-xs font-bold tracking-wide leading-tight break-words hyphens-auto" lang="de"
        style={{ width: FRAME_W, fontFamily: 'Cinzel, serif' }} data-testid="patron-name">
        {activePatron?.name}
      </div>

      {/* === CK3-STYLE TOOLTIP — appears after 2s hover === */}
      {showTooltip && !fellowshipTip && activePatron?.ability && (
        <div className="absolute z-50 pointer-events-none"
          style={{
            top: 10,
            left: FRAME_W + 8,
            minWidth: 180,
            maxWidth: 260,
            animation: 'patronTooltipIn 0.2s ease-out',
          }}>
          <div className="rounded-lg overflow-hidden"
            style={{
              background: 'linear-gradient(145deg, #2a1a0a 0%, #1a0f05 100%)',
              border: '2px solid #8b6914',
              boxShadow: '0 4px 20px rgba(0,0,0,0.7)',
            }}>
            {/* Header bar */}
            <div className="px-3 py-1.5"
              style={{ background: 'linear-gradient(90deg, #5a3a10, #8b6914, #5a3a10)', borderBottom: '1px solid #8b691440' }}>
              <div className="text-[9px] uppercase tracking-wider font-bold" style={{ color: '#e8d5b0' }}>{activePatron.name} · Fähigkeit</div>
            </div>
            {/* Body */}
            <div className="px-3 py-2">
              <div className="text-xs text-amber-200/90 whitespace-pre-wrap" data-testid="patron-ability-display">
                {activePatron.ability}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tooltip animation */}
      <style>{`
        @keyframes patronTooltipIn {
          from { opacity: 0; transform: translateX(-4px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
};

export default PatronPortrait;
