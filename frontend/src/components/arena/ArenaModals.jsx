import React from 'react';
import { X } from 'lucide-react';
import EnemyBadge from '../EnemyBadge';

// Note: EnemyBadge import path is correct since we're in /components/arena/

/**
 * ArenaModals - Alle Modal-Dialoge für die Arena
 * - Gegner-Auswahl-Modal
 * - Archivierungs-Modal
 * - Original-Badge-Ansicht
 */

// Modal: Gegner/NPC aus Bibliothek hinzufügen
export const GegnerSelectModal = ({
  show,
  onClose,
  enemies,
  modalLibraryTab,
  onToggleTab,
  onSelectEnemy,
}) => {
  if (!show) return null;

  const modalFiltered = enemies.filter(e => (e.creatureType || 'enemy') === modalLibraryTab);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-2xl border-2 border-amber-400 max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden flex flex-col">
        <div className="p-4 border-b border-amber-300 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-bold text-amber-900">
              {modalLibraryTab === 'npc' ? 'NPC zur Arena hinzufügen' : 'Gegner zur Arena hinzufügen'}
            </h3>
            <button
              onClick={onToggleTab}
              className={`px-3 py-1 rounded text-xs font-semibold transition-all border ${
                modalLibraryTab === 'enemy' 
                  ? 'bg-red-700 text-white border-red-800' 
                  : 'bg-emerald-600 text-white border-emerald-700'
              }`}
              data-testid="modal-library-toggle"
            >
              {modalLibraryTab === 'enemy' ? 'Feindlich' : 'Freundlich'}
            </button>
          </div>
          <button 
            onClick={onClose} 
            className="text-amber-600 hover:text-amber-900 text-2xl font-bold" 
            data-testid="modal-close-btn"
          >
            ×
          </button>
        </div>
        <div className="p-4 overflow-y-auto flex-1">
          {modalFiltered.length === 0 ? (
            <p className="text-amber-700 text-center py-8">
              {modalLibraryTab === 'npc' ? 'Keine freundlichen NPCs in der Bibliothek.' : 'Keine Gegner in der Bibliothek.'}
            </p>
          ) : (
            <div className="space-y-2">
              {modalFiltered.map((enemy) => (
                <div
                  key={enemy.id}
                  onClick={() => onSelectEnemy(enemy)}
                  className={`p-3 border rounded cursor-pointer transition-colors ${
                    modalLibraryTab === 'npc' 
                      ? 'bg-emerald-50 border-emerald-300 hover:bg-emerald-100' 
                      : 'bg-amber-50 border-amber-300 hover:bg-amber-100'
                  }`}
                  data-testid={`modal-add-${enemy.id}`}
                >
                  <div className={`font-bold ${modalLibraryTab === 'npc' ? 'text-emerald-900' : 'text-amber-900'}`}>
                    {enemy.name || 'Unbenannt'}
                  </div>
                  <div className="text-sm text-amber-700">{enemy.eigenschaften}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Modal: Ereignisname beim Kampfende
export const ArchiveModal = ({
  show,
  eventName,
  onEventNameChange,
  onClose,
  onArchive,
}) => {
  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-gradient-to-b from-amber-50 to-yellow-50 rounded-xl shadow-2xl border-2 border-amber-400 w-full max-w-md mx-4 p-6">
        {/* Elvischer Kopf-Divider */}
        <div className="flex items-center justify-center gap-1 mb-3 text-amber-400/60 text-[10px] tracking-[0.3em] select-none">
          <span>✦</span><span className="flex-1 border-t border-amber-300" /><span>◈</span><span className="flex-1 border-t border-amber-300" /><span>✦</span>
        </div>
        <h3 className="text-lg font-bold text-amber-900 mb-1 text-center tracking-wide">Ereignis benennen</h3>
        <div className="text-center text-[9px] text-amber-400/70 tracking-[0.4em] mb-4 select-none">ᛖ ᚱ ᛖ ᛁ ᚷ ᚾ ᛁ ᛋ</div>
        <input
          type="text"
          autoFocus
          value={eventName}
          onChange={(e) => onEventNameChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onArchive()}
          placeholder="z. B. Kampf bei den Ruinen..."
          className="w-full px-4 py-2 border border-amber-300 rounded-lg text-sm outline-none focus:border-amber-500 bg-white/80 mb-4"
          data-testid="archive-event-name-input"
        />
        <div className="flex gap-3 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-amber-300 text-amber-700 text-sm hover:bg-amber-100 transition-colors"
          >
            Abbrechen
          </button>
          <button
            onClick={onArchive}
            className="px-5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white font-bold text-sm transition-colors"
            data-testid="archive-confirm-btn"
          >
            Archivieren
          </button>
        </div>
        <div className="flex items-center justify-center gap-1 mt-4 text-amber-400/60 text-[10px] tracking-[0.3em] select-none">
          <span>◈</span><span className="flex-1 border-t border-amber-300" /><span>✦</span><span className="flex-1 border-t border-amber-300" /><span>◈</span>
        </div>
      </div>
    </div>
  );
};

// Modal: Original-Badge-Ansicht (verschiebbares Fenster)
export const OriginalBadgeModal = ({
  enemy,
  onClose,
}) => {
  if (!enemy) return null;

  return (
    <div 
      className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white p-6 rounded-lg shadow-2xl border-2 border-amber-400 max-w-md w-full mx-4 z-50"
      style={{ cursor: 'move' }}
      draggable="true"
      onDragStart={(e) => {
        e.dataTransfer.setData('offsetX', e.clientX - e.target.getBoundingClientRect().left);
        e.dataTransfer.setData('offsetY', e.clientY - e.target.getBoundingClientRect().top);
      }}
      onDragEnd={(e) => {
        const offsetX = e.dataTransfer.getData('offsetX');
        const offsetY = e.dataTransfer.getData('offsetY');
        const newX = e.clientX - offsetX;
        const newY = e.clientY - offsetY;
        e.target.style.position = 'fixed';
        e.target.style.left = newX + 'px';
        e.target.style.top = newY + 'px';
        e.target.style.transform = 'none';
      }}
    >
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold text-amber-900">Original-Badge</h3>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-200 rounded"
        >
          <X className="w-5 h-5 text-gray-600" />
        </button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto">
        <EnemyBadge
          data={enemy}
          isDM={false}
          editing={false}
          forceOpen={true}
        />
      </div>
      <div className="mt-4 text-xs text-gray-600 italic text-center">
        Änderungen in der Arena werden nicht in die Bibliothek übernommen
      </div>
    </div>
  );
};
