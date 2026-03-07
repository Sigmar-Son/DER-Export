import React, { useState, useEffect, useCallback } from 'react';
import { DiceService } from '../services/diceService';
import { toast } from '../hooks/use-toast';

const API = process.env.REACT_APP_BACKEND_URL;

const Reise = ({ sessionData, eventId, initialStatus = 'vorbereitung', onArchived }) => {
  const sid = sessionData?.sessionId || sessionData?.id;
  const isDM = sessionData?.role === 'dm';

  const [status, setStatus] = useState(initialStatus);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closingName, setClosingName] = useState('');
  const [saving, setSaving] = useState(false);

  // Status per SSE synchronisieren
  useEffect(() => {
    if (!sid) return;
    const es = DiceService.connectToSSE(sid, (evt) => {
      if (evt.type === 'event_updated' && evt.data?.id === eventId) {
        if (evt.data.status) setStatus(evt.data.status);
      }
    }, () => {});
    return () => { if (es) es.close(); };
  }, [sid, eventId]);

  // Reise starten (vorbereitung → aktiv)
  const handleStart = async () => {
    if (!isDM || status !== 'vorbereitung') return;
    setSaving(true);
    try {
      await fetch(`${API}/api/sessions/${sid}/events/${eventId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'aktiv' }),
      });
      setStatus('aktiv');
    } catch (e) {
      toast({ title: 'Fehler', description: 'Status konnte nicht geändert werden.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  // Reise abschließen → Archiv
  const handleClose = async () => {
    if (!isDM) return;
    setSaving(true);
    try {
      await fetch(`${API}/api/sessions/${sid}/events/${eventId}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventName: closingName || 'Unbenannte Reise' }),
      });
      toast({ title: 'Reise abgeschlossen', description: `"${closingName || 'Unbenannte Reise'}" wurde archiviert.` });
      setShowCloseModal(false);
      if (onArchived) onArchived();
    } catch (e) {
      toast({ title: 'Fehler', description: 'Konnte nicht archiviert werden.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full">
      {/* Header-Karte */}
      <div className="mx-4 mt-4 rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50 shadow-lg overflow-hidden">

        {/* ── Ampel-Bereich ── */}
        <div className="flex flex-col items-center pt-6 pb-4 px-4">
          <div className="text-emerald-500/60 text-xs tracking-[0.35em] font-light mb-0.5">✦ ᚱ ᛖ ᛁ ᛊ ᛖ ✦</div>
          <h2 className="text-2xl font-bold text-amber-900 leading-tight">Reise</h2>
          <div className="flex items-center gap-1 mt-0.5 text-emerald-400/50 text-[10px] tracking-widest">
            <span>◈</span><span className="w-12 border-t border-emerald-300/60 inline-block" /><span>◆</span><span className="w-12 border-t border-emerald-300/60 inline-block" /><span>◈</span>
          </div>

          {/* Drei-Punkte-Ampel */}
          <div className="flex items-center justify-center gap-0 mt-3 mb-1">
            <span className="text-emerald-300/70 text-xs mr-3 tracking-widest">✧</span>

            {/* Punkt 1 – In Vorbereitung (gelb) */}
            <div
              title="In Vorbereitung (nur DM)"
              className={`w-4 h-4 rounded-full border-2 transition-all duration-300 cursor-default ${
                status === 'vorbereitung'
                  ? 'bg-yellow-400 border-yellow-600 shadow-[0_0_8px_2px_rgba(234,179,8,0.5)] scale-125'
                  : 'bg-amber-100/60 border-amber-300/50'
              }`}
            />

            <div className="w-10 border-t border-amber-300/50 mx-1" />

            {/* Punkt 2 – Reise aktiv (grün) */}
            <button
              onClick={handleStart}
              disabled={!isDM || status !== 'vorbereitung' || saving}
              title={isDM ? 'Reise eröffnen' : ''}
              className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${
                status === 'aktiv'
                  ? 'bg-green-500 border-green-700 shadow-[0_0_8px_2px_rgba(34,197,94,0.5)] scale-125'
                  : 'bg-amber-100/60 border-amber-300/50'
              } ${isDM && status === 'vorbereitung' ? 'cursor-pointer hover:scale-110' : 'cursor-default'}`}
            />

            <div className="w-10 border-t border-amber-300/50 mx-1" />

            {/* Punkt 3 – Reise beendet (rot) */}
            <button
              onClick={isDM && status === 'aktiv' ? () => setShowCloseModal(true) : undefined}
              disabled={!isDM || status !== 'aktiv'}
              title={isDM ? 'Reise beenden & archivieren' : ''}
              className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${
                showCloseModal
                  ? 'bg-red-500 border-red-700 shadow-[0_0_8px_2px_rgba(239,68,68,0.5)] scale-125'
                  : 'bg-amber-100/60 border-amber-300/50'
              } ${isDM && status === 'aktiv' ? 'cursor-pointer hover:bg-red-200 hover:border-red-400' : 'cursor-default'}`}
            />

            <span className="text-emerald-300/70 text-xs ml-3 tracking-widest">✧</span>
          </div>

          {/* Status-Label */}
          <div className="mt-1 text-xs text-amber-500/80 tracking-wide">
            {status === 'vorbereitung' && 'In Vorbereitung'}
            {status === 'aktiv' && 'Reise läuft'}
            {status === 'archiviert' && 'Abgeschlossen'}
          </div>
        </div>

        {/* ── Inhalt ── */}
        {status === 'vorbereitung' && !isDM ? (
          /* Spieler: Warten */
          <div className="text-center py-14 select-none border-t border-amber-200/60">
            <div className="text-emerald-400/70 text-2xl mb-3 tracking-[0.5em]">✦ ◈ ✦</div>
            <p className="text-amber-700 font-semibold text-base italic">Die Reise beginnt bald...</p>
            <div className="text-emerald-400/50 text-xs mt-2 tracking-widest">ᚹ ᚨ ᚱ ᛏ ᛖ</div>
          </div>
        ) : (
          /* Reise-Inhalt Platzhalter */
          <div className="border-t border-amber-200/60 px-6 py-8 text-center">
            <div className="text-emerald-400/50 text-xs tracking-[0.4em] mb-3 select-none">◈ ᚱ ᛖ ᛁ ᛊ ᛖ ◈</div>
            <p className="text-amber-600 italic text-sm">
              Reise-Inhalte folgen in Kürze.
            </p>
          </div>
        )}
      </div>

      {/* ── Abschluss-Modal ── */}
      {showCloseModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-lg font-bold text-amber-900 mb-1">Reise abschließen</h3>
            <p className="text-sm text-amber-700 mb-4">Gib der Reise einen Namen für die Historie:</p>
            <input
              type="text"
              value={closingName}
              onChange={e => setClosingName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleClose()}
              placeholder="z.B. Reise nach Mordor"
              className="w-full border border-amber-300 rounded px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-amber-400"
              autoFocus
              data-testid="reise-close-name-input"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowCloseModal(false)}
                className="px-4 py-2 text-sm rounded border border-amber-300 text-amber-700 hover:bg-amber-100"
              >
                Abbrechen
              </button>
              <button
                onClick={handleClose}
                disabled={saving}
                className="px-4 py-2 text-sm rounded bg-red-600 text-white hover:bg-red-700 font-semibold"
                data-testid="reise-close-confirm-btn"
              >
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
