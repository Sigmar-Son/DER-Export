import React from 'react';

/**
 * Kompakter Charakterbogen für Arena
 * Zeigt nur kampfrelevante Blöcke aus dem Original-Charakterbogen
 */
const ArenaCharacterStats = ({ sessionId, playerId, readOnly = false }) => {
  
  return (
    <div className="bg-amber-50 border-2 border-amber-300 rounded-lg p-4">
      <h3 className="font-bold text-amber-900 mb-3">Kampf-Statistiken</h3>
      
      <div className="relative">
        {/* Original-Charakterbogen-Hintergrund als Basis */}
        {/* Wir zeigen die ausgeschnittenen Bereiche als Vorschau */}
        
        <div className="grid grid-cols-2 gap-3">
          {/* Block 1: Kraft */}
          <div className="border-2 border-red-400 rounded p-2 bg-amber-50/50">
            <div className="font-bold text-xs text-red-700 mb-1">KRAFT BLOCK</div>
            <div className="bg-white/60 h-20 flex items-center justify-center text-xs text-gray-500">
              Hintergrund-Ausschnitt: Kraft (Strength Rating, Strength TN, Endurance)
            </div>
          </div>
          
          {/* Block 2: Kampffähigkeiten */}
          <div className="border-2 border-red-400 rounded p-2 bg-amber-50/50">
            <div className="font-bold text-xs text-red-700 mb-1">KAMPFFÄHIGKEIT BLOCK</div>
            <div className="bg-white/60 h-20 flex items-center justify-center text-xs text-gray-500">
              Hintergrund-Ausschnitt: Äxte, Bögen, Schwerter, Speere
            </div>
          </div>
          
          {/* Block 3: Kriegswerkzeug */}
          <div className="border-2 border-red-400 rounded p-2 bg-amber-50/50">
            <div className="font-bold text-xs text-red-700 mb-1">KRIEGSWERKZEUG BLOCK</div>
            <div className="bg-white/60 h-24 flex items-center justify-center text-xs text-gray-500">
              Hintergrund-Ausschnitt: War Gear (Schaden, Verletzung, Belastung)
            </div>
          </div>
          
          {/* Block 4: Rüstung */}
          <div className="border-2 border-red-400 rounded p-2 bg-amber-50/50">
            <div className="font-bold text-xs text-red-700 mb-1">RÜSTUNG BLOCK</div>
            <div className="bg-white/60 h-24 flex items-center justify-center text-xs text-gray-500">
              Hintergrund-Ausschnitt: Armour (Schutz, Helm, Schild, Parade)
            </div>
          </div>
          
          {/* Block 5: Derzeitige Ausdauer */}
          <div className="border-2 border-red-400 rounded p-2 bg-amber-50/50">
            <div className="font-bold text-xs text-red-700 mb-1">AUSDAUER BLOCK</div>
            <div className="bg-white/60 h-20 flex items-center justify-center text-xs text-gray-500">
              Hintergrund-Ausschnitt: Current Endurance, Belastung, Erschöpfung
            </div>
          </div>
          
          {/* Block 6: Zustände */}
          <div className="border-2 border-red-400 rounded p-2 bg-amber-50/50">
            <div className="font-bold text-xs text-red-700 mb-1">ZUSTÄNDE BLOCK</div>
            <div className="bg-white/60 h-20 flex items-center justify-center text-xs text-gray-500">
              Hintergrund-Ausschnitt: Weary, Miserable, Wounded, Injury
            </div>
          </div>
        </div>
        
        <div className="mt-3 p-2 bg-blue-50 border border-blue-300 rounded text-xs text-blue-800">
          <strong>Vorschau-Modus:</strong> Dies ist das Grundgerüst. Die roten Rahmen zeigen,
          wo die ausgeschnittenen Original-Blöcke aus dem Charakterbogen eingefügt werden.
        </div>
      </div>
    </div>
  );
};

export default ArenaCharacterStats;
