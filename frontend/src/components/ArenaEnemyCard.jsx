import React, { useState, useEffect } from 'react';

export default function ArenaEnemyCard({ enemy, isDM, onUpdate, onRemove }) {
  const [displayName, setDisplayName] = useState(enemy.displayName || enemy.name || '');
  const [ausdauer, setAusdauer] = useState(enemy.ausdauer || '');
  const [hassEntschlossenheit, setHassEntschlossenheit] = useState(enemy.hassEntschlossenheit || '');

  // Aktualisiere displayName wenn enemy.name sich ändert und displayName noch nicht gesetzt wurde
  useEffect(() => {
    if (!enemy.displayName && enemy.name) {
      setDisplayName(enemy.name);
    }
  }, [enemy.name, enemy.displayName]);

  const handleFieldChange = (field, value) => {
    const updated = { ...enemy };
    updated[field] = value;
    
    // Lokale State-Updates für schnelles Feedback
    if (field === 'displayName') setDisplayName(value);
    if (field === 'ausdauer') setAusdauer(value);
    if (field === 'hassEntschlossenheit') setHassEntschlossenheit(value);
    
    // Callback to parent
    onUpdate && onUpdate(updated);
  };

  return (
    <div className="relative p-3 rounded-lg border-2 border-amber-400 bg-gradient-to-br from-amber-50/95 to-amber-100/90 shadow hover:shadow-lg transition-all">
      {/* Header mit Anzeigename und Entfernen-Button */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex-1 min-w-0">
          {isDM ? (
            <input
              type="text"
              value={displayName}
              onChange={(e) => handleFieldChange('displayName', e.target.value)}
              className="text-base font-extrabold text-amber-900 bg-transparent border-b border-amber-300 focus:border-amber-500 outline-none w-full"
              placeholder="Anzeigename"
            />
          ) : (
            <h3 className="text-base font-extrabold text-amber-900 truncate">{displayName || enemy.name}</h3>
          )}
        </div>
        {isDM && onRemove && (
          <button
            onClick={() => onRemove(enemy.id)}
            className="flex-shrink-0 px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-semibold"
          >
            Entfernen
          </button>
        )}
      </div>

      {/* Original Name */}
      <div className="text-[10px] text-amber-600 mb-1">Name (laut Badge)</div>
      <div className="text-xs text-amber-800 font-medium mb-2">{enemy.name}</div>

      {/* Eigenschaften */}
      <div className="text-[10px] text-amber-600 mb-1">Eigenschaften</div>
      <div className="text-xs text-amber-700 italic mb-3">{enemy.eigenschaften}</div>

      {/* Attribute in kompakter Zeile */}
      <div className="flex gap-3 mb-3">
        {/* Ausdauer */}
        <div className="flex-1">
          <div className="text-[10px] text-amber-600 font-semibold mb-1">Ausdauer</div>
          {isDM ? (
            <input
              type="text"
              value={ausdauer}
              onChange={(e) => handleFieldChange('ausdauer', e.target.value)}
              className="w-full text-center text-lg font-bold text-amber-900 bg-white/50 border border-amber-300 focus:border-amber-500 rounded outline-none px-2 py-1"
              placeholder="0"
            />
          ) : (
            <div className="text-center text-lg font-bold text-amber-900 bg-white/50 border border-amber-300 rounded px-2 py-1">
              {ausdauer || enemy.ausdauer || '0'}
            </div>
          )}
        </div>

        {/* Hass/Entschlossenheit */}
        <div className="flex-1">
          <div className="text-[10px] text-amber-600 font-semibold mb-1 truncate">
            {enemy.hassEntschlossenheitType === 'Hass' ? 'Hass' : 'Entschlossenheit'}
          </div>
          {isDM ? (
            <input
              type="text"
              value={hassEntschlossenheit}
              onChange={(e) => handleFieldChange('hassEntschlossenheit', e.target.value)}
              className="w-full text-center text-lg font-bold text-amber-900 bg-white/50 border border-amber-300 focus:border-amber-500 rounded outline-none px-2 py-1"
              placeholder="0"
            />
          ) : (
            <div className="text-center text-lg font-bold text-amber-900 bg-white/50 border border-amber-300 rounded px-2 py-1">
              {hassEntschlossenheit || enemy.hassEntschlossenheit || '0'}
            </div>
          )}
        </div>
      </div>

      {/* Kampffähigkeiten */}
      <div>
        <div className="text-[10px] text-amber-600 font-semibold mb-1">Kampffähigkeiten</div>
        {isDM ? (
          <textarea
            value={enemy.kampffaehigkeiten || ''}
            onChange={(e) => handleFieldChange('kampffaehigkeiten', e.target.value)}
            className="w-full text-xs text-amber-900 bg-white/50 border border-amber-300 focus:border-amber-500 outline-none rounded p-2 resize-none"
            placeholder="Kampffähigkeiten..."
            rows={2}
          />
        ) : (
          <div className="text-xs text-amber-900 bg-white/50 border border-amber-300 rounded p-2 min-h-[3rem]">
            {enemy.kampffaehigkeiten || 'Keine'}
          </div>
        )}
      </div>
    </div>
  );
}
