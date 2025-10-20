import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Dice6, Search, Plus } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { ArenaService } from '../services/arenaService';
import EnemyBadge from './EnemyBadge';
import EnemyBadgeEditor from './EnemyBadgeEditor';

const EVENT_TYPES = [
  { id: 'combat', label: 'Kampf' },
];

const DMEventCreator = ({ sessionData, onCreated }) => {
  const isDM = sessionData?.role === 'dm';
  const openLibrary = () => {
    if (!isDM) return;
    onCreated && onCreated({ type: 'combat' });
  };


  if (!isDM) return null;

  return (
    <div className="flex items-center gap-2">
      <Button onClick={openLibrary} className="bg-red-700 hover:bg-red-800 text-white">
        Neues Ereignis
      </Button>
    </div>
  );
};

// Simple public tab visible to all users
const Arena = ({ sessionData, onTabSave }) => {
  const [showCombatLibrary, setShowCombatLibrary] = React.useState(false);
  const [filter, setFilter] = React.useState('');
  const [enemies, setEnemies] = React.useState([]);
  const [creating, setCreating] = React.useState(false);
  const [editInitial, setEditInitial] = React.useState(null);
  const [editingId, setEditingId] = React.useState(null);

  React.useEffect(() => {
    if (onTabSave) onTabSave(null);
    return () => { if (onTabSave) onTabSave(null); };
  }, [onTabSave]);


  const sid = sessionData?.sessionId || sessionData?.id;

  const loadEnemies = async () => {
    if (!sid) return;
    try {
      const list = await ArenaService.listEnemies(sid);
      setEnemies(list);
    } catch (e) {
      // ignore for now
    }
  };

  const handleCreated = async (evt) => {
    if (evt?.type === 'combat') {
      setShowCombatLibrary(true);
      await loadEnemies();
    }
  };

  const filtered = enemies.filter((e) => {
    if (!filter) return true;
    const f = filter.toLowerCase();
    return (
      (e.name || '').toLowerCase().includes(f) ||
      (e.eigenschaften || '').toLowerCase().includes(f) ||
      (e.kampffaehigkeiten || '').toLowerCase().includes(f) ||
      (e.grausameFaehigkeiten || '').toLowerCase().includes(f)
    );
  });

  const handleSaveNew = async (enemy) => {
    if (!sid) {
      toast({ title: 'Fehler', description: 'Keine Session-ID verfügbar', variant: 'destructive' });
      return;
    }
    try {
      if (editInitial && editInitial.id) {
        const updated = await ArenaService.updateEnemy(sid, editInitial.id, enemy);
        setEnemies((prev) => prev.map((e) => (e.id === editInitial.id ? updated : e)));
        setEditInitial(null);
      } else {
        const created = await ArenaService.createEnemy(sid, enemy);
        setEnemies((prev) => [created, ...prev]);
      }
      setCreating(false);
      toast({ title: 'Gegner gespeichert', description: `${enemy.name || 'Unbenannt'}` });
    } catch (e) {
      toast({ title: 'Fehler', description: e.message || 'Speichern fehlgeschlagen', variant: 'destructive' });
    }
  };

  const handleCancelNew = () => { setCreating(false); setEditInitial(null); };

  const handleSaveInline = async (enemy) => {
    if (!sid) {
      toast({ title: 'Fehler', description: 'Keine Session-ID verfügbar', variant: 'destructive' });
      return;
    }
    try {
      const updated = await ArenaService.updateEnemy(sid, enemy.id, enemy);
      setEnemies((prev) => prev.map((e) => (e.id === enemy.id ? updated : e)));
      setEditingId(null);
      toast({ title: 'Gegner aktualisiert', description: enemy.name || 'Unbenannt' });
    } catch (e) {
      toast({ title: 'Fehler', description: e.message || 'Aktualisierung fehlgeschlagen', variant: 'destructive' });
    }
  };

  return (
    <div className="w-full h-full">
      <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
              <Dice6 className="w-5 h-5" />
              Die Arena
            </CardTitle>
            <div className="flex items-center gap-3">
              {/* Show 'Neues Ereignis' only before entering the library */}
              {sessionData?.role === 'dm' && !showCombatLibrary && (
                <DMEventCreator sessionData={sessionData} onCreated={handleCreated} />
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!showCombatLibrary ? (
            <div className="space-y-4 text-amber-800">
              <p>
                Willkommen in der Arena! Dieser Bereich ist für alle sichtbar und wird in Kürze um spannende Inhalte erweitert.
              </p>
              <ul className="list-disc pl-6 space-y-1 text-sm opacity-90">
                <li>Gemeinsame Herausforderungen und Wettkämpfe</li>
                <li>Besondere Begegnungen und Szenarien</li>
                <li>Optionale Regeln und Mini-Spiele</li>
              </ul>
              <div className="text-xs text-amber-600 italic">
                Sitzung: {sessionData?.partyName || sessionData?.sessionId}
              </div>
            </div>
          ) : (
            <div>
              {/* Combat Library for DM */}
              {sessionData?.role === 'dm' && (
                <div className="flex items-center justify-between mb-3">
                  <div className="text-amber-900 font-bold">Gegner- & NPC-Bibliothek</div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-amber-700 absolute left-2 top-2.5" />
                      <input
                        type="text"
                        placeholder="Suchen..."
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        className="pl-7 pr-3 py-2 text-sm bg-white border border-amber-300 rounded outline-none focus:border-amber-500"
                      />
                    </div>
                    <Button onClick={() => { setEditInitial(null); setCreating(true); }} className="bg-red-700 hover:bg-red-800 text-white text-sm flex items-center gap-2">
                      <Plus className="w-4 h-4" /> Neuen Gegner erstellen
                    </Button>
                  </div>
                </div>
              )}

              {creating && sessionData?.role === 'dm' && (
                <div className="mb-5">
                  <EnemyBadgeEditor initial={editInitial || {}} onSave={handleSaveNew} onCancel={handleCancelNew} />
                </div>
              )}

              {/* Vertical list of saved enemies */}
              <div className="space-y-2">
                {filtered.length === 0 && !creating && (
                  <div className="text-amber-700 text-sm">Keine Gegner gespeichert. Erstellen Sie einen neuen Gegner.</div>
                )}
                {filtered.map((enemy) => (
                  <EnemyBadge
                    key={enemy.id}
                    data={editingId === enemy.id ? { ...enemy } : enemy}
                    isDM={sessionData?.role === 'dm'}
                    onSelect={() => toast({ title: 'Ausgewählt', description: enemy.name })}
                    onEdit={(en) => setEditingId(en.id)}
                    editing={editingId === enemy.id}
                    onSaveEdit={(updated) => handleSaveInline({ ...updated, id: enemy.id })}
                    onCancelEdit={() => setEditingId(null)}
                    onDelete={async (en) => {
                      console.log('🗑️ DELETE CLICKED:', { en, sid, sessionData });
                      if (!sid) {
                        console.error('❌ No session ID available');
                        toast({ title: 'Fehler', description: 'Keine Session-ID verfügbar', variant: 'destructive' });
                        return;
                      }
                      console.log('✅ Session ID OK:', sid);
                      const confirmResult = window.confirm(`"${en.name}" wirklich löschen?`);
                      console.log('🤔 Confirm dialog result:', confirmResult);
                      if (!confirmResult) return;
                      
                      const prevList = enemies;
                      console.log('📋 Previous enemy list:', prevList.length, 'enemies');
                      // Optimistisch aus UI entfernen
                      setEnemies((cur) => cur.filter((e) => e.id !== en.id));
                      console.log('🔄 Optimistically removed from UI');
                      try {
                        console.log('🌐 Calling API: deleteEnemy', { sid, enemyId: en.id });
                        await ArenaService.deleteEnemy(sid, en.id);
                        console.log('✅ DELETE SUCCESS');
                        toast({ title: 'Gelöscht', description: `${en.name}` });
                      } catch (e) {
                        console.error('❌ DELETE FAILED:', e);
                        // rollback bei Fehler
                        setEnemies(prevList);
                        toast({ title: 'Fehler', description: e.message || 'Löschen fehlgeschlagen', variant: 'destructive' });
                      }
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Arena;
