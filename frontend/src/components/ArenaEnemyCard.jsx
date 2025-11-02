import React, { useState, useEffect } from 'react';
import { X, Eye } from 'lucide-react';

export default function ArenaEnemyCard({ enemy, isDM, onUpdate, onRemove, onViewOriginal }) {
  const [displayName, setDisplayName] = useState(enemy.displayName || '');
  const [ausdauer, setAusdauer] = useState(enemy.ausdauer || '');
  const [hassEntschlossenheit, setHassEntschlossenheit] = useState(enemy.hassEntschlossenheit || '');

  // Aktualisiere nur wenn enemy.displayName sich ändert
  useEffect(() => {
    if (enemy.displayName) {
      setDisplayName(enemy.displayName);
    }
  }, [enemy.displayName]);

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
    <div className="relative p-2 rounded-lg border-2 border-amber-400 bg-gradient-to-br from-amber-50/95 to-amber-100/90 shadow hover:shadow-lg transition-all">
      {isDM ? (
        <>
          {/* DM-Ansicht: Vollständiges editierbares Badge */}
          {/* Header mit Icon, Anzeigename [Klassifizierung] und Kreuz-Icon */}
          <div className="flex items-start justify-between gap-1 mb-1">
            <div className="flex items-center gap-1 flex-1 min-w-0">
              {/* Mordor-Auge Icon */}
              <button
                onClick={() => onViewOriginal && onViewOriginal(enemy)}
                className="flex-shrink-0 p-0.5 hover:bg-amber-200 rounded transition-colors"
                title="Original-Badge anzeigen"
              >
                <Eye className="w-3 h-3 text-red-600 hover:text-red-800" />
              </button>
              
              {/* Anzeigename und Klassifizierung */}
              <div className="flex items-baseline gap-1 flex-1 min-w-0">
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => handleFieldChange('displayName', e.target.value)}
                  className="text-sm font-extrabold text-amber-900 bg-transparent border-b border-amber-300 focus:border-amber-500 outline-none"
                  placeholder="Anzeigename"
                  style={{ minWidth: '80px', flexShrink: 1 }}
                />
                {enemy.klassifizierung && (
                  <span className="text-xs text-amber-600 whitespace-nowrap">
                    [{enemy.klassifizierung}]
                  </span>
                )}
              </div>
            </div>
            
            {onRemove && (
              <button
                onClick={() => onRemove(enemy.id)}
                className="flex-shrink-0 p-0.5 hover:bg-amber-200 rounded transition-colors"
                title="Aus Arena entfernen"
              >
                <X className="w-3 h-3 text-amber-600 hover:text-amber-900" />
              </button>
            )}
          </div>

          {/* Nur Eigenschaften */}
          <div className="mb-2 text-[10px] text-amber-700 italic">
            {enemy.eigenschaften}
          </div>

          {/* Attribute in kompakter Zeile */}
          <div className="flex gap-2 mb-2">
            {/* Ausdauer */}
            <div className="flex-1">
              <div className="text-[8px] text-amber-600 font-semibold mb-0.5">Ausdauer</div>
              <input
                type="text"
                value={ausdauer}
                onChange={(e) => handleFieldChange('ausdauer', e.target.value)}
                className="w-full text-center text-sm font-bold text-amber-900 bg-white/50 border border-amber-300 focus:border-amber-500 rounded outline-none px-1 py-0.5"
                placeholder="0"
              />
            </div>

            {/* Hass/Entschlossenheit */}
            <div className="flex-1">
              <div className="text-[8px] text-amber-600 font-semibold mb-0.5 truncate">
                {enemy.hassEntschlossenheitType === 'Hass' ? 'Hass' : 'Entschlossenheit'}
              </div>
              <input
                type="text"
                value={hassEntschlossenheit}
                onChange={(e) => handleFieldChange('hassEntschlossenheit', e.target.value)}
                className="w-full text-center text-sm font-bold text-amber-900 bg-white/50 border border-amber-300 focus:border-amber-500 rounded outline-none px-1 py-0.5"
                placeholder="0"
              />
            </div>
          </div>

          {/* Kampffähigkeiten */}
          <div>
            <div className="text-[8px] text-amber-600 font-semibold mb-0.5">Kampffähigkeiten</div>
            <textarea
              value={enemy.kampffaehigkeiten || ''}
              onChange={(e) => handleFieldChange('kampffaehigkeiten', e.target.value)}
              className="w-full text-[10px] text-amber-900 bg-white/50 border border-amber-300 focus:border-amber-500 outline-none rounded p-1 resize-none"
              placeholder="Kampffähigkeiten..."
              rows={2}
            />
          </div>
        </>
      ) : (
        <>
          {/* Spieler-Ansicht: Nur Anzeigename und Name (ohne Doppelung) */}
          <div className="text-center py-3">
            {displayName && displayName !== enemy.name ? (
              <>
                {/* Anzeigename (wenn unterschiedlich) */}
                <div className="text-base font-extrabold text-amber-900 mb-1">{displayName}</div>
                {/* Name laut Badge */}
                <div className="text-xs text-amber-700">{enemy.name}</div>
              </>
            ) : (
              <>
                {/* Nur Name laut Badge (wenn gleich oder kein Anzeigename) */}
                <div className="text-base font-extrabold text-amber-900">{enemy.name}</div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
