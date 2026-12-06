import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Feather, Shuffle, X, BarChart3 } from 'lucide-react';
import { Button } from './ui/button';
import { sseManager } from '../services/diceService';
import { toast } from '../hooks/use-toast';

const API = process.env.REACT_APP_BACKEND_URL;
const SPIN_STEPS = 20;

const useDrawAnimation = (sessionId) => {
  const [draw, setDraw] = useState(null);
  const [shown, setShown] = useState('');
  const [spinning, setSpinning] = useState(false);
  const lastId = useRef(null);
  const timer = useRef(null);

  const play = useCallback((d) => {
    if (!d || d.drawId === lastId.current) return;
    lastId.current = d.drawId;
    clearTimeout(timer.current);
    setDraw(d);
    setSpinning(true);
    const names = d.candidates.length > 1 ? d.candidates : [...d.candidates, '…'];
    let step = 0;
    const tick = () => {
      if (step >= SPIN_STEPS) { setShown(d.winnerName); setSpinning(false); return; }
      setShown(names[(step + Math.floor(Math.random() * names.length)) % names.length]);
      step += 1;
      timer.current = setTimeout(tick, 60 + step * step * 0.5);
    };
    tick();
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    const unsub = sseManager.subscribe(sessionId, (evt) => { if (evt.type === 'protocol_draw') play(evt.data); });
    return () => { unsub(); clearTimeout(timer.current); };
  }, [sessionId, play]);

  return { draw, shown, spinning, play, clear: () => setDraw(null) };
};

export const ProtocolDraw = ({ sessionData, showButton }) => {
  const sessionId = sessionData?.sessionId;
  const { draw, shown, spinning, play, clear } = useDrawAnimation(sessionId);
  const [busy, setBusy] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const start = async () => {
    setBusy(true);
    try {
      const r = await fetch(`${API}/api/sessions/${sessionId}/protocol-draw`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: sessionData?.playerId, drawnBy: sessionData?.role === 'dm' ? (sessionData?.dmName || 'Spielleiter') : (sessionData?.playerName || '') }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.detail);
      play(d);
    } catch (e) {
      toast({ title: 'Auslosung nicht möglich', description: e.message || 'Unbekannter Fehler', variant: 'destructive' });
    }
    setBusy(false);
  };

  return (
    <>
      {showButton && (
        <div className="space-y-3">
          <p className="text-center text-lg font-bold text-amber-900" style={{ fontFamily: 'Cinzel, serif' }} data-testid="protocol-draw-question">
            Wer darf heute Protokoll schreiben?
          </p>
          <Button onClick={start} disabled={busy || spinning} data-testid="protocol-draw-btn"
            className="w-full bg-red-700 hover:bg-red-800 text-white font-bold py-3 text-lg">
            <Shuffle className="w-5 h-5 mr-2" /> {spinning ? 'Lost aus...' : 'Protokollant auslosen'}
          </Button>
          <button onClick={() => setShowStats(v => !v)} data-testid="protocol-stats-btn"
            className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded border border-amber-600/60 text-amber-800 text-sm hover:bg-amber-200/60 transition-colors">
            <BarChart3 className="w-4 h-4" /> {showStats ? 'Statistik ausblenden' : 'Statistik (letzte 30)'}
          </button>
          {showStats && <DrawStats sessionId={sessionId} refreshKey={draw?.drawId} />}
        </div>
      )}
      {draw && !showButton && <DrawResult draw={draw} shown={shown} spinning={spinning} onClose={clear} floating />}
      {draw && showButton && <DrawResult draw={draw} shown={shown} spinning={spinning} onClose={clear} />}
    </>
  );
};

const DrawResult = ({ draw, shown, spinning, onClose, floating }) => (
  <div data-testid="protocol-draw-result"
    className={`relative rounded-lg border-2 p-4 text-center transition-colors ${floating ? 'mb-4 shadow-xl' : 'mt-4'} ${
      spinning ? 'border-amber-400 bg-amber-50' : 'border-red-700 bg-gradient-to-b from-amber-100 to-amber-50'}`}>
    {!spinning && (
      <button onClick={onClose} className="absolute top-2 right-2 text-amber-700 hover:text-amber-900" aria-label="Schließen" data-testid="protocol-draw-close">
        <X className="w-4 h-4" />
      </button>
    )}
    <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700">
      <Feather className="w-3.5 h-3.5" /> {spinning ? 'Wer darf heute Protokoll schreiben?' : 'Das Los ist gefallen'}
    </div>
    <div data-testid="protocol-draw-name"
      className={`mt-2 text-2xl font-bold ${spinning ? 'text-amber-600 blur-[0.5px] scale-95' : 'text-red-800 scale-100'} transition-transform duration-300`}
      style={{ fontFamily: 'Cinzel, serif' }}>
      {shown}
    </div>
    {!spinning && (
      <p className="mt-2 text-sm italic text-amber-900" data-testid="protocol-draw-thanks">Danke, dass du heute das Protokoll schreibst.</p>
    )}
    {!spinning && draw.drawnBy && <div className="mt-1 text-[11px] text-amber-700/70">ausgelost von {draw.drawnBy}</div>}
  </div>
);

const DrawStats = ({ sessionId, refreshKey }) => {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    fetch(`${API}/api/sessions/${sessionId}/protocol-draw/stats`).then(r => r.json()).then(setStats).catch(() => setStats({ draws: [], counts: [] }));
  }, [sessionId, refreshKey]);
  if (!stats) return null;
  if (!stats.draws.length) return <p className="text-sm text-amber-700/70 italic text-center" data-testid="protocol-stats-empty">Noch keine Auslosungen.</p>;
  const max = stats.counts[0].count;
  return (
    <div className="rounded border border-amber-400 bg-amber-50/80 p-3 space-y-3" data-testid="protocol-stats">
      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Letzte {stats.draws.length} Auslosungen</div>
      <ul className="space-y-1.5">
        {stats.counts.map(c => (
          <li key={c.winnerId} className="text-sm text-amber-900" data-testid={`protocol-stats-count-${c.winnerId}`}>
            <div className="flex justify-between"><span className="font-semibold">{c.winnerName}</span><span className="tabular-nums">{c.count}×</span></div>
            <div className="h-1.5 rounded bg-amber-200"><div className="h-full rounded bg-red-700" style={{ width: `${(c.count / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
      <ol className="max-h-40 overflow-y-auto border-t border-amber-300 pt-2 space-y-0.5 text-xs text-amber-800" data-testid="protocol-stats-history">
        {stats.draws.map(d => (
          <li key={d.drawId} className="flex justify-between">
            <span>{d.winnerName}</span>
            <span className="text-amber-700/70 tabular-nums">{new Date(d.createdAt).toLocaleDateString('de-DE')}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};
