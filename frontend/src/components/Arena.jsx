import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Dice6, Search, Plus, ArrowLeft, X } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { ArenaService } from '../services/arenaService';
import EnemyBadge from './EnemyBadge';
import EnemyBadgeEditor from './EnemyBadgeEditor';
import ArenaEnemyCard from './ArenaEnemyCard';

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
  const [viewingOriginal, setViewingOriginal] = React.useState(null); // Welches Badge wird im Detail angezeigt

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
      console.error('Fehler beim Laden der Gegner:', e);
    }
  };

  const loadCombatStatus = async () => {
    if (!sid) return;
    try {
      const status = await ArenaService.getCombatStatus(sid);
      setCombatActive(status.combatActive || false);
    } catch (e) {
      console.error('Fehler beim Laden des Kampf-Status:', e);
    }
  };

  const loadActiveEnemies = async () => {
    if (!sid) return;
    try {
      const activeList = await ArenaService.getActiveEnemies(sid);
      setArenaEnemies(activeList);
    } catch (e) {
      console.error('Fehler beim Laden der aktiven Gegner:', e);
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

  const startCombat = async () => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    
    try {
      await ArenaService.startCombat(sid);
      setCombatActive(true);
      toast({ title: 'Kampf eröffnet', description: 'Die Arena ist jetzt für alle Spieler sichtbar!' });
    } catch (e) {
      console.error('Fehler beim Starten des Kampfes:', e);
      toast({ title: 'Fehler', description: e.message || 'Kampf konnte nicht gestartet werden', variant: 'destructive' });
    }
  };

  const endCombat = async () => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    
    try {
      await ArenaService.endCombat(sid);
      setCombatActive(false);
      toast({ title: 'Kampf beendet', description: 'Die Arena wurde für Spieler geschlossen.' });
    } catch (e) {
      console.error('Fehler beim Beenden des Kampfes:', e);
      toast({ title: 'Fehler', description: e.message || 'Kampf konnte nicht beendet werden', variant: 'destructive' });
    }
  };

  // Prüfe beim Laden, ob ein Kampf aktiv ist und lade aktive Gegner
  React.useEffect(() => {
    if (sid) {
      loadCombatStatus();
      loadActiveEnemies();
    }
  }, [sessionData]);

  const addToArena = async (enemy) => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    
    try {
      // Erstelle eine Kopie mit neuer eindeutiger ID
      const enemyCopy = {
        ...enemy,
        originalId: enemy.id, // Behalte Original-ID für Referenz
        displayName: '', // Initial leer, kann vom DM gesetzt werden
        // Wenn keine Klassifizierung angegeben, wird im Backend automatisch der Name verwendet
      };
      
      // Speichere in MongoDB
      const created = await ArenaService.addEnemyToArena(sid, enemyCopy);
      
      // Aktualisiere lokalen State
      setArenaEnemies((prev) => [...prev, created]);
      
      toast({ title: 'Zur Arena hinzugefügt', description: `${enemy.name} wurde zur Arena hinzugefügt` });
    } catch (e) {
      console.error('Fehler beim Hinzufügen zur Arena:', e);
      toast({ title: 'Fehler', description: e.message || 'Gegner konnte nicht hinzugefügt werden', variant: 'destructive' });
    }
  };

  const removeFromArena = async (enemyId) => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    
    try {
      await ArenaService.removeEnemyFromArena(sid, enemyId);
      
      // Aktualisiere lokalen State
      setArenaEnemies((prev) => prev.filter(e => e.id !== enemyId));
      
      toast({ title: 'Entfernt', description: 'Gegner aus Arena entfernt' });
    } catch (e) {
      console.error('Fehler beim Entfernen aus der Arena:', e);
      toast({ title: 'Fehler', description: e.message || 'Gegner konnte nicht entfernt werden', variant: 'destructive' });
    }
  };

  const updateArenaEnemy = async (updatedEnemy) => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    
    try {
      // Nur die editierbaren Felder senden
      const updateData = {
        displayName: updatedEnemy.displayName,
        ausdauer: updatedEnemy.ausdauer,
        hassEntschlossenheit: updatedEnemy.hassEntschlossenheit,
        kampffaehigkeiten: updatedEnemy.kampffaehigkeiten,
      };
      
      const updated = await ArenaService.updateActiveEnemy(sid, updatedEnemy.id, updateData);
      
      // Aktualisiere lokalen State
      setArenaEnemies((prev) => prev.map(e => e.id === updated.id ? updated : e));
    } catch (e) {
      console.error('Fehler beim Aktualisieren des Arena-Gegners:', e);
      toast({ title: 'Fehler', description: e.message || 'Gegner konnte nicht aktualisiert werden', variant: 'destructive' });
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
                
                {/* Zeige Arena für DM immer, für Spieler nur wenn Kampf aktiv */}
                {(sessionData?.role === 'dm' || combatActive) ? (
                  <div className="max-w-4xl mx-auto">
                    {arenaEnemies.length > 0 ? (
                      <>
                        {/* Zeige aktive Arena-Gegner mit neuer Card */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
                          {arenaEnemies.map((enemy) => (
                            <ArenaEnemyCard
                              key={enemy.id}
                              enemy={enemy}
                              isDM={sessionData?.role === 'dm'}
                              onUpdate={updateArenaEnemy}
                              onRemove={removeFromArena}
                              onViewOriginal={setViewingOriginal}
                            />
                          ))}
                        </div>
                      </>
                    ) : (
                      // Leere Arena
                      <div className="bg-amber-100 border-2 border-amber-400 p-6 rounded-lg mb-6">
                        <p className="text-lg font-bold text-amber-900 mb-2">Arena ist leer</p>
                        <p className="text-amber-800">
                          {sessionData?.role === 'dm' 
                            ? 'Fügen Sie Gegner aus der Bibliothek hinzu.'
                            : 'Es wurden noch keine Gegner platziert.'}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  // Spieler sehen Wartebotschaft wenn Kampf nicht aktiv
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
                        <ArrowLeft className="w-5 h-5 text-emerald-600" />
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
      
      {/* Verschiebbares Fenster für Original-Badge */}
      {viewingOriginal && (
        <div 
          className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white p-6 rounded-lg shadow-2xl border-2 border-amber-400 max-w-md w-full mx-4 z-50"
          style={{ cursor: 'move' }}
          draggable="true"
          onDragStart={(e) => {
            const style = window.getComputedStyle(e.target);
            const matrix = new DOMMatrix(style.transform);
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
              onClick={() => setViewingOriginal(null)}
              className="p-1 hover:bg-gray-200 rounded"
            >
              <X className="w-5 h-5 text-gray-600" />
            </button>
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            <EnemyBadge
              data={viewingOriginal}
              isDM={false}
              editing={false}
              forceOpen={true}
            />
          </div>
          <div className="mt-4 text-xs text-gray-600 italic text-center">
            Änderungen in der Arena werden nicht in die Bibliothek übernommen
          </div>
        </div>
      )}
    </div>
  );
};

export default Arena;
