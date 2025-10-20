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
    <div className="bg-gradient-to-br from-red-50 to-red-100 border-2 border-red-400 rounded-lg p-4 shadow-lg">
      {/* Header mit Anzeigename */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          {isDM ? (
            <input
              type="text"
              value={displayName}
              onChange={(e) => handleFieldChange('displayName', e.target.value)}
              className="text-2xl font-bold text-red-900 bg-transparent border-b-2 border-red-300 focus:border-red-500 outline-none w-full"
              placeholder="Anzeigename"
            />
          ) : (
            <h3 className="text-2xl font-bold text-red-900">{displayName || enemy.name}</h3>
          )}
        </div>
        {isDM && onRemove && (
          <button
            onClick={() => onRemove(enemy.id)}
            className="ml-3 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-sm font-semibold"
          >
            Entfernen
          </button>
        )}
      </div>

      {/* Original Name & Eigenschaften */}
      <div className="mb-3 p-3 bg-white/60 rounded border border-red-300">
        <div className="text-xs text-red-600 font-semibold mb-1">Name (laut Badge)</div>
        <div className="text-sm text-red-900 font-medium mb-2">{enemy.name}</div>
        
        <div className="text-xs text-red-600 font-semibold mb-1">Eigenschaften</div>
        <div className="text-sm text-red-800 italic">{enemy.eigenschaften}</div>
      </div>

      {/* Attribute Grid */}
      <div className="grid grid-cols-2 gap-3 mb-3">
        {/* Ausdauer */}
        <div className="bg-white/60 p-3 rounded border border-red-300">
          <div className="text-xs text-red-600 font-semibold mb-2">Ausdauer</div>
          {isDM ? (
            <input
              type="text"
              value={ausdauer}
              onChange={(e) => handleFieldChange('ausdauer', e.target.value)}
              className="text-2xl font-bold text-red-900 bg-transparent border-b border-red-300 focus:border-red-500 outline-none w-full text-center"
              placeholder="0"
            />
          ) : (
            <div className="text-2xl font-bold text-red-900 text-center">{ausdauer || enemy.ausdauer || '0'}</div>
          )}
        </div>

        {/* Hass/Entschlossenheit */}
        <div className="bg-white/60 p-3 rounded border border-red-300">
          <div className="text-xs text-red-600 font-semibold mb-2">
            {enemy.hassEntschlossenheitType === 'Hass' ? 'Hass' : 'Entschlossenheit'}
          </div>
          {isDM ? (
            <input
              type="text"
              value={hassEntschlossenheit}
              onChange={(e) => handleFieldChange('hassEntschlossenheit', e.target.value)}
              className="text-2xl font-bold text-red-900 bg-transparent border-b border-red-300 focus:border-red-500 outline-none w-full text-center"
              placeholder="0"
            />
          ) : (
            <div className="text-2xl font-bold text-red-900 text-center">
              {hassEntschlossenheit || enemy.hassEntschlossenheit || '0'}
            </div>
          )}
        </div>
      </div>

      {/* Kampffähigkeiten */}
      <div className="bg-white/60 p-3 rounded border border-red-300">
        <div className="text-xs text-red-600 font-semibold mb-2">Kampffähigkeiten</div>
        {isDM ? (
          <textarea
            value={enemy.kampffaehigkeiten || ''}
            onChange={(e) => handleFieldChange('kampffaehigkeiten', e.target.value)}
            className="text-sm text-red-900 bg-transparent border border-red-300 focus:border-red-500 outline-none w-full rounded p-2 resize-none"
            placeholder="Kampffähigkeiten eingeben..."
            rows={2}
          />
        ) : (
          <div className="text-sm text-red-900 whitespace-pre-wrap">
            {enemy.kampffaehigkeiten || 'Keine'}
          </div>
        )}
      </div>
    </div>
  );
}
