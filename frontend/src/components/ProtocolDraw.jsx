import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Feather, Shuffle, X } from 'lucide-react';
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

  const start = async () => {
    setBusy(true);
    try {
      const r = await fetch(`${API}/api/sessions/${sessionId}/protocol-draw`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ drawnBy: sessionData?.role === 'dm' ? (sessionData?.dmName || 'Spielleiter') : (sessionData?.playerName || '') }),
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
          <p className="text-sm text-amber-800">Lost unter allen Online-Spielern aus, wer das Protokoll schreibt. Niemand wird zweimal hintereinander gezogen.</p>
          <Button onClick={start} disabled={busy || spinning} data-testid="protocol-draw-btn"
            className="w-full bg-red-700 hover:bg-red-800 text-white font-bold py-3 text-lg">
            <Shuffle className="w-5 h-5 mr-2" /> {spinning ? 'Lost aus...' : 'Protokollant auslosen'}
          </Button>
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
      <Feather className="w-3.5 h-3.5" /> {spinning ? 'Das Los entscheidet' : 'Protokoll schreibt'}
    </div>
    <div data-testid="protocol-draw-name"
      className={`mt-2 text-2xl font-bold ${spinning ? 'text-amber-600 blur-[0.5px] scale-95' : 'text-red-800 scale-100'} transition-transform duration-300`}
      style={{ fontFamily: 'Cinzel, serif' }}>
      {shown}
    </div>
    {!spinning && draw.drawnBy && <div className="mt-1 text-[11px] text-amber-700/70">ausgelost von {draw.drawnBy}</div>}
  </div>
);
