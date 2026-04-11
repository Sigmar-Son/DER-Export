import React from 'react';

/**
 * ArenaPhaseIndicator - Drei-Punkte-Ampel für Kampf-Phasen
 * Gelb (Vorbereitung) → Grün (Aktiv) → Rot (Archivieren)
 */
const ArenaPhaseIndicator = ({ 
  combatActive, 
  showCloseModal,
  isDM, 
  onStartCombat, 
  onEndCombat, 
  onOpenCloseModal 
}) => {
  return (
    <div className="flex items-center justify-center gap-0 mb-1">
      {/* Dekoratives Element links */}
      <span className="text-amber-300/70 text-xs mr-3 tracking-widest">✧</span>

      {/* Punkt 1 – Vorbereitung (gelb) */}
      <button
        onClick={isDM && combatActive ? onEndCombat : undefined}
        disabled={!isDM || !combatActive}
        title={isDM ? 'Vorbereitung' : ''}
        className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${
          !combatActive
            ? 'bg-yellow-400 border-yellow-600 shadow-[0_0_8px_2px_rgba(234,179,8,0.5)] scale-125'
            : 'bg-amber-100/60 border-amber-300/50'
        } ${isDM && combatActive ? 'cursor-pointer hover:scale-110' : 'cursor-default'}`}
        data-testid="phase-preparation"
      />

      {/* Verbindungslinie */}
      <div className="w-10 border-t border-amber-300/50 mx-1" />

      {/* Punkt 2 – Kampf aktiv (grün) */}
      <button
        onClick={isDM && !combatActive ? onStartCombat : undefined}
        disabled={!isDM || combatActive}
        title={isDM ? 'Kampf eröffnen' : ''}
        className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${
          combatActive
            ? 'bg-green-500 border-green-700 shadow-[0_0_8px_2px_rgba(34,197,94,0.5)] scale-125'
            : 'bg-amber-100/60 border-amber-300/50'
        } ${isDM && !combatActive ? 'cursor-pointer hover:scale-110' : 'cursor-default'}`}
        data-testid="phase-active"
      />

      {/* Verbindungslinie */}
      <div className="w-10 border-t border-amber-300/50 mx-1" />

      {/* Punkt 3 – Kampf beendet (rot) */}
      <button
        onClick={isDM && combatActive ? onOpenCloseModal : undefined}
        disabled={!isDM || !combatActive}
        title={isDM ? 'Kampf beenden & archivieren' : ''}
        className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${
          showCloseModal
            ? 'bg-red-500 border-red-700 shadow-[0_0_8px_2px_rgba(239,68,68,0.5)] scale-125'
            : 'bg-amber-100/60 border-amber-300/50'
        } ${isDM && combatActive ? 'cursor-pointer hover:bg-red-200 hover:border-red-400' : 'cursor-default'}`}
        data-testid="phase-archive"
      />

      {/* Dekoratives Element rechts */}
      <span className="text-amber-300/70 text-xs ml-3 tracking-widest">✧</span>
    </div>
  );
};

export default ArenaPhaseIndicator;
