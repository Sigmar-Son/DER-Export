import React, { useState, useEffect, useRef, useCallback } from 'react';
import { DiceService } from '../services/diceService';
import { toast } from '../hooks/use-toast';

const API = process.env.REACT_APP_BACKEND_URL;

/* ─────────────────────────────────────────────
   Perlen-Fassung (elegant, umschließt die Perle)
───────────────────────────────────────────── */
const PearlSetting = ({ isDragging, pearlSize = 20 }) => {
  const color = isDragging ? '#92400e' : '#b45309';
  const lightColor = isDragging ? '#d97706' : '#f59e0b';
  const glowOpacity = isDragging ? 0.6 : 0.3;
  
  // SVG ist immer 60x60, Pfade passen sich der Perlengröße an
  const svgSize = 60;
  const center = svgSize / 2; // 30
  
  // Radius der Perle + kleiner Abstand für die Fassung
  const pearlRadius = pearlSize / 2;
  const frameRadius = pearlRadius + 4; // Fassung etwas größer als Perle
  const outerRadius = pearlRadius + 8; // Wo die Bögen enden
  
  return (
    <div 
      className="absolute pointer-events-none"
      style={{ 
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        filter: `drop-shadow(0 0 ${isDragging ? 4 : 2}px rgba(180,83,9,${glowOpacity}))`,
      }}
    >
      <svg 
        width={svgSize} 
        height={svgSize} 
        viewBox={`0 0 ${svgSize} ${svgSize}`}
        style={{ overflow: 'visible' }}
      >
        {/* Obere Fassung - eleganter Bogen */}
        <path 
          d={`
            M ${center - frameRadius} ${center - pearlRadius * 0.3}
            Q ${center - frameRadius} ${center - outerRadius}, ${center} ${center - outerRadius}
            Q ${center + frameRadius} ${center - outerRadius}, ${center + frameRadius} ${center - pearlRadius * 0.3}
          `}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
        
        {/* Untere Fassung - eleganter Bogen */}
        <path 
          d={`
            M ${center - frameRadius} ${center + pearlRadius * 0.3}
            Q ${center - frameRadius} ${center + outerRadius}, ${center} ${center + outerRadius}
            Q ${center + frameRadius} ${center + outerRadius}, ${center + frameRadius} ${center + pearlRadius * 0.3}
          `}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
        
        {/* Linke Verzierung - kleine Raute */}
        <path 
          d={`
            M ${center - frameRadius - 4} ${center}
            L ${center - frameRadius - 7} ${center - 3}
            L ${center - frameRadius - 10} ${center}
            L ${center - frameRadius - 7} ${center + 3}
            Z
          `}
          fill={lightColor}
          stroke={color}
          strokeWidth={0.5}
        />
        
        {/* Rechte Verzierung - kleine Raute */}
        <path 
          d={`
            M ${center + frameRadius + 4} ${center}
            L ${center + frameRadius + 7} ${center - 3}
            L ${center + frameRadius + 10} ${center}
            L ${center + frameRadius + 7} ${center + 3}
            Z
          `}
          fill={lightColor}
          stroke={color}
          strokeWidth={0.5}
        />
        
        {/* Obere Verzierung - kleines Ornament */}
        <circle 
          cx={center} 
          cy={center - outerRadius - 3} 
          r={2}
          fill={lightColor}
          stroke={color}
          strokeWidth={0.5}
        />
        
        {/* Untere Verzierung - kleines Ornament */}
        <circle 
          cx={center} 
          cy={center + outerRadius + 3} 
          r={2}
          fill={lightColor}
          stroke={color}
          strokeWidth={0.5}
        />
      </svg>
    </div>
  );
};

