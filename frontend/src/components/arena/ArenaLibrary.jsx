import React from 'react';
import { Search, Plus } from 'lucide-react';
import { Button } from '../ui/button';
import EnemyBadge from '../EnemyBadge';
import EnemyBadgeEditor from '../EnemyBadgeEditor';

// Note: Button import path is correct since we're in /components/arena/

/**
 * ArenaLibrary - Bibliotheks-Ansicht für Gegner und NPCs
 * Ermöglicht das Erstellen, Bearbeiten und Löschen von Kreaturen
 */
const ArenaLibrary = ({
  enemies,
  filter,
  onFilterChange,
  libraryTab,
  onToggleLibraryTab,
  creating,
  onCreateNew,
  editInitial,
  onSaveNew,
  onCancelNew,
  editingId,
  onEdit,
  onSaveInline,
  onCancelEdit,
  deleteMode,
  selectedForDeletion,
  onToggleSelection,
}) => {
  // Filter by creature type
  const filtered = enemies.filter((e) => {
    const type = e.creatureType || 'enemy';
    if (type !== libraryTab) return false;
    if (!filter) return true;
    const f = filter.toLowerCase();
    return (
      (e.name || '').toLowerCase().includes(f) ||
      (e.eigenschaften || '').toLowerCase().includes(f) ||
      (e.kampffaehigkeiten || '').toLowerCase().includes(f) ||
      (e.grausameFaehigkeiten || '').toLowerCase().includes(f)
    );
  });

  return (
    <div>
      {/* Library Tab Toggle + Header */}
      <div className="mb-3 space-y-3">
        {/* Single Toggle Button */}
        <button
          onClick={onToggleLibraryTab}
          className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-all border ${
            libraryTab === 'enemy' 
              ? 'bg-red-700 text-white border-red-800 hover:bg-red-800' 
              : 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'
          }`}
          data-testid="library-tab-toggle"
        >
          {libraryTab === 'enemy' ? 'Feindlich' : 'Freundlich'}
        </button>

        {/* Search + Create Row */}
        <div className="flex items-center justify-between">
          <div className="text-amber-900 font-bold text-sm">
            {libraryTab === 'npc' ? 'Freundliche NPCs' : 'Feindliche Kreaturen'}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-amber-700 absolute left-2 top-2.5" />
              <input
                type="text"
                placeholder="Suchen..."
                value={filter}
                onChange={(e) => onFilterChange(e.target.value)}
                className="pl-7 pr-3 py-2 text-sm bg-white border border-amber-300 rounded outline-none focus:border-amber-500 w-32"
                data-testid="library-search-input"
              />
            </div>
            <Button
              onClick={onCreateNew}
              className={`text-white text-xs flex items-center gap-1 ${
                libraryTab === 'npc' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-700 hover:bg-red-800'
              }`}
              size="sm"
              data-testid="library-create-btn"
            >
              <Plus className="w-3 h-3" /> {libraryTab === 'npc' ? 'Neuen NPC erstellen' : 'Neuen Gegner erstellen'}
            </Button>
          </div>
        </div>
      </div>

      {creating && (
        <div className="mb-5" style={{ width: '560px' }}>
          <EnemyBadgeEditor initial={editInitial || {}} onSave={onSaveNew} onCancel={onCancelNew} />
        </div>
      )}

      {/* Badge List */}
      <div className="space-y-2">
        {filtered.length === 0 && !creating && (
          <div className="text-amber-700 text-sm">
            {libraryTab === 'npc'
              ? 'Keine freundlichen NPCs gespeichert. Erstellen Sie einen neuen NPC.'
              : 'Keine Gegner gespeichert. Erstellen Sie einen neuen Gegner.'}
          </div>
        )}
        {filtered.map((enemy) => (
          <div key={enemy.id} style={{ width: '480px' }}>
            <div className="min-w-0">
              <EnemyBadge
                data={editingId === enemy.id ? { ...enemy } : enemy}
                isDM={true}
                onSelect={() => {}}
                onEdit={(en) => onEdit(en.id)}
                editing={editingId === enemy.id}
                onSaveEdit={(updated) => onSaveInline({ ...updated, id: enemy.id, creatureType: enemy.creatureType })}
                onCancelEdit={onCancelEdit}
                deleteMode={deleteMode}
                isSelected={selectedForDeletion.has(enemy.id)}
                onToggleSelection={() => onToggleSelection(enemy.id)}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ArenaLibrary;
