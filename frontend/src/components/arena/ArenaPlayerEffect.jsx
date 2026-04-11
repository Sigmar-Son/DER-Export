import React from 'react';

/**
 * ArenaPlayerEffect - Spezialeffekt-Anzeige basierend auf Kampfhaltung
 * Zeigt die Regeln für Fernkampf, Defensiv, Bereitschaft oder Offensiv
 */
const ArenaPlayerEffect = ({ 
  playerName, 
  combatPositions, 
  arenaEnemies,
  selectedPlayer = null, // Für DM-Ansicht: welcher Spieler ist ausgewählt
}) => {
  // Bestimme welchen Spieler wir anzeigen
  const targetPlayer = selectedPlayer || playerName;
  
  // Finde Position des Spielers
  let playerPosition = null;
  let enemyName = null;
  
  Object.keys(combatPositions).forEach(enemyId => {
    const positions = combatPositions[enemyId];
    if (positions.fernkampf?.includes(targetPlayer)) {
      playerPosition = 'fernkampf';
      enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
    } else if (positions.defensiv?.includes(targetPlayer)) {
      playerPosition = 'defensiv';
      enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
    } else if (positions.bereitschaft?.includes(targetPlayer)) {
      playerPosition = 'bereitschaft';
      enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
    } else if (positions.offensiv?.includes(targetPlayer)) {
      playerPosition = 'offensiv';
      enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
    }
  });
  
  if (!playerPosition) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-600 italic">
          {selectedPlayer 
            ? `${selectedPlayer} hat noch keine Position eingenommen.`
            : 'Du hast noch keine Position eingenommen.'}
        </p>
        {!selectedPlayer && (
          <p className="text-sm text-gray-500 mt-2">Klicke auf eine Zelle in der Tabelle, um eine Position zu wählen.</p>
        )}
      </div>
    );
  }
  
  // Effekt-Komponenten für jede Position
  const effects = {
    fernkampf: (
      <div className="bg-white/70 rounded-lg p-3 border-2 border-blue-400">
        <h4 className="font-bold text-blue-900 mb-2">🏹 KAMPFHALTUNG FERNKAMPF {!selectedPlayer && '(HINTEN)'}</h4>
        <p className="text-sm text-gray-600 mb-2">
          {selectedPlayer ? `Spieler: ${targetPlayer} | ` : ''}Gegen: <span className="font-bold">{enemyName}</span>
        </p>
        <p className="text-xs text-gray-700 mb-2 italic">Du bleibst dem Gedränge des Kampfes fern, um deine Widersacher aus der Ferne anzugreifen.</p>
        <ul className="text-xs text-gray-800 space-y-1 mb-2">
          <li>♦ Nur Fernkampfwaffen möglich</li>
          <li>♦ Nur Ziel von Fernkampfangriffen</li>
        </ul>
        <div className="bg-blue-50 p-2 rounded border border-blue-300 mt-2">
          <p className="font-semibold text-xs text-blue-900 mb-1">Kampfaufgabe: Schuss vorbereiten</p>
          <p className="text-xs text-gray-700"><strong>UNTERSUCHEN:</strong> Bei Erfolg (1W) zum nächsten Fernangriff + (1W) pro QS</p>
        </div>
      </div>
    ),
    defensiv: (
      <div className="bg-white/70 rounded-lg p-3 border-2 border-green-400">
        <h4 className="font-bold text-green-900 mb-2">🛡️ KAMPFHALTUNG DEFENSIV {!selectedPlayer && '(NAHKAMPF)'}</h4>
        <p className="text-sm text-gray-600 mb-2">
          {selectedPlayer ? `Spieler: ${targetPlayer} | ` : ''}Gegen: <span className="font-bold">{enemyName}</span>
        </p>
        <p className="text-xs text-gray-700 mb-2 italic">Du kämpfst zurückhaltend und versuchst, dich und andere zu schützen.</p>
        <ul className="text-xs text-gray-800 space-y-1 mb-2">
          <li>♦ Nahkampfangriffe gegen dich verlieren (1W)</li>
          <li>♦ Deine Angriffe verlieren (1W) pro Feind</li>
        </ul>
        <div className="bg-green-50 p-2 rounded border border-green-300 mt-2">
          <p className="font-semibold text-xs text-green-900 mb-1">Kampfaufgabe: Gefährten beschützen</p>
          <p className="text-xs text-gray-700"><strong>KRIEGSKUNST:</strong> Nächster Angriff gegen beschützten Helden verliert (1W) + (1W) pro QS</p>
        </div>
      </div>
    ),
    bereitschaft: (
      <div className="bg-white/70 rounded-lg p-3 border-2 border-yellow-400">
        <h4 className="font-bold text-yellow-900 mb-2">⚡ KAMPFHALTUNG BEREITSCHAFT {!selectedPlayer && '(NAHKAMPF)'}</h4>
        <p className="text-sm text-gray-600 mb-2">
          {selectedPlayer ? `Spieler: ${targetPlayer} | ` : ''}Gegen: <span className="font-bold">{enemyName}</span>
        </p>
        <p className="text-xs text-gray-700 mb-2 italic">Du kämpfst, ohne dich selbst zu schonen, achtest aber genau auf die Handlungen des Feindes.</p>
        <ul className="text-xs text-gray-800 space-y-1 mb-2">
          <li>♦ Keine Vor- oder Nachteile</li>
        </ul>
        <div className="bg-yellow-50 p-2 rounded border border-yellow-300 mt-2">
          <p className="font-semibold text-xs text-yellow-900 mb-1">Kampfaufgabe: Kameraden anspornen</p>
          <p className="text-xs text-gray-700"><strong>ERMUTIGEN:</strong> Offensiv-Helden erhalten (1W). QS 1: auch Bereitschaft. QS 2+: alle Nahkämpfer</p>
        </div>
      </div>
    ),
    offensiv: (
      <div className="bg-white/70 rounded-lg p-3 border-2 border-red-400">
        <h4 className="font-bold text-red-900 mb-2">⚔️ KAMPFHALTUNG OFFENSIV {!selectedPlayer && '(NAHKAMPF)'}</h4>
        <p className="text-sm text-gray-600 mb-2">
          {selectedPlayer ? `Spieler: ${targetPlayer} | ` : ''}Gegen: <span className="font-bold">{enemyName}</span>
        </p>
        <p className="text-xs text-gray-700 mb-2 italic">Du nutzt jede Gelegenheit für einen Angriff, auch wenn du dabei mit einem Gegenschlag rechnen musst.</p>
        <ul className="text-xs text-gray-800 space-y-1 mb-2">
          <li>♦ Deine Angriffswürfe erhalten (1W)</li>
          <li>♦ Nahkampfangriffe gegen dich erhalten (1W)</li>
        </ul>
        <div className="bg-red-50 p-2 rounded border border-red-300 mt-2">
          <p className="font-semibold text-xs text-red-900 mb-1">Kampfaufgabe: Feind einschüchtern</p>
          <p className="text-xs text-gray-700"><strong>BEEINDRUCKEN:</strong> Macht-1-Gegner Erschöpft. QS 1: auch Macht-2. QS 2+: alle Gegner</p>
        </div>
      </div>
    ),
  };
  
  return effects[playerPosition] || null;
};

export default ArenaPlayerEffect;
