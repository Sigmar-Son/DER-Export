import React from 'react';

/**
 * ArenaCombatGrid - Kampftabelle mit Positionen
 * Zeigt die 5-Spalten-Tabelle (Fernkampf, Defensiv, Bereitschaft, Offensiv, Gegner)
 */
const ArenaCombatGrid = ({
  arenaHostiles,
  arenaFriendlyNPCs,
  combatPositions,
  isDM,
  playerName,
  onAddHeroToPosition,
  onRemoveHeroFromPosition,
  onPlaceNPCAtPosition,
  onRemoveOwnHero,
  onSelectEnemy,
  onSelectPlayer,
  onRemoveFromArena,
  onOpenGegnerModal,
}) => {
  const PLACEHOLDER_ID = '__npc_placeholder__';
  
  // Zeilen: Entweder echte Gegner oder ein Platzhalter für NPCs
  const rows = arenaHostiles.length > 0 
    ? arenaHostiles 
    : (arenaFriendlyNPCs.length > 0 
        ? [{ id: PLACEHOLDER_ID, name: '', displayName: '', _placeholder: true }] 
        : []);

  return (
    <div className="bg-white/80 rounded-lg border border-amber-300/70 p-4 shadow-inner">
      {/* Elvischer Trennstrich über dem Header */}
      <div className="flex items-center justify-center gap-1 mb-3 text-amber-400/60 text-[10px] tracking-[0.3em] select-none">
        <span>◈</span><span className="flex-1 border-t border-amber-200" /><span>✦</span><span className="flex-1 border-t border-amber-200" /><span>◈</span>
      </div>
      
      {/* Table Header */}
      <div className="grid grid-cols-5 gap-2 mb-2 font-bold text-amber-900 text-center border-b border-amber-300/70 pb-2 text-sm">
        <div>Fernkampf</div>
        <div>Defensiv</div>
        <div>Bereitschaft</div>
        <div>Offensiv</div>
        <div>Gegner</div>
      </div>
      
      {/* Table Rows */}
      {rows.map((enemy) => (
        <div key={enemy.id} className="grid grid-cols-5 gap-2 mb-2 border-b border-amber-200 pb-2">
          {['fernkampf', 'defensiv', 'bereitschaft', 'offensiv'].map(position => (
            <div 
              key={position}
              onClick={() => !isDM && !enemy._placeholder && onAddHeroToPosition(enemy.id, position)}
              onDragOver={(e) => { if (isDM) { e.preventDefault(); e.currentTarget.classList.add('bg-emerald-100'); } }}
              onDragLeave={(e) => { e.currentTarget.classList.remove('bg-emerald-100'); }}
              onDrop={(e) => { 
                e.preventDefault(); 
                e.currentTarget.classList.remove('bg-emerald-100'); 
                const label = e.dataTransfer.getData('npcLabel'); 
                if (label) onPlaceNPCAtPosition(enemy.id, position, label); 
              }}
              className={`rounded p-2 min-h-[60px] flex flex-wrap gap-1 items-start border bg-amber-50 border-amber-200 transition-colors ${
                !isDM && !enemy._placeholder ? 'cursor-pointer hover:bg-amber-100 hover:border-amber-400' : ''
              }`}
              title={isDM ? 'NPC hierher ziehen' : 'Klicken um Position einzunehmen'}
              data-testid={`cell-${enemy.id}-${position}`}
            >
              {(combatPositions[enemy.id]?.[position] || []).map((hero, idx) => {
                const isNPC = hero.startsWith('[NPC]');
                const isOwnHero = hero === playerName;
                const canRemove = isDM || isOwnHero;
                
                return (
                  <div 
                    key={`hero-${hero}-${idx}`}
                    draggable={isNPC && isDM}
                    onDragStart={(e) => {
                      if (isNPC) {
                        e.dataTransfer.setData('npcLabel', hero);
                        e.dataTransfer.effectAllowed = 'move';
                      }
                    }}
                    className={`bg-emerald-100 border border-emerald-400 text-emerald-900 rounded px-2 py-1 text-xs font-semibold flex items-center gap-1 ${
                      isDM ? 'cursor-pointer hover:bg-emerald-200' : ''
                    } ${isNPC && isDM ? 'cursor-grab active:cursor-grabbing' : ''}`}
                    onClick={() => { if (isDM) onSelectPlayer(hero); }}
                  >
                    {hero}
                    {canRemove && (
                      <button 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          isDM ? onRemoveHeroFromPosition(enemy.id, position, hero) : onRemoveOwnHero(); 
                        }} 
                        className="text-red-600 hover:text-red-800 ml-1"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          
          {/* Gegner-Spalte */}
          {enemy._placeholder ? (
            <div className="bg-amber-50 border border-amber-200 border-dashed rounded p-2 min-h-[60px] flex items-center justify-center text-amber-400 text-xs italic">
              Kein Gegner
            </div>
          ) : (
            <div className="bg-amber-100 border border-amber-300 rounded p-2 min-h-[60px] flex items-center justify-between">
              <span 
                className={`font-bold text-amber-900 ${isDM ? 'cursor-pointer hover:text-amber-600 transition-colors' : ''}`}
                onClick={() => isDM && onSelectEnemy(enemy)}
                title={isDM ? 'Klick um Gegner-Details zu sehen' : ''}
              >
                {enemy.displayName || enemy.name}
              </span>
              {isDM && (
                <button 
                  onClick={() => onRemoveFromArena(enemy.id)}
                  className="text-red-600 hover:text-red-800 font-bold text-lg"
                  title="Gegner entfernen"
                >
                  ×
                </button>
              )}
            </div>
          )}
        </div>
      ))}
      
      {/* Plus-Zeile für DM */}
      {isDM && (
        <div className="grid grid-cols-5 gap-2 mt-4">
          <div className="col-span-4"></div>
          <div className="flex justify-center">
            <button
              onClick={onOpenGegnerModal}
              className="w-10 h-10 rounded-full bg-red-700 hover:bg-red-800 text-white flex items-center justify-center text-2xl font-bold"
              title="Gegner hinzufügen"
              data-testid="add-enemy-btn"
            >
              +
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ArenaCombatGrid;
