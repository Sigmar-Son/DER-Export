import React, { useState, useRef } from 'react';
import { Upload } from 'lucide-react';

const API = process.env.REACT_APP_BACKEND_URL;

// Frame dimensions: outer 130x162, inner image area 108x138 → ratio 4:5
const FRAME_W = 130;
const FRAME_H = 162;
const BORDER = 11;
const IMG_W = FRAME_W - BORDER * 2; // 108
const IMG_H = FRAME_H - BORDER * 2; // 140

const PatronPortrait = ({ sessionData }) => {
  const isDM = sessionData?.role === 'dm';
  const sessionId = sessionData?.sessionId;
  const [portraitUrl, setPortraitUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fellowship, setFellowship] = useState('');
  const [patronAbility, setPatronAbility] = useState('');
  const [editingFellowship, setEditingFellowship] = useState(false);
  const [editingAbility, setEditingAbility] = useState(false);
  const fileRef = useRef(null);
  const fellowshipRef = useRef(null);
  const abilityRef = useRef(null);

  React.useEffect(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/patron`)
      .then(r => { if (r.ok) return r.json(); throw new Error(); })
      .then(data => {
        if (data.portraitUrl) setPortraitUrl(data.portraitUrl);
        if (data.fellowship !== undefined) setFellowship(data.fellowship);
        if (data.patronAbility !== undefined) setPatronAbility(data.patronAbility);
      })
      .catch(() => {});
  }, [sessionId]);

  const saveField = (field, value) => {
    fetch(`${API}/api/sessions/${sessionId}/patron/fields`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: value }),
    }).catch(() => {});
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !sessionId) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API}/api/sessions/${sessionId}/patron`, {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        setPortraitUrl(data.portraitUrl);
      }
    } catch (_) { /* safe */ }
    setLoading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="relative" data-testid="patron-portrait">
      {/* === WOODEN FRAME with LotR carvings === */}
      <div className="relative" style={{ width: FRAME_W, height: FRAME_H }}>

        {/* Wood base — dark oak grain */}
        <div className="absolute inset-0 rounded"
          style={{
            background: `
              linear-gradient(170deg, #5c3d1e 0%, #4a3015 25%, #3d2610 50%, #4a3015 75%, #5c3d1e 100%)
            `,
            boxShadow: '0 4px 20px rgba(0,0,0,0.6), inset 0 1px 1px rgba(255,220,160,0.1)',
          }} />

        {/* Wood grain texture overlay */}
        <div className="absolute inset-0 rounded opacity-20"
          style={{
            background: `repeating-linear-gradient(
              95deg,
              transparent, transparent 4px,
              rgba(80,50,20,0.3) 4px, rgba(80,50,20,0.3) 5px,
              transparent 5px, transparent 11px,
              rgba(60,35,10,0.2) 11px, rgba(60,35,10,0.2) 12px
            )`,
          }} />

        {/* Outer carved ridge */}
        <div className="absolute inset-[2px] rounded"
          style={{
            border: '2px solid transparent',
            borderImage: 'linear-gradient(180deg, #8b6e3c, #5c3d1e 30%, #8b6e3c 50%, #5c3d1e 70%, #8b6e3c) 1',
            boxShadow: 'inset 0 0 3px rgba(0,0,0,0.4)',
          }} />

        {/* Inner carved channel — the carved "groove" */}
        <div className="absolute rounded-sm"
          style={{
            top: BORDER - 2, left: BORDER - 2,
            right: BORDER - 2, bottom: BORDER - 2,
            border: '2px solid #2a1a0a',
            boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.5), 0 1px 1px rgba(139,110,60,0.2)',
          }} />

        {/* Carved vine/leaf ornaments — top center */}
        <svg className="absolute" style={{ top: 1, left: '50%', transform: 'translateX(-50%)' }} width="50" height="10" viewBox="0 0 50 10">
          <path d="M10,8 Q15,2 25,5 Q35,2 40,8" fill="none" stroke="#8b6e3c" strokeWidth="1.2" opacity="0.6"/>
          <path d="M15,7 Q20,3 25,6 Q30,3 35,7" fill="none" stroke="#a8884a" strokeWidth="0.8" opacity="0.4"/>
          <circle cx="25" cy="4" r="1.5" fill="#8b6e3c" opacity="0.5"/>
        </svg>

        {/* Carved vine — bottom center */}
        <svg className="absolute" style={{ bottom: 1, left: '50%', transform: 'translateX(-50%) scaleY(-1)' }} width="50" height="10" viewBox="0 0 50 10">
          <path d="M10,8 Q15,2 25,5 Q35,2 40,8" fill="none" stroke="#8b6e3c" strokeWidth="1.2" opacity="0.6"/>
          <path d="M15,7 Q20,3 25,6 Q30,3 35,7" fill="none" stroke="#a8884a" strokeWidth="0.8" opacity="0.4"/>
          <circle cx="25" cy="4" r="1.5" fill="#8b6e3c" opacity="0.5"/>
        </svg>

        {/* Carved leaves — left side */}
        <svg className="absolute" style={{ left: 0, top: '50%', transform: 'translateY(-50%)' }} width="10" height="50" viewBox="0 0 10 50">
          <path d="M8,10 Q2,15 5,25 Q2,35 8,40" fill="none" stroke="#8b6e3c" strokeWidth="1.2" opacity="0.5"/>
          <ellipse cx="4" cy="18" rx="2" ry="4" fill="#6b5a2e" opacity="0.3" transform="rotate(-15 4 18)"/>
          <ellipse cx="4" cy="32" rx="2" ry="4" fill="#6b5a2e" opacity="0.3" transform="rotate(15 4 32)"/>
        </svg>

        {/* Carved leaves — right side */}
        <svg className="absolute" style={{ right: 0, top: '50%', transform: 'translateY(-50%) scaleX(-1)' }} width="10" height="50" viewBox="0 0 10 50">
          <path d="M8,10 Q2,15 5,25 Q2,35 8,40" fill="none" stroke="#8b6e3c" strokeWidth="1.2" opacity="0.5"/>
          <ellipse cx="4" cy="18" rx="2" ry="4" fill="#6b5a2e" opacity="0.3" transform="rotate(-15 4 18)"/>
          <ellipse cx="4" cy="32" rx="2" ry="4" fill="#6b5a2e" opacity="0.3" transform="rotate(15 4 32)"/>
        </svg>

        {/* Corner carvings — Rohan-style horse knot */}
        {[
          { top: 2, left: 2 },
          { top: 2, right: 2 },
          { bottom: 2, left: 2 },
          { bottom: 2, right: 2 },
        ].map((pos, i) => (
          <div key={`carve-${i}`} className="absolute"
            style={{
              ...pos, width: 8, height: 8,
              background: 'radial-gradient(circle at 40% 40%, #a8884a, #6b5a2e 70%)',
              borderRadius: '50%',
              boxShadow: 'inset 0 -1px 1px rgba(0,0,0,0.4), 0 0 2px rgba(0,0,0,0.3)',
              zIndex: 5,
            }} />
        ))}

        {/* === INNER IMAGE AREA === */}
        <div className="absolute overflow-hidden"
          style={{
            top: BORDER, left: BORDER,
            width: IMG_W, height: IMG_H,
            borderRadius: '2px',
            background: portraitUrl
              ? 'transparent'
              : 'linear-gradient(180deg, #e8d5b0 0%, #dcc8a0 40%, #d0ba88 100%)',
            boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.4)',
          }}>

          {portraitUrl ? (
            <img
              src={portraitUrl}
              alt="Gönner"
              className="w-full h-full object-cover"
              draggable={false}
              data-testid="patron-portrait-img"
            />
          ) : (
            /* Empty parchment with aging texture */
            <div className="w-full h-full relative">
              <div className="absolute inset-0 opacity-[0.07]"
                style={{ background: 'repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(90,58,16,0.2) 3px, rgba(90,58,16,0.2) 4px)' }} />
              <div className="absolute inset-0 opacity-[0.04]"
                style={{ background: 'repeating-linear-gradient(90deg, transparent, transparent 5px, rgba(90,58,16,0.15) 5px, rgba(90,58,16,0.15) 6px)' }} />
            </div>
          )}

          {/* DM Upload overlay with dimension hint */}
          {isDM && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleUpload}
                className="hidden"
                data-testid="patron-upload-input"
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="absolute inset-0 flex flex-col items-center justify-center gap-1 opacity-0 hover:opacity-100 transition-opacity duration-200"
                style={{ background: 'rgba(30,18,8,0.75)' }}
                disabled={loading}
                data-testid="patron-upload-btn"
              >
                <Upload className="w-5 h-5 text-amber-300" />
                <span className="text-amber-300/90 text-[9px] font-semibold">4 : 5</span>
                <span className="text-amber-400/60 text-[8px]">{IMG_W} × {IMG_H} px</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Gemeinschaftswert + Gönner-Fähigkeit */}
      <div className="mt-1.5 space-y-1" style={{ width: FRAME_W }}>
        {/* Gemeinschaftswert */}
        <div className="rounded px-2 py-1"
          style={{ background: 'rgba(90,58,16,0.25)', border: '1px solid rgba(139,105,20,0.3)' }}>
          <div className="text-[8px] uppercase tracking-wider font-semibold" style={{ color: '#8b6e3c' }}>Gemeinschaft</div>
          {isDM && editingFellowship ? (
            <input
              ref={fellowshipRef}
              value={fellowship}
              onChange={(e) => setFellowship(e.target.value)}
              onBlur={() => { setEditingFellowship(false); saveField('fellowship', fellowship); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { setEditingFellowship(false); saveField('fellowship', fellowship); } }}
              className="w-full bg-transparent text-amber-200 text-xs outline-none border-b border-amber-700/40 py-0.5"
              autoFocus
              data-testid="patron-fellowship-input"
            />
          ) : (
            <div
              className={`text-xs text-amber-200/90 py-0.5 min-h-[18px] ${isDM ? 'cursor-pointer hover:text-amber-100' : ''}`}
              onClick={() => { if (isDM) { setEditingFellowship(true); } }}
              data-testid="patron-fellowship-display"
            >
              {fellowship || (isDM ? '—' : '')}
            </div>
          )}
        </div>

        {/* Gönner-Fähigkeit */}
        <div className="rounded px-2 py-1"
          style={{ background: 'rgba(90,58,16,0.25)', border: '1px solid rgba(139,105,20,0.3)' }}>
          <div className="text-[8px] uppercase tracking-wider font-semibold" style={{ color: '#8b6e3c' }}>Fähigkeit</div>
          {isDM && editingAbility ? (
            <textarea
              ref={abilityRef}
              value={patronAbility}
              onChange={(e) => setPatronAbility(e.target.value)}
              onBlur={() => { setEditingAbility(false); saveField('patronAbility', patronAbility); }}
              rows={2}
              className="w-full bg-transparent text-amber-200 text-xs outline-none border-b border-amber-700/40 py-0.5 resize-none"
              autoFocus
              data-testid="patron-ability-input"
            />
          ) : (
            <div
              className={`text-xs text-amber-200/90 py-0.5 min-h-[18px] whitespace-pre-wrap ${isDM ? 'cursor-pointer hover:text-amber-100' : ''}`}
              onClick={() => { if (isDM) { setEditingAbility(true); } }}
              data-testid="patron-ability-display"
            >
              {patronAbility || (isDM ? '—' : '')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PatronPortrait;
