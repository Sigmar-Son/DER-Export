import React, { useState, useEffect } from 'react';
import { Scroll } from 'lucide-react';

/**
 * ReiseEreignisse - Event system with W6/W12 dice rolls
 * Handles terrain modifiers and event completion
 * Würfel-Status wird über SSE synchronisiert
 */

const GELAENDE_OPTIONEN = [
  { id: 'grenzland', name: 'Grenzland', type: 'bevorzugt' },
  { id: 'wildesland', name: 'Das Wilde Land', type: 'normal' },
  { id: 'dunklesland', name: 'Das Dunkle Land', type: 'benachteiligt' },
];

const ReiseEreignisse = ({ ereignisse, onAddEreignis, onCompleteEreignis, isDM, currentDay, currentRoll, onUpdateCurrentRoll }) => {
  // Lokaler Rolling-State für Animation
  const [isRolling, setIsRolling] = useState(false);
  const [isRollingW12, setIsRollingW12] = useState(false);
  const [selectedGelaende, setSelectedGelaende] = useState('wildesland');
  const [showEreignisBox, setShowEreignisBox] = useState(false);
  
  // Synchronisierte Würfel-Werte aus currentRoll (kommt vom Parent via SSE)
  const lastRoll = currentRoll?.w6 ?? null;
  const lastRollW12 = currentRoll?.w12 ?? null;
  const secondRollW12 = currentRoll?.w12Second ?? null;
  const lastRollType = currentRoll?.rollType ?? 'normal';
  
  // Zeige Ereignis-Box automatisch wenn DM würfelt
  useEffect(() => {
    if (currentRoll?.w6 !== undefined || currentRoll?.w12 !== undefined) {
      setShowEreignisBox(true);
    }
  }, [currentRoll]);

  const getRollenErgebnis = (roll) => {
    if (roll <= 2) return { rolle: 'Kundschafter', aktion: 'Erkunden' };
    if (roll <= 4) return { rolle: 'Späher', aktion: 'Wahrnehmung' };
    return { rolle: 'Jäger', aktion: 'Jagen' };
  };

  const getReiseEreignis = (roll) => {
    if (roll === 0) return 'Schreckliches Unglück';
    if (roll === 1) return 'Verzweifelung';
    if (roll <= 3) return 'Schlechte Entscheidung';
    if (roll <= 7) return 'Missgeschick';
    if (roll <= 9) return 'Abkürzung';
    if (roll === 10) return 'Zufallsbegegnung';
    return 'Erfreulicher Anblick';
  };

  const getReiseBeschreibung = (roll) => {
    if (roll === 0) return {
      text: 'Etwas ist derart schlecht gelaufen, dass die Gemeinschaft sich müde dahinschleppt und das Ziel des Ereignisses Gefahr läuft, schweren Schaden zu erleiden.',
      zitat: '„Nur langsam kamen sie voran und mussten sich bald sehr anstrengen..."'
    };
    if (roll === 1) return {
      text: 'Die Gemeinschaft hatte das Unglück, in etwas schrecklich Quälendes hineinzugeraten.',
      zitat: '„Die Sonne, ein blasses und wässriges Gelb, schimmerte durch den Nebelschleier..."'
    };
    if (roll <= 3) return {
      text: 'Das misslungene Ereignis brachte dem Ziel viel Leid oder Enttäuschung ein.',
      zitat: '„Ihr überlasst die Wahl einem schlechten Entscheider", sagte Aragorn.'
    };
    if (roll <= 7) return {
      text: 'Irgendeine Widrigkeit hat dafür gesorgt, dass die Gemeinschaft langsamer wird.',
      zitat: '„Ein Seil!", murmelte er. „Kein Seil! Und erst gestern Abend hast du dir gesagt..."'
    };
    if (roll <= 9) return {
      text: 'Gelingt dem Ziel der Wurf, so kommt die Gemeinschaft schneller voran.',
      zitat: '„Wir könnten ein Viertel der Entfernung sparen, wenn wir von hier aus schnurgerade laufen."'
    };
    if (roll === 10) return {
      text: 'Die Helden begegnen jemandem, der ihnen unter den gegebenen Umständen von Nutzen ist.',
      zitat: '„Aber das ist verhütet worden – weil ich an einem Frühlingsabend Thorin Eichenschild in Bree traf."'
    };
    return {
      text: 'Der Spielleiter beschreibt, wie die Gemeinschaft Zeuge einer außergewöhnlichen Begebenheit wurde.',
      zitat: '„Komm mit mir Frodo!", rief der Zwerg. „Du sollst nicht weitergehen, ohne Kheled-zâram gesehen zu haben."'
    };
  };

  const rollW6 = () => {
    if (!isDM) return;
    setIsRolling(true);
    
    let count = 0;
    const interval = setInterval(() => {
      count++;
      if (count >= 8) {
        clearInterval(interval);
        const finalResult = Math.floor(Math.random() * 6) + 1;
        setIsRolling(false);
        
        // Synchronisiere den Würfel-Status für alle Clients
        onUpdateCurrentRoll({
          ...currentRoll,
          w6: finalResult,
        });
      }
    }, 80);
  };

  const rollW12 = () => {
    if (!isDM) return;
    setIsRollingW12(true);
    
    const gelaende = GELAENDE_OPTIONEN.find(g => g.id === selectedGelaende);
    const rollType = gelaende?.type || 'normal';
    
    let count = 0;
    const interval = setInterval(() => {
      count++;
      if (count >= 8) {
        clearInterval(interval);
        
        let finalResult;
        let otherRoll = null;
        
        if (rollType === 'bevorzugt') {
          const roll1 = Math.floor(Math.random() * 12);
          const roll2 = Math.floor(Math.random() * 12);
          finalResult = Math.max(roll1, roll2);
          otherRoll = Math.min(roll1, roll2);
        } else if (rollType === 'benachteiligt') {
          const roll1 = Math.floor(Math.random() * 12);
          const roll2 = Math.floor(Math.random() * 12);
          finalResult = Math.min(roll1, roll2);
          otherRoll = Math.max(roll1, roll2);
        } else {
          finalResult = Math.floor(Math.random() * 12);
        }
        
        setIsRollingW12(false);
        
        // Synchronisiere den Würfel-Status für alle Clients
        onUpdateCurrentRoll({
          ...currentRoll,
          w12: finalResult,
          w12Second: otherRoll,
          rollType: rollType,
          gelaende: selectedGelaende,
        });
      }
    }, 80);
  };

  const rollenErgebnis = lastRoll ? getRollenErgebnis(lastRoll) : null;
  const reiseEreignis = lastRollW12 !== null ? getReiseEreignis(lastRollW12) : null;
  const reiseBeschreibung = lastRollW12 !== null ? getReiseBeschreibung(lastRollW12) : null;

  const handleCompleteEreignis = () => {
    if (!isDM || lastRollW12 === null || !reiseEreignis) return;
    
    const completedEvent = {
      id: Date.now().toString(),
      day: currentDay,
      ereignis: reiseEreignis,
      roll: lastRollW12,
      verantwortlich: rollenErgebnis?.rolle || null,
      w6Roll: lastRoll,
      createdAt: new Date().toISOString()
    };
    
    onCompleteEreignis(completedEvent);
    // Setze currentRoll zurück (synchronisiert für alle)
    onUpdateCurrentRoll(null);
    setShowEreignisBox(false);
  };

  const completedEreignisse = (ereignisse || []).filter(e => e.day !== undefined);

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {isDM && !showEreignisBox && (
        <div className="flex justify-center">
          <button
            onClick={() => setShowEreignisBox(true)}
            className="px-4 py-2 text-sm rounded-lg border border-amber-400 bg-amber-100 text-amber-700 
              hover:bg-amber-200 hover:border-amber-500 transition-colors font-medium flex items-center gap-2"
          >
            <Scroll className="w-4 h-4" />
            Neues Ereignis
          </button>
        </div>
      )}

      {showEreignisBox && (
        <div className="border-2 border-amber-300 rounded-xl bg-gradient-to-b from-amber-50/50 to-white/50 p-4 relative">
          <button
            onClick={() => {
              setShowEreignisBox(false);
              // Setze currentRoll zurück wenn der DM abbricht
              if (isDM) onUpdateCurrentRoll(null);
            }}
            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-amber-100 hover:bg-amber-200 
              flex items-center justify-center text-amber-600 hover:text-amber-800 transition-colors"
            title="Schließen"
          >
            ×
          </button>

          <div className="flex justify-center gap-4 mb-4">
            {/* W6 Box */}
            <div className="relative bg-amber-50/50 border border-amber-200 rounded-lg p-4 w-[200px]">
              {isDM && (
                <button
                  onClick={rollW6}
                  disabled={isRolling}
                  className={`absolute -top-2 -right-2 w-8 h-8 rounded border border-amber-400 bg-amber-100
                    flex items-center justify-center text-xs font-bold text-amber-700
                    hover:bg-amber-200 hover:border-amber-500 active:scale-95 transition-all shadow-sm
                    ${isRolling ? 'animate-pulse' : ''}`}
                  title="W6 würfeln"
                >
                  W6
                </button>
              )}

              <div className="mb-3">
                <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Wurf</h4>
                <div className={`w-10 h-10 flex items-center justify-center text-lg font-bold rounded border
                  border-amber-300 bg-white/80 text-amber-800 ${isRolling ? 'animate-bounce' : ''}`}>
                  {lastRoll || '–'}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Verantwortlich</h4>
                {rollenErgebnis ? (
                  <div className="px-3 py-2 rounded border border-amber-200 bg-white/60">
                    <div className="font-semibold text-amber-900">{rollenErgebnis.rolle}</div>
                    <div className="text-sm text-amber-600">{rollenErgebnis.aktion}</div>
                  </div>
                ) : (
                  <div className="px-3 py-2 rounded border border-amber-200 bg-white/60 text-amber-400 italic text-sm">–</div>
                )}
              </div>
            </div>

            {/* W12 Box */}
            <div className="relative bg-amber-50/50 border border-amber-200 rounded-lg p-4 w-[200px]">
              {isDM && (
                <button
                  onClick={rollW12}
                  disabled={isRollingW12}
                  className={`absolute -top-2 -right-2 w-8 h-8 rounded border border-amber-400 bg-amber-100
                    flex items-center justify-center text-xs font-bold text-amber-700
                    hover:bg-amber-200 hover:border-amber-500 active:scale-95 transition-all shadow-sm
                    ${isRollingW12 ? 'animate-pulse' : ''}`}
                  title="W12 würfeln (0-11)"
                >
                  W12
                </button>
              )}

              {isDM && (
                <div className="mb-3">
                  <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Gelände</h4>
                  <div className="flex flex-col gap-1">
                    {GELAENDE_OPTIONEN.map(opt => (
                      <label 
                        key={opt.id}
                        className={`flex items-center gap-2 px-2 py-1 rounded cursor-pointer text-xs transition-colors
                          ${selectedGelaende === opt.id ? 'bg-amber-200 text-amber-900' : 'hover:bg-amber-100 text-amber-700'}`}
                      >
                        <input
                          type="radio"
                          name="gelaende"
                          value={opt.id}
                          checked={selectedGelaende === opt.id}
                          onChange={(e) => setSelectedGelaende(e.target.value)}
                          className="accent-amber-600"
                        />
                        <span>{opt.name}</span>
                        <span className="text-amber-500 text-[10px]">
                          {opt.type === 'bevorzugt' && '(↑)'}
                          {opt.type === 'benachteiligt' && '(↓)'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="mb-3">
                <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Wurf</h4>
                <div className="flex items-center gap-2">
                  <div className={`w-10 h-10 flex items-center justify-center text-lg font-bold rounded border
                    border-amber-300 bg-white/80 text-amber-800 ${isRollingW12 ? 'animate-bounce' : ''}`}>
                    {lastRollW12 !== null ? lastRollW12 : '–'}
                  </div>
                  
                  {secondRollW12 !== null && lastRollType !== 'normal' && (
                    <div className="w-10 h-10 flex items-center justify-center text-lg font-bold rounded border
                      border-red-300 bg-red-50/50 text-red-500" title="Nicht gewerteter Wurf">
                      {secondRollW12}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Ereignis</h4>
                {reiseEreignis ? (
                  <div className="px-3 py-2 rounded border border-amber-200 bg-white/60">
                    <div className="font-semibold text-amber-900 text-sm">{reiseEreignis}</div>
                  </div>
                ) : (
                  <div className="px-3 py-2 rounded border border-amber-200 bg-white/60 text-amber-400 italic text-sm">–</div>
                )}
              </div>
            </div>
          </div>

          {reiseBeschreibung && (
            <div className="bg-amber-50/30 border border-amber-100 rounded-lg p-4 mb-4">
              {reiseBeschreibung.text && (
                <p className="text-sm text-amber-700 leading-relaxed mb-3">{reiseBeschreibung.text}</p>
              )}
              {reiseBeschreibung.zitat && (
                <p className="text-sm text-amber-600 italic leading-relaxed border-l-2 border-amber-300 pl-3">
                  {reiseBeschreibung.zitat}
                </p>
              )}
            </div>
          )}

          {isDM && reiseEreignis && (
            <div className="flex justify-center">
              <button
                onClick={handleCompleteEreignis}
                className="px-4 py-2 text-sm rounded-lg border border-green-400 bg-green-100 text-green-700 
                  hover:bg-green-200 hover:border-green-500 transition-colors font-medium"
              >
                Ereignis abschließen (Tag {currentDay})
              </button>
            </div>
          )}
        </div>
      )}

      {completedEreignisse.length > 0 && (
        <div className="border border-amber-200 rounded-lg bg-amber-50/30 p-3">
          <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Abgeschlossene Ereignisse</h4>
          <div className="space-y-1 max-h-[140px] overflow-y-auto">
            {completedEreignisse.map((e) => (
              <div key={e.id} className="text-sm text-amber-800 px-2 py-1 bg-white/50 rounded">
                <span className="font-medium">Tag {e.day}</span> – {e.ereignis}
                {e.verantwortlich && <span className="text-amber-500 text-xs ml-2">({e.verantwortlich})</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ReiseEreignisse;
