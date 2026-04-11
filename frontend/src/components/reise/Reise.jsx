import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Footprints, Scroll, BookOpen } from 'lucide-react';
import { DiceService } from '../../services/diceService';
import { toast } from '../../hooks/use-toast';

// Sub-Komponenten
import ReisePearlChain from './ReisePearlChain';
import ReiseRollen from './ReiseRollen';
import ReisendeBadges from './ReisendeBadges';
import ReiseEreignisse from './ReiseEreignisse';
import Reisetagebuch from './Reisetagebuch';

const API = process.env.REACT_APP_BACKEND_URL;

/**
 * Reise - Main Journey Event Component
 * Refactored nach dem Unified Frontend Architecture Standard
 */
const Reise = ({ sessionData, eventId, eventData, onArchived }) => {
  const sid = sessionData?.sessionId || sessionData?.id;
  const isDM = sessionData?.role === 'dm';
  
  // URL-Parameter für ingameName auslesen (falls vorhanden)
  const urlIngameName = typeof window !== 'undefined' 
    ? new URLSearchParams(window.location.search).get('ingameName') 
    : null;
  const currentPlayerName = urlIngameName || sessionData?.playerName || sessionData?.ingameName || sessionData?.name;
  
  // Spieler-ID aus Profil ermitteln (für Erschöpfungs-Selbstbearbeitung)
  const profiles = sessionData?.backendSession?.profiles || [];
  const currentPlayerProfile = !isDM 
    ? profiles.find(p => p.role === 'player' && (p.ingameName === currentPlayerName || p.name === currentPlayerName))
    : null;
  const currentPlayerId = currentPlayerProfile?.id || sessionData?.playerId || sessionData?.odooUserId;

  // State
  const [status, setStatus] = useState(eventData?.status || 'vorbereitung');
  const [eventName, setEventName] = useState(eventData?.eventName || '');
  const [startPoint, setStartPoint] = useState(eventData?.startPoint || '');
  const [destination, setDestination] = useState(eventData?.destination || '');
  const [days, setDays] = useState(eventData?.days || []);
  const [currentDayId, setCurrentDayId] = useState(eventData?.currentDayId || null);
  const [roles, setRoles] = useState(eventData?.roles || {});
  const [exhaustion, setExhaustion] = useState(eventData?.exhaustion || {});
  const [ereignisse, setEreignisse] = useState(eventData?.ereignisse || []);
  const [tagebuch, setTagebuch] = useState(eventData?.tagebuch || {});
  const [reactions, setReactions] = useState(eventData?.reactions || {});
  const [currentRoll, setCurrentRoll] = useState(eventData?.currentRoll || null);
  const [selectedTagebuchDayId, setSelectedTagebuchDayId] = useState(null);
  const [editingName, setEditingName] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closingName, setClosingName] = useState('');
  const [saving, setSaving] = useState(false);
  const nameInputRef = useRef(null);

  // SSE-Sync
  useEffect(() => {
    if (!sid) return;
    const es = DiceService.connectToSSE(sid, (evt) => {
      if (evt.type === 'event_updated' && evt.data?.id === eventId) {
        const d = evt.data;
        if (d.status !== undefined) setStatus(d.status);
        if (d.eventName !== undefined) setEventName(d.eventName);
        if (d.startPoint !== undefined) setStartPoint(d.startPoint);
        if (d.destination !== undefined) setDestination(d.destination);
        if (d.days !== undefined) setDays(d.days);
        if (d.currentDayId !== undefined) setCurrentDayId(d.currentDayId);
        if (d.roles !== undefined) setRoles(d.roles);
        if (d.exhaustion !== undefined) setExhaustion(d.exhaustion);
        if (d.ereignisse !== undefined) setEreignisse(d.ereignisse);
        if (d.tagebuch !== undefined) setTagebuch(d.tagebuch);
        if (d.reactions !== undefined) setReactions(d.reactions);
        if (d.currentRoll !== undefined) setCurrentRoll(d.currentRoll);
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

  const handleSaveTagebuch = (dayId, content, userName) => {
    const existingContent = tagebuch[dayId] || '';
    let newContent = content;
    
    if (existingContent && content !== existingContent && !content.startsWith(existingContent)) {
      const timestamp = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      newContent = existingContent + `\n\n[${userName || 'Unbekannt'} - ${timestamp}]\n${content.replace(existingContent, '').trim()}`;
    }
    
    const newTagebuch = { ...tagebuch, [dayId]: newContent };
    setTagebuch(newTagebuch);
    saveField({ tagebuch: newTagebuch });
  };

  const handleAddReaction = (dayId, reactionId) => {
    const dayReactions = reactions[dayId] || [];
    const newDayReactions = dayReactions.includes(reactionId)
      ? dayReactions.filter(r => r !== reactionId)
      : [...dayReactions, reactionId];
    
    const newReactions = { ...reactions, [dayId]: newDayReactions };
    setReactions(newReactions);
    saveField({ reactions: newReactions });
  };

  const handleAssignRole = (roleId, playerIds) => {
    const newRoles = { ...roles, [roleId]: playerIds };
    setRoles(newRoles);
    saveField({ roles: newRoles });
  };

  const handleChangeExhaustion = (playerId, newLevel) => {
    // Spieler kann nur eigene Erschöpfung ändern, DM kann alle ändern
    if (!isDM && String(playerId) !== String(currentPlayerId)) return;
    
    const newExhaustion = { ...exhaustion, [playerId]: Math.max(0, newLevel) };
    setExhaustion(newExhaustion);
    saveField({ exhaustion: newExhaustion });
  };

  const handleAddEreignis = (newEreignis) => {
    if (!isDM) return;
    const updated = [...ereignisse, newEreignis];
    setEreignisse(updated);
    saveField({ ereignisse: updated });
  };

  const handleUpdateCurrentRoll = (rollData) => {
    setCurrentRoll(rollData);
    saveField({ currentRoll: rollData });
  };

  const handleCompleteEreignis = (completedEvent) => {
    if (!isDM) return;
    const updated = [...ereignisse, completedEvent];
    setEreignisse(updated);
    saveField({ ereignisse: updated });
  };

  const currentDayIndex = days.findIndex(d => d.id === currentDayId);
  const currentDayNumber = currentDayIndex >= 0 ? days[currentDayIndex].number : 0;
  const tagebuchDayIndex = days.findIndex(d => d.id === selectedTagebuchDayId);
  const tagebuchDayNumber = tagebuchDayIndex >= 0 ? days[tagebuchDayIndex].number : null;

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

        {/* Ampel & Titel */}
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

        {/* Perlenkette */}
        {(status === 'aktiv' || isDM) && (
          <div className="border-t border-amber-200/40 bg-gradient-to-b from-amber-50/80 to-yellow-50/60 px-4">
            <ReisePearlChain
              days={days}
              currentDayId={currentDayId}
              onSelectDay={handleSelectDay}
              onAddDay={handleAddDay}
              isDM={isDM}
              selectedTagebuchDayId={selectedTagebuchDayId}
              onSelectTagebuchDay={setSelectedTagebuchDayId}
              reactions={reactions}
              onAddReaction={handleAddReaction}
            />
          </div>
        )}

        {/* Inhalt */}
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
              {isDM ? (
                <input type="text" value={destination} onChange={e => setDestination(e.target.value)}
                  onBlur={() => saveField({ destination: destination.trim() })}
                  placeholder="Wohin führt die Reise?"
                  className="w-full max-w-sm px-3 py-2 text-sm bg-white/80 border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 text-amber-900 placeholder-amber-300"
                  data-testid="reise-destination-input" />
              ) : (
                <p className="text-sm text-amber-800 px-3 py-2 bg-white/50 rounded-lg border border-amber-100 min-h-[2.25rem] max-w-sm">
                  {destination || <span className="text-amber-300 italic">Noch nicht festgelegt</span>}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Reiserollen */}
        {(status === 'aktiv' || (status === 'vorbereitung' && isDM)) && (
          <div className="border-t border-amber-200/60 px-6 py-6">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-amber-600/70 text-sm">◈</span>
              <h3 className="text-sm font-semibold text-amber-800 uppercase tracking-wider">Reisegemeinschaft</h3>
              <span className="text-amber-600/70 text-sm">◈</span>
            </div>
            <ReiseRollen
              roles={roles}
              onAssignRole={handleAssignRole}
              currentPlayerId={currentPlayerId}
              currentPlayerName={currentPlayerName}
              isDM={isDM}
              sessionData={sessionData}
            />
            {!isDM && (
              <p className="text-xs text-amber-500 mt-3 italic">
                Klicke auf eine freie Rolle, um sie zu übernehmen. Klicke erneut, um dich abzumelden.
              </p>
            )}
          </div>
        )}

        {/* Ereignisse & Reisetagebuch */}
        {(status === 'aktiv' || (status === 'vorbereitung' && isDM)) && (
          <div className="border-t border-amber-200/60 px-6 py-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <div className="flex items-center gap-2 mb-4 justify-center">
                  <Scroll className="w-4 h-4 text-amber-500" />
                  <h3 className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Ereignisse</h3>
                  <Scroll className="w-4 h-4 text-amber-500" />
                </div>
                <ReiseEreignisse
                  ereignisse={ereignisse}
                  onAddEreignis={handleAddEreignis}
                  onCompleteEreignis={handleCompleteEreignis}
                  isDM={isDM}
                  currentDay={currentDayNumber}
                  currentRoll={currentRoll}
                  onUpdateCurrentRoll={handleUpdateCurrentRoll}
                />
              </div>

              <div>
                <div className="flex items-center gap-2 mb-4 justify-center">
                  <BookOpen className="w-4 h-4 text-amber-500" />
                  <h3 className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Reisetagebuch</h3>
                  <BookOpen className="w-4 h-4 text-amber-500" />
                </div>
                <div className="border border-amber-200 rounded-lg bg-amber-50/30 p-4 max-w-md mx-auto">
                  <Reisetagebuch
                    tagebuch={tagebuch}
                    currentDayId={selectedTagebuchDayId}
                    currentDayNumber={tagebuchDayNumber}
                    onSave={handleSaveTagebuch}
                    currentUserName={currentPlayerName}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Erschöpfung - immer anzeigen wenn Reise aktiv */}
        {(status === 'aktiv' || (status === 'vorbereitung' && isDM)) && (
          <div className="border-t border-amber-200/60 px-6 py-5">
            <div className="flex items-center gap-2 mb-4 justify-center">
              <Footprints className="w-4 h-4 text-amber-500" />
              <h3 className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Erschöpfung</h3>
              <Footprints className="w-4 h-4 text-amber-500" />
            </div>
            <ReisendeBadges
              roles={roles}
              exhaustion={exhaustion}
              onChangeExhaustion={handleChangeExhaustion}
              isDM={isDM}
              sessionData={sessionData}
              currentPlayerId={currentPlayerId}
            />
          </div>
        )}
      </div>

      {/* Abschluss-Modal */}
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