/* ─────────────────────────────────────────────
   Perlenkette – Elvish pearl necklace (mit Drag-Kompass)
───────────────────────────────────────────── */
const PearlChain = ({ days, currentDayId, onSelectDay, onAddDay, isDM }) => {
  const containerRef = useRef(null);
  const pearlRefs = useRef({});
  const [isDragging, setIsDragging] = useState(false);
  const [dragTarget, setDragTarget] = useState(null); // ID der Perle unter dem Cursor

  // Finde Perle unter der Mausposition
  const findPearlAtPosition = useCallback((clientX) => {
    for (const [dayId, el] of Object.entries(pearlRefs.current)) {
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      // Etwas größerer Trefferbereich für bessere UX
      if (clientX >= rect.left - 10 && clientX <= rect.right + 10) {
        return dayId;
      }
    }
    return null;
  }, []);

  const handleMouseDown = (e) => {
    if (!isDM) return;
    e.preventDefault();
    setIsDragging(true);
    const target = findPearlAtPosition(e.clientX);
    setDragTarget(target);
  };

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;
    const target = findPearlAtPosition(e.clientX);
    setDragTarget(target);
  }, [isDragging, findPearlAtPosition]);

  const handleMouseUp = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);
    if (dragTarget && dragTarget !== currentDayId) {
      onSelectDay(dragTarget);
    }
    setDragTarget(null);
  }, [isDragging, dragTarget, currentDayId, onSelectDay]);

  // Globale Mouse-Events beim Dragging
  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Welche Perle zeigt den Kompass? Beim Dragging: dragTarget, sonst: currentDayId
  const showCompassFor = isDragging ? (dragTarget || currentDayId) : currentDayId;

  const pearlStyle = (active, hovered) => ({
    background: active
      ? 'radial-gradient(ellipse at 30% 26%, #ffffff 0%, #fef3c7 18%, #fbbf24 46%, #d97706 72%, #92400e 100%)'
      : hovered
      ? 'radial-gradient(ellipse at 30% 26%, #fffef0 0%, #fef9ec 22%, #fde68a 52%, #f59e0b 80%, #b45309 100%)'
      : 'radial-gradient(ellipse at 30% 26%, #fef9ec 0%, #fde68a 38%, #f59e0b 68%, #b45309 92%, #78350f 100%)',
    boxShadow: active
      ? 'inset -2px -2px 4px rgba(0,0,0,0.22), inset 1px 1px 3px rgba(255,255,255,0.9), 0 0 14px 4px rgba(251,191,36,0.6), 0 2px 5px rgba(0,0,0,0.18)'
      : hovered
      ? 'inset -1px -1px 3px rgba(0,0,0,0.18), inset 1px 1px 2px rgba(255,255,255,0.85), 0 0 7px 2px rgba(251,191,36,0.35), 0 1px 3px rgba(0,0,0,0.12)'
      : 'inset -1px -2px 3px rgba(0,0,0,0.28), inset 1px 1px 2px rgba(255,255,255,0.75), 0 2px 4px rgba(0,0,0,0.18)',
  });

  const Connector = ({ faint }) => (
    <div className="flex items-center flex-shrink-0">
      <div className={`h-px w-5 ${faint ? 'bg-amber-300/30' : 'bg-amber-500/60'}`} />
      <div
        className={`w-[5px] h-[5px] rotate-45 border ${faint ? 'border-amber-300/30 bg-transparent' : 'border-amber-600/60 bg-amber-300/50'}`}
        style={{ boxShadow: faint ? 'none' : 'inset 0 0 2px rgba(217,119,6,0.4)' }}
      />
      <div className={`h-px w-5 ${faint ? 'bg-amber-300/30' : 'bg-amber-500/60'}`} />
    </div>
  );

  return (
    <div 
      ref={containerRef}
      className="flex items-center justify-center py-8 select-none overflow-x-auto px-4"
      style={{ cursor: isDragging ? 'grabbing' : 'default' }}
    >
      {/* Linker Abschluss */}
      <div className="flex items-center mb-[7px]">
        <span className="text-amber-600/70 flex-shrink-0 mr-1" style={{ fontSize: '12px' }}>◈</span>
        <div className="h-px w-4 bg-gradient-to-r from-transparent to-amber-500/60 flex-shrink-0" />
      </div>

      {days.map((day, i) => (
        <React.Fragment key={day.id}>
          {i > 0 && <Connector />}
          {/* Perle + Fassung-Container */}
          <div 
            className="relative flex flex-col items-center flex-shrink-0"
            onMouseDown={showCompassFor === day.id && isDM ? handleMouseDown : undefined}
            style={{ cursor: showCompassFor === day.id && isDM ? (isDragging ? 'grabbing' : 'grab') : 'default' }}
          >
            {/* Fassung – umschließt die Perle */}
            <div
              className={`absolute transition-opacity ${isDragging ? 'duration-75' : 'duration-200'}`}
              style={{
                opacity: showCompassFor === day.id ? 1 : 0,
                pointerEvents: 'none',
              }}
            >
              <PearlSetting 
                isDragging={isDragging && showCompassFor === day.id} 
                pearlSize={currentDayId === day.id ? 20 : 15}
              />
            </div>

            {/* Perle */}
            <button
              ref={el => pearlRefs.current[day.id] = el}
              onClick={() => !isDragging && onSelectDay(day.id)}
              title={`Tag ${day.number}`}
              className={`flex-shrink-0 rounded-full transition-all duration-300 focus:outline-none ${isDragging && dragTarget === day.id ? 'ring-2 ring-amber-400 ring-offset-2' : ''}`}
              style={{
                width:  currentDayId === day.id ? '20px' : '15px',
                height: currentDayId === day.id ? '20px' : '15px',
                ...pearlStyle(currentDayId === day.id, dragTarget === day.id),
              }}
              data-testid={`pearl-day-${day.id}`}
            />
          </div>
        </React.Fragment>
      ))}

      {/* Neue Perle – nur DM */}
      {isDM && (
        <>
          {days.length > 0 && <Connector faint />}
          <div className="relative flex flex-col items-center flex-shrink-0 mb-0">
            <button
              onClick={onAddDay}
              className="flex-shrink-0 rounded-full transition-all duration-300 focus:outline-none hover:scale-110"
              title="Tag hinzufügen"
              style={{
                width: '15px', height: '15px',
                background: 'transparent',
                border: '1.5px dashed rgba(180,83,9,0.5)',
              }}
              data-testid="pearl-add-day"
            />
          </div>
        </>
      )}

      {/* Rechter Abschluss */}
      <div className="flex items-center mb-[7px]">
        <div className="h-px w-4 bg-gradient-to-l from-transparent to-amber-500/60 flex-shrink-0" />
        <span className="text-amber-600/70 flex-shrink-0 ml-1" style={{ fontSize: '12px' }}>◈</span>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────
   Reise-Hauptkomponente
───────────────────────────────────────────── */
const Reise = ({ sessionData, eventId, eventData, onArchived }) => {
  const sid = sessionData?.sessionId || sessionData?.id;
  const isDM = sessionData?.role === 'dm';

  const [status, setStatus]           = useState(eventData?.status || 'vorbereitung');
  const [eventName, setEventName]     = useState(eventData?.eventName || '');
  const [startPoint, setStartPoint]   = useState(eventData?.startPoint || '');
  const [destination, setDestination] = useState(eventData?.destination || '');
  const [days, setDays]               = useState(eventData?.days || []);
  const [currentDayId, setCurrentDayId] = useState(eventData?.currentDayId || null);
  const [editingName, setEditingName] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closingName, setClosingName] = useState('');
  const [saving, setSaving]           = useState(false);
  const nameInputRef = useRef(null);

  // SSE-Sync
  useEffect(() => {
    if (!sid) return;
    const es = DiceService.connectToSSE(sid, (evt) => {
      if (evt.type === 'event_updated' && evt.data?.id === eventId) {
        const d = evt.data;
        if (d.status      !== undefined) setStatus(d.status);
        if (d.eventName   !== undefined) setEventName(d.eventName);
        if (d.startPoint  !== undefined) setStartPoint(d.startPoint);
        if (d.destination !== undefined) setDestination(d.destination);
        if (d.days        !== undefined) setDays(d.days);
        if (d.currentDayId !== undefined) setCurrentDayId(d.currentDayId);
      }
    }, () => {});
    return () => { if (es) es.close(); };
  }, [sid, eventId]);

  useEffect(() => {
    if (editingName && nameInputRef.current) nameInputRef.current.focus();
  }, [editingName]);

  const saveField = useCallback(async (fields) => {
    try {
      await fetch(`${API}/api/sessions/${sid}/events/${eventId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });
    } catch {
      toast({ title: 'Fehler', description: 'Änderung konnte nicht gespeichert werden.', variant: 'destructive' });
    }
  }, [sid, eventId]);

  const handleNameBlur = () => {
    setEditingName(false);
    saveField({ eventName: eventName.trim() });
  };

  const handleAddDay = () => {
    const newDay = { id: crypto.randomUUID(), number: days.length + 1 };
    const newDays = [...days, newDay];
    setDays(newDays);
    setCurrentDayId(newDay.id);
    saveField({ days: newDays, currentDayId: newDay.id });
  };

  const handleSelectDay = (id) => {
    setCurrentDayId(id);
    saveField({ currentDayId: id });
  };

  const handleStart = async () => {
    if (!isDM || status !== 'vorbereitung') return;
    setSaving(true);
    try {
      await fetch(`${API}/api/sessions/${sid}/events/${eventId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'aktiv' }),
      });
      setStatus('aktiv');
    } catch {
      toast({ title: 'Fehler', description: 'Status konnte nicht geändert werden.', variant: 'destructive' });
    } finally { setSaving(false); }
  };

  const handleClose = async () => {
    if (!isDM) return;
    setSaving(true);
    const name = closingName.trim() || eventName.trim() || 'Unbenannte Reise';
    try {
      await fetch(`${API}/api/sessions/${sid}/events/${eventId}/archive`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventName: name }),
      });
      toast({ title: 'Reise abgeschlossen', description: `"${name}" wurde archiviert.` });
      setShowCloseModal(false);
      if (onArchived) onArchived();
    } catch {
      toast({ title: 'Fehler', description: 'Konnte nicht archiviert werden.', variant: 'destructive' });
    } finally { setSaving(false); }
  };

  const displayName = eventName.trim() || 'Reise';

  return (
    <div className="w-full">
      <div className="mx-4 mt-4 rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50 shadow-lg">

        {/* ── Ampel & Titel ── */}
        <div className="flex flex-col items-center pt-6 pb-2 px-4">
          <div className="text-emerald-500/60 text-xs tracking-[0.35em] font-light mb-0.5">✦ ᚱ ᛖ ᛁ ᛊ ᛖ ✦</div>

          {editingName ? (
            <input ref={nameInputRef} value={eventName}
              onChange={e => setEventName(e.target.value)}
              onBlur={handleNameBlur}
              onKeyDown={e => { if (e.key === 'Enter') handleNameBlur(); if (e.key === 'Escape') { setEventName(eventData?.eventName || ''); setEditingName(false); } }}
              placeholder="Reise"
              className="text-2xl font-bold text-amber-900 bg-transparent border-b-2 border-amber-400 outline-none text-center w-48"
              data-testid="reise-name-input"
            />
          ) : (
            <h2
              onClick={isDM ? () => setEditingName(true) : undefined}
              title={isDM ? 'Klicken zum Bearbeiten' : ''}
              className={`text-2xl font-bold text-amber-900 leading-tight ${isDM ? 'cursor-pointer hover:text-amber-600 border-b border-transparent hover:border-amber-400 transition-colors' : ''}`}
              data-testid="reise-title"
            >{displayName}</h2>
          )}

          <div className="flex items-center gap-1 mt-0.5 text-emerald-400/50 text-[10px] tracking-widest">
            <span>◈</span><span className="w-12 border-t border-emerald-300/60 inline-block" /><span>◆</span><span className="w-12 border-t border-emerald-300/60 inline-block" /><span>◈</span>
          </div>

          {/* Ampel */}
          <div className="flex items-center justify-center gap-0 mt-3 mb-1">
            <span className="text-emerald-300/70 text-xs mr-3 tracking-widest">✧</span>
            <div title="In Vorbereitung"
              className={`w-4 h-4 rounded-full border-2 transition-all duration-300 cursor-default ${status === 'vorbereitung' ? 'bg-yellow-400 border-yellow-600 shadow-[0_0_8px_2px_rgba(234,179,8,0.5)] scale-125' : 'bg-amber-100/60 border-amber-300/50'}`}
            />
            <div className="w-10 border-t border-amber-300/50 mx-1" />
            <button onClick={handleStart} disabled={!isDM || status !== 'vorbereitung' || saving}
              title={isDM ? 'Reise eröffnen' : ''}
              className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${status === 'aktiv' ? 'bg-green-500 border-green-700 shadow-[0_0_8px_2px_rgba(34,197,94,0.5)] scale-125' : 'bg-amber-100/60 border-amber-300/50'} ${isDM && status === 'vorbereitung' ? 'cursor-pointer hover:scale-110' : 'cursor-default'}`}
            />
            <div className="w-10 border-t border-amber-300/50 mx-1" />
            <button onClick={isDM && status === 'aktiv' ? () => { setClosingName(displayName); setShowCloseModal(true); } : undefined}
              disabled={!isDM || status !== 'aktiv'}
              title={isDM ? 'Reise beenden' : ''}
              className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${showCloseModal ? 'bg-red-500 border-red-700 shadow-[0_0_8px_2px_rgba(239,68,68,0.5)] scale-125' : 'bg-amber-100/60 border-amber-300/50'} ${isDM && status === 'aktiv' ? 'cursor-pointer hover:bg-red-200 hover:border-red-400' : 'cursor-default'}`}
            />
            <span className="text-emerald-300/70 text-xs ml-3 tracking-widest">✧</span>
          </div>
          <div className="mt-1 mb-1 text-xs text-amber-500/80 tracking-wide">
            {status === 'vorbereitung' && 'In Vorbereitung'}
            {status === 'aktiv' && 'Reise läuft'}
            {status === 'archiviert' && 'Abgeschlossen'}
          </div>
        </div>

        {/* ── Perlenkette ── */}
        {(status === 'aktiv' || isDM) && (
          <div className="border-t border-amber-200/40 bg-gradient-to-b from-amber-50/80 to-yellow-50/60 px-4">
            <PearlChain
              days={days}
              currentDayId={currentDayId}
              onSelectDay={handleSelectDay}
              onAddDay={handleAddDay}
              isDM={isDM}
            />
          </div>
        )}

        {/* ── Inhalt ── */}
        {status === 'vorbereitung' && !isDM ? (
          <div className="text-center py-14 select-none border-t border-amber-200/60">
            <div className="text-emerald-400/70 text-2xl mb-3 tracking-[0.5em]">✦ ◈ ✦</div>
            <p className="text-amber-700 font-semibold text-base italic">Die Reise beginnt bald...</p>
            <div className="text-emerald-400/50 text-xs mt-2 tracking-widest">ᚹ ᚨ ᚱ ᛏ ᛖ</div>
          </div>
        ) : (
          <div className="border-t border-amber-200/60 px-6 py-6 space-y-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-amber-700 uppercase tracking-wider">Ausgangspunkt</label>
              {isDM ? (
                <input type="text" value={startPoint} onChange={e => setStartPoint(e.target.value)}
                  onBlur={() => saveField({ startPoint: startPoint.trim() })}
                  placeholder="Wo beginnt die Reise?"
                  className="w-full max-w-sm px-3 py-2 text-sm bg-white/80 border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 text-amber-900 placeholder-amber-300"
                  data-testid="reise-startpoint-input" />
              ) : (
                <p className="text-sm text-amber-800 px-3 py-2 bg-white/50 rounded-lg border border-amber-100 min-h-[2.25rem] max-w-sm">
                  {startPoint || <span className="text-amber-300 italic">Noch nicht festgelegt</span>}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-amber-700 uppercase tracking-wider">Ziel</label>
              <input type="text" value={destination} onChange={e => setDestination(e.target.value)}
                onBlur={() => saveField({ destination: destination.trim() })}
                placeholder="Wohin führt die Reise?"
                className="w-full max-w-sm px-3 py-2 text-sm bg-white/80 border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 text-amber-900 placeholder-amber-300"
                data-testid="reise-destination-input" />
            </div>
          </div>
        )}
      </div>

      {/* ── Abschluss-Modal ── */}
      {showCloseModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-lg font-bold text-amber-900 mb-1">Reise abschließen</h3>
            <p className="text-sm text-amber-700 mb-4">Name für die Historie:</p>
            <input type="text" value={closingName} onChange={e => setClosingName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleClose()}
              placeholder="z.B. Reise nach Mordor"
              className="w-full border border-amber-300 rounded px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-amber-400"
              autoFocus data-testid="reise-close-name-input" />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowCloseModal(false)}
                className="px-4 py-2 text-sm rounded border border-amber-300 text-amber-700 hover:bg-amber-100">Abbrechen</button>
              <button onClick={handleClose} disabled={saving}
                className="px-4 py-2 text-sm rounded bg-red-600 text-white hover:bg-red-700 font-semibold"
                data-testid="reise-close-confirm-btn">
                {saving ? 'Speichern...' : 'Abschließen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reise;
