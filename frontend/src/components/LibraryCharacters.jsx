import React, { useEffect, useState } from 'react';
import { Search, Plus, Trash2, Crown, Users, Skull } from 'lucide-react';
import EnemyBadge from './EnemyBadge';
import EnemyBadgeEditor from './EnemyBadgeEditor';
import { ArenaService } from '../services/arenaService';
import { toast } from '../hooks/use-toast';

const cinzel = { fontFamily: 'Cinzel, serif' };

const SUBTABS = [
  { key: 'patron', label: 'Gönner', Icon: Crown },
  { key: 'npc', label: 'NPCs', Icon: Users, singular: 'NPC' },
  { key: 'enemy', label: 'Feinde', Icon: Skull, singular: 'Feind' },
];

const matches = (e, f) => !f || ['name', 'eigenschaften', 'kampffaehigkeiten', 'grausameFaehigkeiten']
  .some(k => (e[k] || '').toLowerCase().includes(f.toLowerCase()));

const SubTabs = ({ active, onSelect }) => (
  <div className="flex gap-2 mb-4 border-b border-amber-700/40" data-testid="library-characters-tabs">
    {SUBTABS.map(({ key, label, Icon }) => (
      <button key={key} onClick={() => onSelect(key)} data-testid={`library-characters-tab-${key}`}
        className={`flex items-center gap-2 px-4 py-2 -mb-px text-sm border-b-2 transition-colors ${
          active === key ? 'border-amber-400 text-amber-100' : 'border-transparent text-amber-300/70 hover:text-amber-200'}`}
        style={cinzel}>
        <Icon className="w-4 h-4 text-amber-400" /> {label}
      </button>
    ))}
  </div>
);

const CreatureList = ({ sessionId, type, enemies, setEnemies }) => {
  const [filter, setFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteMode, setDeleteMode] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const singular = SUBTABS.find(t => t.key === type).singular;
  const list = enemies.filter(e => (e.creatureType || 'enemy') === type && matches(e, filter));

  const fail = (e) => toast({ title: 'Fehler', description: e.message || 'Aktion fehlgeschlagen', variant: 'destructive' });

  const saveNew = async (data) => {
    try {
      const created = await ArenaService.createEnemy(sessionId, { ...data, creatureType: type });
      setEnemies(prev => [created, ...prev]);
      setCreating(false);
      toast({ title: `${singular} gespeichert`, description: data.name || 'Unbenannt' });
    } catch (e) { fail(e); }
  };

  const saveInline = async (data) => {
    try {
      const updated = await ArenaService.updateEnemy(sessionId, data.id, { ...data, creatureType: type });
      setEnemies(prev => prev.map(e => (e.id === data.id ? updated : e)));
      setEditingId(null);
      toast({ title: 'Aktualisiert', description: data.name || 'Unbenannt' });
    } catch (e) { fail(e); }
  };

  const toggleDelete = async () => {
    if (!deleteMode || selected.size === 0) { setDeleteMode(!deleteMode); setSelected(new Set()); return; }
    const ids = [...selected];
    const results = await Promise.allSettled(ids.map(id => ArenaService.deleteEnemy(sessionId, id)));
    const deleted = new Set(ids.filter((_, i) => results[i].status === 'fulfilled'));
    setEnemies(prev => prev.filter(e => !deleted.has(e.id)));
    setSelected(new Set(ids.filter(id => !deleted.has(id))));
    if (deleted.size < ids.length) fail(new Error(`${ids.length - deleted.size} Eintrag/Einträge konnten nicht gelöscht werden`));
    else { toast({ title: 'Gelöscht', description: `${ids.length} Eintrag/Einträge entfernt` }); setDeleteMode(false); }
  };

  const toggleSel = (id) => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex gap-2">
          <button onClick={() => { setCreating(true); setDeleteMode(false); }} disabled={creating} data-testid="library-create-btn"
            className="flex items-center gap-1 px-4 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-red-950 text-sm font-semibold transition-colors">
            <Plus className="w-4 h-4" /> Hinzufügen
          </button>
          <button onClick={toggleDelete} data-testid="library-delete-mode-btn"
            className={`flex items-center gap-1 px-3 py-1.5 rounded border text-sm transition-colors ${deleteMode ? 'border-red-400 bg-red-800 text-white' : 'border-red-500/60 text-red-200 hover:bg-red-900/60'}`}>
            <Trash2 className="w-4 h-4" /> {deleteMode ? (selected.size ? `${selected.size} löschen` : 'Abbrechen') : 'Löschen'}
          </button>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-amber-400/70" />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Suchen..." data-testid="library-search-input"
            className="w-56 bg-red-950/70 border border-amber-700/60 rounded pl-8 pr-3 py-1.5 text-sm text-amber-50 placeholder-amber-200/30 focus:outline-none focus:ring-1 focus:ring-amber-400" />
        </div>
      </div>
      <div className="max-h-[55vh] overflow-y-auto pr-1 space-y-2">
        {creating && (
          <div className="mb-4" style={{ width: '560px' }}>
            <EnemyBadgeEditor initial={{}} onSave={saveNew} onCancel={() => setCreating(false)} />
          </div>
        )}
        {list.length === 0 && !creating && (
          <p className="text-amber-200/40 italic text-sm text-center py-12" data-testid="library-characters-empty">
            {filter ? 'Keine Treffer.' : 'Noch keine Einträge.'}
          </p>
        )}
        {list.map(enemy => (
          <div key={enemy.id} style={{ width: '480px' }}>
            <EnemyBadge data={enemy} isDM={true} onSelect={() => {}}
              onEdit={(en) => setEditingId(en.id)} editing={editingId === enemy.id}
              onSaveEdit={(updated) => saveInline({ ...updated, id: enemy.id })} onCancelEdit={() => setEditingId(null)}
              deleteMode={deleteMode} isSelected={selected.has(enemy.id)} onToggleSelection={() => toggleSel(enemy.id)} />
          </div>
        ))}
      </div>
    </div>
  );
};

export const LibraryCharacters = ({ sessionId }) => {
  const [tab, setTab] = useState('npc');
  const [enemies, setEnemies] = useState([]);

  useEffect(() => {
    if (!sessionId) return;
    ArenaService.listEnemies(sessionId).then(setEnemies).catch(() => setEnemies([]));
  }, [sessionId]);

  return (
    <div data-testid="library-characters">
      <SubTabs active={tab} onSelect={setTab} />
      {tab === 'patron'
        ? <p className="text-amber-200/40 italic text-sm text-center py-16" data-testid="library-characters-patron-empty">Noch keine Inhalte.</p>
        : <CreatureList key={tab} sessionId={sessionId} type={tab} enemies={enemies} setEnemies={setEnemies} />}
    </div>
  );
};
