import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import EnemyBadge from './EnemyBadge';

export default function ArenaEnemyCard({ enemy, isDM, onUpdate, onRemove }) {
  const [displayName, setDisplayName] = useState(enemy.displayName || enemy.name || '');
  const [ausdauer, setAusdauer] = useState(enemy.ausdauer || '');
  const [hassEntschlossenheit, setHassEntschlossenheit] = useState(enemy.hassEntschlossenheit || '');
  const [showOriginal, setShowOriginal] = useState(false);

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
    <div className="relative p-2 rounded-lg border-2 border-amber-400 bg-gradient-to-br from-amber-50/95 to-amber-100/90 shadow hover:shadow-lg transition-all">
      {/* Header mit Anzeigename und Kreuz-Icon */}
      <div className="flex items-start justify-between gap-1 mb-1">
        <div className="flex-1 min-w-0">
          {isDM ? (
            <input
              type="text"
              value={displayName}
              onChange={(e) => handleFieldChange('displayName', e.target.value)}
              className="text-sm font-extrabold text-amber-900 bg-transparent border-b border-amber-300 focus:border-amber-500 outline-none w-full"
              placeholder="Anzeigename"
            />
          ) : (
            <h3 className="text-sm font-extrabold text-amber-900 truncate">{displayName || enemy.name}</h3>
          )}
        </div>
        {isDM && onRemove && (
          <button
            onClick={() => onRemove(enemy.id)}
            className="flex-shrink-0 p-0.5 hover:bg-amber-200 rounded transition-colors"
            title="Aus Arena entfernen"
          >
            <X className="w-3 h-3 text-amber-600 hover:text-amber-900" />
          </button>
        )}
      </div>

      {/* Name und Eigenschaften nebeneinander ohne Labels */}
      <div className="flex gap-1 mb-2 text-[10px] text-amber-700">
        <div 
          className="font-medium truncate cursor-pointer hover:text-amber-900 hover:underline" 
          onClick={() => setShowOriginal(true)}
          title="Original-Badge anzeigen"
        >
          {enemy.name}
        </div>
        <div className="italic truncate">{enemy.eigenschaften}</div>
      </div>

      {/* Modal für Original-Badge */}
      {showOriginal && (
        <div 
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowOriginal(false)}
        >
          <div 
            className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-amber-900">Original-Badge aus Bibliothek</h3>
              <button
                onClick={() => setShowOriginal(false)}
                className="p-1 hover:bg-gray-200 rounded"
              >
                <X className="w-5 h-5 text-gray-600" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto">
              {/* Zeige Original-Badge-Daten immer vollständig aufgeklappt */}
              <div className="relative p-2 rounded-lg border-2 border-amber-400 bg-gradient-to-br from-amber-50/95 to-amber-100/90 shadow">
                {/* Name */}
                <div className="text-amber-900 font-extrabold leading-tight text-sm mb-1">{enemy.name}</div>
                
                {/* Eigenschaften */}
                <div className="text-amber-700 text-xs mb-2 italic">{enemy.eigenschaften}</div>
                
                {/* Attributsstufe */}
                <div className="mb-2">
                  <div className="text-[10px] text-amber-600 font-semibold">Attributsstufe</div>
                  <div className="text-sm text-amber-900 font-bold">{enemy.attributsstufe || '-'}</div>
                </div>
                
                {/* Ausdauer */}
                <div className="mb-2">
                  <div className="text-[10px] text-amber-600 font-semibold">Ausdauer</div>
                  <div className="text-sm text-amber-900 font-bold">{enemy.ausdauer || '-'}</div>
                </div>
                
                {/* Macht */}
                <div className="mb-2">
                  <div className="text-[10px] text-amber-600 font-semibold">Macht</div>
                  <div className="text-sm text-amber-900 font-bold">{enemy.macht || '-'}</div>
                </div>
                
                {/* Hass/Entschlossenheit */}
                <div className="mb-2">
                  <div className="text-[10px] text-amber-600 font-semibold">
                    {enemy.hassEntschlossenheitType === 'Hass' ? 'Hass' : 'Entschlossenheit'}
                  </div>
                  <div className="text-sm text-amber-900 font-bold">{enemy.hassEntschlossenheit || '-'}</div>
                </div>
                
                {/* Parade */}
                <div className="mb-2">
                  <div className="text-[10px] text-amber-600 font-semibold">Parade</div>
                  <div className="text-sm text-amber-900 font-bold">{enemy.parade || '-'}</div>
                </div>
                
                {/* Rüstung */}
                <div className="mb-2">
                  <div className="text-[10px] text-amber-600 font-semibold">Rüstung</div>
                  <div className="text-sm text-amber-900 font-bold">{enemy.ruestung || '-'}</div>
                </div>
                
                {/* Kampffähigkeiten */}
                <div className="mb-2">
                  <div className="text-[10px] text-amber-600 font-semibold">Kampffähigkeiten</div>
                  <div className="text-xs text-amber-900 whitespace-pre-wrap">{enemy.kampffaehigkeiten || '-'}</div>
                </div>
                
                {/* Grausame Fähigkeiten */}
                <div>
                  <div className="text-[10px] text-amber-600 font-semibold">Grausame Fähigkeiten</div>
                  <div className="text-xs text-amber-900 whitespace-pre-wrap">{enemy.grausameFaehigkeiten || '-'}</div>
                </div>
              </div>
            </div>
            <div className="mt-4 text-xs text-gray-600 italic text-center">
              Änderungen in der Arena werden nicht in die Bibliothek übernommen
            </div>
          </div>
        </div>
      )}

      {/* Attribute in kompakter Zeile */}
      <div className="flex gap-2 mb-2">
        {/* Ausdauer */}
        <div className="flex-1">
          <div className="text-[8px] text-amber-600 font-semibold mb-0.5">Ausdauer</div>
          {isDM ? (
            <input
              type="text"
              value={ausdauer}
              onChange={(e) => handleFieldChange('ausdauer', e.target.value)}
              className="w-full text-center text-sm font-bold text-amber-900 bg-white/50 border border-amber-300 focus:border-amber-500 rounded outline-none px-1 py-0.5"
              placeholder="0"
            />
          ) : (
            <div className="text-center text-sm font-bold text-amber-900 bg-white/50 border border-amber-300 rounded px-1 py-0.5">
              {ausdauer || enemy.ausdauer || '0'}
            </div>
          )}
        </div>

        {/* Hass/Entschlossenheit */}
        <div className="flex-1">
          <div className="text-[8px] text-amber-600 font-semibold mb-0.5 truncate">
            {enemy.hassEntschlossenheitType === 'Hass' ? 'Hass' : 'Entschlossenheit'}
          </div>
          {isDM ? (
            <input
              type="text"
              value={hassEntschlossenheit}
              onChange={(e) => handleFieldChange('hassEntschlossenheit', e.target.value)}
              className="w-full text-center text-sm font-bold text-amber-900 bg-white/50 border border-amber-300 focus:border-amber-500 rounded outline-none px-1 py-0.5"
              placeholder="0"
            />
          ) : (
            <div className="text-center text-sm font-bold text-amber-900 bg-white/50 border border-amber-300 rounded px-1 py-0.5">
              {hassEntschlossenheit || enemy.hassEntschlossenheit || '0'}
            </div>
          )}
        </div>
      </div>

      {/* Kampffähigkeiten */}
      <div>
        <div className="text-[8px] text-amber-600 font-semibold mb-0.5">Kampffähigkeiten</div>
        {isDM ? (
          <textarea
            value={enemy.kampffaehigkeiten || ''}
            onChange={(e) => handleFieldChange('kampffaehigkeiten', e.target.value)}
            className="w-full text-[10px] text-amber-900 bg-white/50 border border-amber-300 focus:border-amber-500 outline-none rounded p-1 resize-none"
            placeholder="Kampffähigkeiten..."
            rows={2}
          />
        ) : (
          <div className="text-[10px] text-amber-900 bg-white/50 border border-amber-300 rounded p-1 min-h-[2rem]">
            {enemy.kampffaehigkeiten || 'Keine'}
          </div>
        )}
      </div>
    </div>
  );
}
