import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Dice6, Search, Plus, ArrowRight } from 'lucide-react';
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
  const [deleteMode, setDeleteMode] = React.useState(false);
  const [selectedForDeletion, setSelectedForDeletion] = React.useState(new Set());
  const [view, setView] = React.useState('arena'); // 'arena' oder 'library'
  const [combatActive, setCombatActive] = React.useState(false); // Kampf aktiv?
  const [arenaEnemies, setArenaEnemies] = React.useState([]); // Gegner in der Arena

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
    console.log('🎯 handleCreated:', evt);
    if (evt?.type === 'combat') {
      setShowCombatLibrary(true);
      setView('library');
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

  const toggleDeleteMode = async () => {
    console.log('🔴 toggleDeleteMode aufgerufen', { deleteMode, selectedCount: selectedForDeletion.size });
    
    if (deleteMode && selectedForDeletion.size > 0) {
      // Lösche ausgewählte Badges OHNE Confirm
      console.log('🔴 Lösche jetzt:', Array.from(selectedForDeletion));
      
      const idsToDelete = Array.from(selectedForDeletion);
      try {
        console.log('🔴 API-Aufruf für:', idsToDelete);
        // Lösche alle ausgewählten
        await Promise.all(idsToDelete.map(id => ArenaService.deleteEnemy(sid, id)));
        console.log('🔴 API erfolgreich, lade Liste neu...');
        await loadEnemies();
        toast({ title: 'Gelöscht', description: `${idsToDelete.length} Badge(s) entfernt` });
        setSelectedForDeletion(new Set());
        setDeleteMode(false);
        console.log('✅ Erfolgreich gelöscht');
      } catch (e) {
        console.error('❌ Fehler beim Löschen:', e);
        toast({ title: 'Fehler', description: e.message || 'Löschen fehlgeschlagen', variant: 'destructive' });
      }
    } else {
      console.log('🔴 Aktiviere Delete-Mode');
      setDeleteMode(!deleteMode);
    }
  };

  const toggleSelection = (id) => {
    setSelectedForDeletion(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const startCombat = () => {
    setCombatActive(true);
    // Speichere im localStorage, dass ein Kampf gestartet wurde
    const timestamp = new Date().getTime();
    localStorage.setItem(`arena_combat_${sessionData.sessionId || sessionData.id}`, timestamp.toString());
    toast({ title: 'Kampf gestartet', description: 'Die Arena ist jetzt für alle Spieler sichtbar!' });
  };

  const endCombat = () => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    
    setCombatActive(false);
    setArenaEnemies([]);
    localStorage.removeItem(`arena_combat_${sid}`);
    localStorage.removeItem(`arena_enemies_${sid}`);
    toast({ title: 'Kampf beendet', description: 'Die Arena wurde geschlossen und alle Gegner entfernt.' });
  };

  // Prüfe beim Laden, ob ein Kampf aktiv ist
  React.useEffect(() => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (sid) {
      const combatTimestamp = localStorage.getItem(`arena_combat_${sid}`);
      if (combatTimestamp) {
        setCombatActive(true);
      }
      
      // Lade Arena-Gegner aus localStorage
      const savedArenaEnemies = localStorage.getItem(`arena_enemies_${sid}`);
      if (savedArenaEnemies) {
        try {
          setArenaEnemies(JSON.parse(savedArenaEnemies));
        } catch (e) {
          console.error('Fehler beim Laden der Arena-Gegner:', e);
        }
      }
    }
  }, [sessionData]);

  const addToArena = (enemy) => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    
    // Prüfe ob Gegner bereits in Arena ist
    if (arenaEnemies.some(e => e.id === enemy.id)) {
      toast({ title: 'Bereits in Arena', description: `${enemy.name} ist bereits in der Arena`, variant: 'destructive' });
      return;
    }
    
    const newArenaEnemies = [...arenaEnemies, enemy];
    setArenaEnemies(newArenaEnemies);
    
    // Speichere in localStorage
    localStorage.setItem(`arena_enemies_${sid}`, JSON.stringify(newArenaEnemies));
    
    // Aktiviere automatisch den Kampf, wenn erster Gegner hinzugefügt wird
    if (!combatActive) {
      setCombatActive(true);
      const timestamp = new Date().getTime();
      localStorage.setItem(`arena_combat_${sid}`, timestamp.toString());
      toast({ title: 'Arena aktiviert', description: `${enemy.name} zur Arena hinzugefügt - Kampf ist jetzt aktiv!` });
    } else {
      toast({ title: 'Zur Arena hinzugefügt', description: `${enemy.name} wurde zur Arena hinzugefügt` });
    }
  };

  const removeFromArena = (enemyId) => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    
    const newArenaEnemies = arenaEnemies.filter(e => e.id !== enemyId);
    setArenaEnemies(newArenaEnemies);
    localStorage.setItem(`arena_enemies_${sid}`, JSON.stringify(newArenaEnemies));
    
    // Wenn keine Gegner mehr in Arena, beende automatisch den Kampf
    if (newArenaEnemies.length === 0) {
      setCombatActive(false);
      localStorage.removeItem(`arena_combat_${sid}`);
      toast({ title: 'Arena geschlossen', description: 'Alle Gegner entfernt - Arena ist nicht mehr aktiv' });
    } else {
      toast({ title: 'Entfernt', description: 'Gegner aus Arena entfernt' });
    }
  };

  return (
    <div className="w-full h-full">
      <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
              <Dice6 className="w-5 h-5" />
              {view === 'library' ? 'Die Arena - Bibliothek' : 'Die Arena'}
            </CardTitle>
            <div className="flex items-center gap-3">
              {/* DM Navigation */}
              {sessionData?.role === 'dm' && (
                <>
                  {view === 'library' ? (
                    <Button onClick={() => setView('arena')} className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm">
                      Zur Arena
                    </Button>
                  ) : (
                    <>
                      <Button onClick={() => { setView('library'); setShowCombatLibrary(true); }} className="bg-gray-600 hover:bg-gray-700 text-white text-sm">
                        Zur Bibliothek
                      </Button>
                      <Button 
                        onClick={() => {
                          if (combatActive) {
                            endCombat();
                          } else {
                            startCombat();
                          }
                        }}
                        className={`${combatActive ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'} text-white text-sm`}
                      >
                        {combatActive ? 'Kampf beenden' : 'Kampf eröffnen'}
                      </Button>
                    </>
                  )}
                </>
              )}
              {/* Show 'Neues Ereignis' only in Arena view and before entering library */}
              {sessionData?.role === 'dm' && view === 'arena' && !showCombatLibrary && (
                <DMEventCreator sessionData={sessionData} onCreated={(evt) => { handleCreated(evt); setView('library'); }} />
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {view === 'arena' ? (
            // Arena-Ansicht (für alle sichtbar)
            <div className="space-y-4 text-amber-800">
              <div className="text-center py-12">
                <h2 className="text-2xl font-bold text-amber-900 mb-4">Die Arena</h2>
                
                {combatActive || arenaEnemies.length > 0 ? (
                  <div className="max-w-2xl mx-auto">
                    {arenaEnemies.length > 0 && (
                      <>
                        <div className="bg-red-100 border-2 border-red-500 p-6 rounded-lg mb-6">
                          <p className="text-xl font-bold text-red-900 mb-2">⚔️ Kampf aktiv!</p>
                          <p className="text-red-800">
                            Ein Kampf ist im Gange. Bereitet euch vor!
                          </p>
                        </div>
                        
                        {/* Zeige aktive Arena-Gegner */}
                        <div className="mb-6 space-y-3">
                          <h3 className="text-lg font-bold text-amber-900">Gegner in der Arena:</h3>
                          {arenaEnemies.map((enemy) => (
                            <div key={enemy.id} className="flex items-center gap-2">
                              <EnemyBadge
                                data={enemy}
                                isDM={false}
                                editing={false}
                              />
                              {sessionData?.role === 'dm' && (
                                <button
                                  onClick={() => removeFromArena(enemy.id)}
                                  className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded text-sm"
                                >
                                  Entfernen
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                    
                    {sessionData?.role === 'dm' && arenaEnemies.length > 0 && (
                      <Button onClick={endCombat} className="bg-red-700 hover:bg-red-800 text-white">
                        Kampf beenden
                      </Button>
                    )}
                  </div>
                ) : (
                  <>
                    {sessionData?.role === 'dm' ? (
                      // DM sieht leere Arena
                      <div className="max-w-2xl mx-auto">
                        <div className="bg-amber-100 border-2 border-amber-400 p-6 rounded-lg mb-6">
                          <p className="text-lg font-bold text-amber-900 mb-2">Arena ist leer</p>
                          <p className="text-amber-800">
                            Fügen Sie Gegner aus der Bibliothek hinzu, um einen Kampf zu starten.
                          </p>
                        </div>
                        <div className="bg-white/50 p-6 rounded-lg border-2 border-amber-300">
                          <p className="text-sm text-amber-700 italic">
                            Wechseln Sie zur Bibliothek und klicken Sie auf den grünen Pfeil neben einem Gegner, um ihn zur Arena hinzuzufügen.
                          </p>
                        </div>
                      </div>
                    ) : (
                      // Spieler sehen Wartebotschaft
                      <>
                        <p className="text-lg mb-6">
                          Der Dungeonmaster bereitet gerade eine Begegnung vor...
                        </p>
                        <div className="max-w-2xl mx-auto bg-white/50 p-6 rounded-lg border-2 border-amber-300">
                          <p className="text-sm text-amber-700 italic">
                            Warten Sie, bis der DM eine Begegnung startet.
                          </p>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
            // Bibliothek-Ansicht (nur für DM)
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
                    <Button 
                      onClick={(e) => {
                        console.log('🔴 NPC ENTFERNEN BUTTON GEKLICKT');
                        e.preventDefault();
                        e.stopPropagation();
                        toggleDeleteMode();
                      }}
                      className={`${deleteMode ? 'bg-red-700 hover:bg-red-800' : 'bg-gray-600 hover:bg-gray-700'} text-white text-sm flex items-center gap-2`}
                    >
                      {deleteMode && selectedForDeletion.size > 0 ? `${selectedForDeletion.size} NPC entfernen` : 'NPC entfernen'}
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
                  <div key={enemy.id} className="flex items-center gap-2">
                    {/* Pfeil zum Hinzufügen zur Arena */}
                    {sessionData?.role === 'dm' && !deleteMode && (
                      <button
                        onClick={() => addToArena(enemy)}
                        className="flex-shrink-0 p-2 hover:bg-emerald-100 rounded-full transition-colors"
                        title="Zur Arena hinzufügen"
                      >
                        <ArrowRight className="w-5 h-5 text-emerald-600" />
                      </button>
                    )}
                    
                    <EnemyBadge
                      data={editingId === enemy.id ? { ...enemy } : enemy}
                      isDM={sessionData?.role === 'dm'}
                      onSelect={() => toast({ title: 'Ausgewählt', description: enemy.name })}
                      onEdit={(en) => setEditingId(en.id)}
                      editing={editingId === enemy.id}
                      onSaveEdit={(updated) => handleSaveInline({ ...updated, id: enemy.id })}
                      onCancelEdit={() => setEditingId(null)}
                      deleteMode={deleteMode}
                      isSelected={selectedForDeletion.has(enemy.id)}
                      onToggleSelection={() => toggleSelection(enemy.id)}
                    />
                  </div>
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
