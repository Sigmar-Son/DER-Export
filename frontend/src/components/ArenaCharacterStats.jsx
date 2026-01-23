import React from 'react';

/**
 * Kompakter Charakterbogen für Arena
 * Zeigt nur kampfrelevante Blöcke aus dem Original-Charakterbogen
 */
const ArenaCharacterStats = ({ sessionId, playerId, readOnly = false }) => {
  
  return (
    <div className="bg-amber-50 border-2 border-amber-300 rounded-lg p-4">
      <h3 className="font-bold text-amber-900 mb-3">Kampf-Statistiken</h3>
      
      <div className="space-y-3">
        {/* Zeile 1: Kraft, Kriegswerkzeug, Ausdauer */}
        <div className="grid grid-cols-3 gap-3">
          {/* Block 1: Kraft */}
          <div className="relative border-2 border-amber-400 rounded overflow-hidden bg-white">
            <img 
              src="/images/arena-blocks/kraft.png" 
              alt="Kraft Block" 
              className="w-full h-auto"
            />
          </div>
          
          {/* Block 3: Kriegswerkzeug */}
          <div className="relative border-2 border-amber-400 rounded overflow-hidden bg-white">
            <img 
              src="/images/arena-blocks/kriegswerkzeug.png" 
              alt="Kriegswerkzeug Block" 
              className="w-full h-auto"
            />
          </div>
          
          {/* Block 5: Derzeitige Ausdauer */}
          <div className="relative border-2 border-amber-400 rounded overflow-hidden bg-white">
            <img 
              src="/images/arena-blocks/ausdauer.png" 
              alt="Ausdauer Block" 
              className="w-full h-auto"
            />
          </div>
        </div>
        
        {/* Zeile 2: Kampffähigkeiten, Rüstung, Zustände */}
        <div className="grid grid-cols-3 gap-3">
          {/* Block 2: Kampffähigkeiten */}
          <div className="relative border-2 border-amber-400 rounded overflow-hidden bg-white">
            <img 
              src="/images/arena-blocks/kampf.png" 
              alt="Kampffähigkeiten Block" 
              className="w-full h-auto"
            />
          </div>
          
          {/* Block 4: Rüstung */}
          <div className="relative border-2 border-amber-400 rounded overflow-hidden bg-white">
            <img 
              src="/images/arena-blocks/ruestung.png" 
              alt="Rüstung Block" 
              className="w-full h-auto"
            />
          </div>
          
          {/* Block 6: Zustände */}
          <div className="relative border-2 border-amber-400 rounded overflow-hidden bg-white">
            <img 
              src="/images/arena-blocks/zustaende.png" 
              alt="Zustände Block" 
              className="w-full h-auto"
            />
          </div>
        </div>
        
        <div className="mt-3 p-2 bg-blue-50 border border-blue-300 rounded text-xs text-blue-800">
          <strong>Vorschau:</strong> Ausgeschnittene Original-Blöcke aus dem Charakterbogen.
          Die Feldmappings werden im nächsten Schritt hinzugefügt.
        </div>
      </div>
    </div>
  );
};

export default ArenaCharacterStats;
