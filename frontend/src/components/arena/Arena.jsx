import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Dice6 } from 'lucide-react';
import { toast } from '../../hooks/use-toast';
import { ArenaService } from '../../services/arenaService';

// Sub-Komponenten
import ArenaEnemyDetail from './ArenaEnemyDetail';
import ArenaPhaseIndicator from './ArenaPhaseIndicator';
import ArenaCombatGrid from './ArenaCombatGrid';
import ArenaPlayerEffect from './ArenaPlayerEffect';
import ArenaLibrary from './ArenaLibrary';
import { GegnerSelectModal, ArchiveModal, OriginalBadgeModal } from './ArenaModals';

/**
 * Arena - Haupt-Komponente für das Kampf-Event
 * 
 * Refactored nach dem Unified Frontend Architecture Standard:
 * - Eine einzige View für DM und Spieler mit conditional rendering
 * - State-Management zentral in dieser Komponente
 * - SSE-Listener für Echtzeit-Synchronisation
 */
const Arena = ({ sessionData, onTabSave, eventId, onArchived }) => {
  // ============ STATE ============
  
  // View State
  const [view, setView] = React.useState('arena'); // 'arena' oder 'library'
  const [libraryTab, setLibraryTab] = React.useState('enemy'); // 'enemy' oder 'npc'
  
  // Combat State
  const [combatActive, setCombatActive] = React.useState(false);
  const [arenaEnemies, setArenaEnemies] = React.useState([]);
  const [combatPositions, setCombatPositions] = React.useState({});
  
  // Library State
  const [enemies, setEnemies] = React.useState([]);
  const [filter, setFilter] = React.useState('');
  const [creating, setCreating] = React.useState(false);
  const [editInitial, setEditInitial] = React.useState(null);
  const [editingId, setEditingId] = React.useState(null);
  const [deleteMode, setDeleteMode] = React.useState(false);
  const [selectedForDeletion, setSelectedForDeletion] = React.useState(new Set());
  
  // Selection State
  const [selectedEnemy, setSelectedEnemy] = React.useState(null);
  const [selectedPlayer, setSelectedPlayer] = React.useState(null);
  const [viewingOriginal, setViewingOriginal] = React.useState(null);
  
  // Modal State
  const [showGegnerModal, setShowGegnerModal] = React.useState(false);
  const [modalLibraryTab, setModalLibraryTab] = React.useState('enemy');
  const [showCloseModal, setShowCloseModal] = React.useState(false);
  const [closingEventName, setClosingEventName] = React.useState('');

  // ============ DERIVED VALUES ============
  
  const sid = sessionData?.sessionId || sessionData?.id;
  const isDM = sessionData?.role === 'dm';
  const playerName = sessionData?.playerName || sessionData?.ingameName || 'Unbekannt';
  
  // Filter arena enemies by eventId
  const eventEnemies = eventId 
    ? arenaEnemies.filter(e => e.eventId === eventId || (!e.eventId && !eventId)) 
    : arenaEnemies;
  const arenaHostiles = eventEnemies.filter(e => e.creatureType !== 'npc');
  const arenaFriendlyNPCs = eventEnemies.filter(e => e.creatureType === 'npc');

  // ============ EFFECTS ============
  
  // Tab Save Callback
  React.useEffect(() => {
    if (onTabSave) onTabSave(null);
    return () => { if (onTabSave) onTabSave(null); };
  }, [onTabSave]);

  // Load initial data
  React.useEffect(() => {
    if (sid) {
      loadCombatStatus();
      loadActiveEnemies();
      loadCombatPositions();
    }
  }, [sid]);

  // Load library enemies when modal opens
  React.useEffect(() => {
    if (showGegnerModal) {
      loadEnemies();
    }
  }, [showGegnerModal]);

  // SSE Event Listeners
  React.useEffect(() => {
    if (!sid) return;

    const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
    const eventSource = new EventSource(`${backendUrl}/api/sse/session/${sid}`);

    // Combat Positions Updates
    eventSource.addEventListener('arena_positions_updated', (event) => {
      try {
        const data = JSON.parse(event.data);
        setCombatPositions(data.positions || {});
      } catch (e) {
        console.error('SSE arena_positions_updated error:', e);
      }
    });

    // Arena Enemy Added
    eventSource.addEventListener('arena_enemy_added', (event) => {
      try {
        const data = JSON.parse(event.data);
        setArenaEnemies((prev) => {
          if (prev.find(e => e.id === data.enemy.id)) return prev;
          return [...prev, data.enemy];
        });
      } catch (e) {
        console.error('SSE arena_enemy_added error:', e);
      }
    });

    // Arena Enemy Removed
    eventSource.addEventListener('arena_enemy_removed', (event) => {
      try {
        const data = JSON.parse(event.data);
        setArenaEnemies((prev) => prev.filter(e => e.id !== data.enemyId));
      } catch (e) {
        console.error('SSE arena_enemy_removed error:', e);
      }
    });

    // Arena Enemy Updated
    eventSource.addEventListener('arena_enemy_updated', (event) => {
      try {
        const data = JSON.parse(event.data);
        setArenaEnemies((prev) => prev.map(e => e.id === data.enemy.id ? data.enemy : e));
      } catch (e) {
        console.error('SSE arena_enemy_updated error:', e);
      }
    });

    // Arena Combat Closed
    eventSource.addEventListener('arena_combat_closed', (event) => {
      try {
        setCombatActive(false);
        setArenaEnemies([]);
        setCombatPositions({});
        setSelectedEnemy(null);
        setSelectedPlayer(null);
      } catch (e) {
        console.error('SSE arena_combat_closed error:', e);
      }
    });

    // Arena Combat Reset
    eventSource.addEventListener('arena_combat_reset', (event) => {
      try {
        setCombatActive(false);
        setCombatPositions({});
        setSelectedEnemy(null);
        setSelectedPlayer(null);
      } catch (e) {
        console.error('SSE arena_combat_reset error:', e);
      }
    });

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [sid]);

  // ============ DATA LOADING ============
  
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

  const loadCombatPositions = async () => {
    if (!sid) return;
    try {
      const data = await ArenaService.getCombatPositions(sid);
      setCombatPositions(data.positions || {});
    } catch (e) {
      console.error('Fehler beim Laden der Kampf-Positionen:', e);
    }
  };

  // ============ COMBAT ACTIONS ============
  
  const saveCombatPositions = async (newPositions) => {
    if (!sid) return;
    try {
      await ArenaService.updateCombatPositions(sid, newPositions);
    } catch (e) {
      console.error('Fehler beim Speichern der Kampf-Positionen:', e);
      toast({ title: 'Fehler', description: 'Positionen konnten nicht gespeichert werden', variant: 'destructive' });
    }
  };

  const startCombat = async () => {
    if (!sid) return;
    try {
      await ArenaService.startCombat(sid);
      setCombatActive(true);
      toast({ title: 'Kampf eröffnet', description: 'Die Arena ist jetzt für alle Spieler sichtbar!' });
    } catch (e) {
      toast({ title: 'Fehler', description: e.message || 'Kampf konnte nicht gestartet werden', variant: 'destructive' });
    }
  };

  const endCombat = async () => {
    if (!sid) return;
    try {
      await ArenaService.endCombat(sid);
      setCombatActive(false);
      toast({ title: 'Kampf beendet', description: 'Die Arena wurde für Spieler geschlossen.' });
    } catch (e) {
      toast({ title: 'Fehler', description: e.message || 'Kampf konnte nicht beendet werden', variant: 'destructive' });
    }
  };

  const closeCombatAndArchive = async () => {
    if (!sid) return;
    try {
      if (eventId) {
        await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/sessions/${sid}/events/${eventId}/archive`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventName: closingEventName }),
        });
      } else {
        await ArenaService.closeCombatAndArchive(sid, closingEventName);
      }
      setCombatActive(false);
      setArenaEnemies([]);
      setCombatPositions({});
      setSelectedEnemy(null);
      setSelectedPlayer(null);
      setShowCloseModal(false);
      setClosingEventName('');
      toast({ title: 'Ereignis gespeichert', description: `"${closingEventName || 'Unbenanntes Ereignis'}" wurde archiviert.` });
      if (onArchived) onArchived();
    } catch (e) {
      toast({ title: 'Fehler', description: e.message || 'Archivierung fehlgeschlagen', variant: 'destructive' });
    }
  };

  // ============ ARENA ENEMY ACTIONS ============
  
  const addToArena = async (enemy) => {
    if (!sid) return null;
    
    try {
      // Entferne die originale ID - Backend generiert neue UUID
      const { id, ...enemyWithoutId } = enemy;
      const enemyCopy = {
        ...enemyWithoutId,
        originalId: id,
        displayName: '',
        creatureType: enemy.creatureType || 'enemy',
        eventId: eventId || '',
      };
      
      const created = await ArenaService.addEnemyToArena(sid, enemyCopy);
      
      // Update lokalen State mit Duplikat-Prüfung
      setArenaEnemies((prev) => {
        if (prev.find(e => e.id === created.id)) return prev;
        return [...prev, created];
      });
      
      toast({ title: 'Zur Arena hinzugefügt', description: `${enemy.name} wurde zur Arena hinzugefügt` });
      return created;
    } catch (e) {
      toast({ title: 'Fehler', description: e.message || 'Gegner konnte nicht hinzugefügt werden', variant: 'destructive' });
      return null;
    }
  };

  const removeFromArena = async (enemyId) => {
    if (!sid) return;
    
    try {
      await ArenaService.removeEnemyFromArena(sid, enemyId);
      setArenaEnemies((prev) => prev.filter(e => e.id !== enemyId));
      toast({ title: 'Entfernt', description: 'Gegner aus Arena entfernt' });
    } catch (e) {
      toast({ title: 'Fehler', description: e.message || 'Gegner konnte nicht entfernt werden', variant: 'destructive' });
    }
  };

  const updateArenaEnemy = async (updatedEnemy) => {
    if (!sid) return;
    
    try {
      const updateData = {
        name: updatedEnemy.name,
        klassifizierung: updatedEnemy.klassifizierung,
        eigenschaften: updatedEnemy.eigenschaften,
        attributsstufe: updatedEnemy.attributsstufe,
        displayName: updatedEnemy.displayName,
        ausdauer: updatedEnemy.ausdauer,
        macht: updatedEnemy.macht,
        hassEntschlossenheit: updatedEnemy.hassEntschlossenheit,
        hassEntschlossenheitType: updatedEnemy.hassEntschlossenheitType,
        parade: updatedEnemy.parade,
        ruestung: updatedEnemy.ruestung,
        kampffaehigkeiten: updatedEnemy.kampffaehigkeiten,
        grausameFaehigkeiten: updatedEnemy.grausameFaehigkeiten,
      };
      
      const updated = await ArenaService.updateActiveEnemy(sid, updatedEnemy.id, updateData);
      setArenaEnemies((prev) => prev.map(e => e.id === updated.id ? updated : e));
    } catch (e) {
      toast({ title: 'Fehler', description: e.message || 'Gegner konnte nicht aktualisiert werden', variant: 'destructive' });
    }
  };

  // ============ POSITION ACTIONS ============
  
  const addHeroToPosition = async (enemyId, position) => {
    // Entferne Spieler zuerst aus allen Positionen
    const cleanedPositions = {};
    Object.keys(combatPositions).forEach((eId) => {
      cleanedPositions[eId] = {
        fernkampf: combatPositions[eId].fernkampf.filter(h => h !== playerName),
        defensiv: combatPositions[eId].defensiv.filter(h => h !== playerName),
        bereitschaft: combatPositions[eId].bereitschaft.filter(h => h !== playerName),
        offensiv: combatPositions[eId].offensiv.filter(h => h !== playerName),
      };
    });
    
    const enemyPositions = cleanedPositions[enemyId] || { fernkampf: [], defensiv: [], bereitschaft: [], offensiv: [] };
    const positionHeroes = enemyPositions[position] || [];
    
    if (positionHeroes.includes(playerName)) {
      toast({ title: 'Info', description: 'Du befindest dich bereits in dieser Position' });
      return;
    }
    
    const newPositions = {
      ...cleanedPositions,
      [enemyId]: {
        ...enemyPositions,
        [position]: [...positionHeroes, playerName]
      }
    };
    
    setCombatPositions(newPositions);
    await saveCombatPositions(newPositions);
    toast({ title: 'Position gewählt', description: `${playerName} nimmt Position ein` });
  };

  const removeHeroFromPosition = async (enemyId, position, heroName) => {
    const enemyPositions = combatPositions[enemyId];
    if (!enemyPositions) return;
    
    const newPositions = {
      ...combatPositions,
      [enemyId]: {
        ...enemyPositions,
        [position]: enemyPositions[position].filter(h => h !== heroName)
      }
    };
    
    setCombatPositions(newPositions);
    await saveCombatPositions(newPositions);
  };

  const placeNPCAtPosition = async (enemyId, position, npcLabel) => {
    if (!npcLabel) return;

    // Entferne NPC aus allen Positionen
    const cleanedPositions = {};
    Object.keys(combatPositions).forEach((eId) => {
      cleanedPositions[eId] = {
        fernkampf: (combatPositions[eId].fernkampf || []).filter(h => h !== npcLabel),
        defensiv: (combatPositions[eId].defensiv || []).filter(h => h !== npcLabel),
        bereitschaft: (combatPositions[eId].bereitschaft || []).filter(h => h !== npcLabel),
        offensiv: (combatPositions[eId].offensiv || []).filter(h => h !== npcLabel),
      };
    });

    const enemyPositions = cleanedPositions[enemyId] || { fernkampf: [], defensiv: [], bereitschaft: [], offensiv: [] };
    const newPositions = {
      ...cleanedPositions,
      [enemyId]: {
        ...enemyPositions,
        [position]: [...(enemyPositions[position] || []), npcLabel]
      }
    };

    setCombatPositions(newPositions);
    await saveCombatPositions(newPositions);
  };

  const removeOwnHero = async () => {
    const cleanedPositions = {};
    Object.keys(combatPositions).forEach((eId) => {
      cleanedPositions[eId] = {
        fernkampf: combatPositions[eId].fernkampf.filter(h => h !== playerName),
        defensiv: combatPositions[eId].defensiv.filter(h => h !== playerName),
        bereitschaft: combatPositions[eId].bereitschaft.filter(h => h !== playerName),
        offensiv: combatPositions[eId].offensiv.filter(h => h !== playerName),
      };
    });
    
    setCombatPositions(cleanedPositions);
    await saveCombatPositions(cleanedPositions);
    toast({ title: 'Position verlassen', description: 'Du hast die Arena verlassen' });
  };

  // ============ LIBRARY ACTIONS ============
  
  const handleSaveNew = async (enemy) => {
    if (!sid) {
      toast({ title: 'Fehler', description: 'Keine Session-ID verfügbar', variant: 'destructive' });
      return;
    }
    try {
      const enemyWithType = { ...enemy, creatureType: libraryTab };
      if (editInitial && editInitial.id) {
        const updated = await ArenaService.updateEnemy(sid, editInitial.id, enemyWithType);
        setEnemies((prev) => prev.map((e) => (e.id === editInitial.id ? updated : e)));
        setEditInitial(null);
      } else {
        const created = await ArenaService.createEnemy(sid, enemyWithType);
        setEnemies((prev) => [created, ...prev]);
      }
      setCreating(false);
      toast({ title: libraryTab === 'npc' ? 'NPC gespeichert' : 'Gegner gespeichert', description: `${enemy.name || 'Unbenannt'}` });
    } catch (e) {
      toast({ title: 'Fehler', description: e.message || 'Speichern fehlgeschlagen', variant: 'destructive' });
    }
  };

  const handleSaveInline = async (enemy) => {
    if (!sid) {
      toast({ title: 'Fehler', description: 'Keine Session-ID verfügbar', variant: 'destructive' });
      return;
    }
    try {
      const enemyWithType = { ...enemy, creatureType: enemy.creatureType || libraryTab };
      const updated = await ArenaService.updateEnemy(sid, enemy.id, enemyWithType);
      setEnemies((prev) => prev.map((e) => (e.id === enemy.id ? updated : e)));
      setEditingId(null);
      toast({ title: 'Aktualisiert', description: enemy.name || 'Unbenannt' });
    } catch (e) {
      toast({ title: 'Fehler', description: e.message || 'Aktualisierung fehlgeschlagen', variant: 'destructive' });
    }
  };

  const toggleDeleteMode = async () => {
    if (deleteMode && selectedForDeletion.size > 0) {
      const idsToDelete = Array.from(selectedForDeletion);
      try {
        await Promise.all(idsToDelete.map(id => ArenaService.deleteEnemy(sid, id)));
        await loadEnemies();
        toast({ title: 'Gelöscht', description: `${idsToDelete.length} Badge(s) entfernt` });
        setSelectedForDeletion(new Set());
        setDeleteMode(false);
      } catch (e) {
        toast({ title: 'Fehler', description: e.message || 'Löschen fehlgeschlagen', variant: 'destructive' });
      }
    } else {
      setDeleteMode(!deleteMode);
    }
  };

  const toggleSelection = (id) => {
    setSelectedForDeletion(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) newSet.delete(id);
      else newSet.add(id);
      return newSet;
    });
  };

  // Modal Actions
  const addGegnerFromModal = async (enemy) => {
    const isNPC = (enemy.creatureType || 'enemy') === 'npc';
    const created = await addToArena(enemy);
    
    if (isNPC && created) {
      const npcLabel = `[NPC] ${created.displayName || created.name}`;
      const PLACEHOLDER_ID = '__npc_placeholder__';
      const targetRowId = arenaHostiles.length > 0 ? arenaHostiles[0].id : PLACEHOLDER_ID;
      const rowPositions = combatPositions[targetRowId] || { fernkampf: [], defensiv: [], bereitschaft: [], offensiv: [] };
      const newPositions = {
        ...combatPositions,
        [targetRowId]: {
          ...rowPositions,
          bereitschaft: [...(rowPositions.bereitschaft || []), npcLabel]
        }
      };
      setCombatPositions(newPositions);
      await saveCombatPositions(newPositions);
    } else if (!isNPC && created) {
      const PLACEHOLDER_ID = '__npc_placeholder__';
      const placeholderPositions = combatPositions[PLACEHOLDER_ID];
      if (placeholderPositions) {
        const newPositions = { ...combatPositions };
        delete newPositions[PLACEHOLDER_ID];
        newPositions[created.id] = placeholderPositions;
        setCombatPositions(newPositions);
        await saveCombatPositions(newPositions);
      }
    }
    
    setShowGegnerModal(false);
  };

  // ============ RENDER ============
  
  return (
    <div className="w-full h-full overflow-auto">
      <Card className={`bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg ${view === 'library' ? 'ml-auto' : ''}`} style={view === 'library' ? { width: '540px' } : {}}>
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
              <Dice6 className="w-5 h-5" />
              {view === 'library' ? 'Event - Bibliothek' : 'Event'}
            </CardTitle>
            <div className="flex items-center gap-3">
              {/* DM Navigation */}
              {isDM && view === 'arena' && (
                <Button onClick={() => { setView('library'); loadEnemies(); }} className="bg-amber-700 hover:bg-amber-800 text-white text-sm">
                  Zur Bibliothek
                </Button>
              )}
              {isDM && view === 'library' && (
                <Button onClick={() => setView('arena')} className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm">
                  Zur Arena
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {view === 'arena' ? (
            <div className="space-y-4">
              {/* Arena Artwork */}
              <div className="relative w-full rounded-xl overflow-hidden mb-4 select-none shadow-lg border border-amber-900/30 group" style={{ maxHeight: 240 }}>
                <img
                  src="https://customer-assets.emergentagent.com/job_4906c2fb-edc0-4f6b-bba0-693c9ca060c4/artifacts/h080i1js_ChatGPT%20Image%2019.%20Feb.%202026%2C%2017_26_44.png"
                  alt="Arena Artwork"
                  className="w-full object-cover object-center transform group-hover:scale-105 transition-transform duration-1000"
                  style={{ maxHeight: 240 }}
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-amber-50 pointer-events-none" />
                <div className="absolute inset-0 ring-1 ring-inset ring-amber-400/20 rounded-xl pointer-events-none" />
              </div>

              {/* Elvischer Titel-Banner */}
              <div className="flex flex-col items-center mb-2 select-none">
                <div className="text-amber-500/60 text-xs tracking-[0.35em] font-light mb-0.5">✦ ᚨ ᚱ ᛖ ᚾ ᚨ ✦</div>
                <h2 className="text-2xl font-bold text-amber-900 leading-tight">Arena</h2>
                <div className="flex items-center gap-1 mt-0.5 text-amber-400/50 text-[10px] tracking-widest">
                  <span>◈</span><span className="w-12 border-t border-amber-300/60 inline-block" /><span>◆</span><span className="w-12 border-t border-amber-300/60 inline-block" /><span>◈</span>
                </div>
              </div>

              {/* Phasen-Indikator */}
              <ArenaPhaseIndicator
                combatActive={combatActive}
                showCloseModal={showCloseModal}
                isDM={isDM}
                onStartCombat={startCombat}
                onEndCombat={endCombat}
                onOpenCloseModal={() => setShowCloseModal(true)}
              />

              {/* Spieler sehen Wartemeldung wenn Kampf nicht aktiv */}
              {!combatActive && !isDM ? (
                <div className="text-center py-14 select-none">
                  <div className="text-amber-400/70 text-2xl mb-3 tracking-[0.5em]">✦ ◈ ✦</div>
                  <p className="text-amber-700 font-semibold text-base italic">Noch wartet die Arena...</p>
                  <div className="text-amber-400/50 text-xs mt-2 tracking-widest">ᚹ ᚨ ᚱ ᛏ ᛖ</div>
                </div>
              ) : (
                <>
                  {/* Combat Grid */}
                  <ArenaCombatGrid
                    arenaHostiles={arenaHostiles}
                    arenaFriendlyNPCs={arenaFriendlyNPCs}
                    combatPositions={combatPositions}
                    isDM={isDM}
                    playerName={playerName}
                    onAddHeroToPosition={addHeroToPosition}
                    onRemoveHeroFromPosition={removeHeroFromPosition}
                    onPlaceNPCAtPosition={placeNPCAtPosition}
                    onRemoveOwnHero={removeOwnHero}
                    onSelectEnemy={(enemy) => { setSelectedEnemy(enemy); setSelectedPlayer(null); }}
                    onSelectPlayer={(player) => { setSelectedPlayer(player); setSelectedEnemy(null); }}
                    onRemoveFromArena={removeFromArena}
                    onOpenGegnerModal={() => setShowGegnerModal(true)}
                  />
                  
                  {/* DM: Detail-Ansicht */}
                  {isDM ? (
                    <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4" style={{ maxWidth: '900px' }}>
                      {/* Gegner-Detail oder Spieler-Spezialeffekt */}
                      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-400 rounded-lg p-4">
                        <h3 className="font-bold text-blue-900 mb-3 text-lg flex items-center gap-2">
                          <span className="text-xl">👁️</span> {selectedEnemy ? 'Gegner-Detail' : selectedPlayer ? 'Spieler-Spezialeffekt' : 'Detail-Ansicht'}
                        </h3>
                        {selectedEnemy ? (
                          <ArenaEnemyDetail 
                            enemy={selectedEnemy} 
                            onUpdate={(updatedEnemy) => {
                              updateArenaEnemy(updatedEnemy);
                              setSelectedEnemy(updatedEnemy);
                            }}
                            onClose={() => setSelectedEnemy(null)}
                          />
                        ) : selectedPlayer ? (
                          <ArenaPlayerEffect
                            playerName={playerName}
                            combatPositions={combatPositions}
                            arenaEnemies={arenaEnemies}
                            selectedPlayer={selectedPlayer}
                          />
                        ) : (
                          <div className="text-center py-12">
                            <p className="text-gray-600 italic mb-2">Klicke auf einen Gegner-Namen oder Spieler-Badge in der Tabelle.</p>
                            <p className="text-sm text-gray-500">• Gegner → Zeigt vollständige Details</p>
                            <p className="text-sm text-gray-500">• Spieler → Zeigt deren Spezialeffekt</p>
                          </div>
                        )}
                      </div>
                      
                      {/* DM Notizen */}
                      <div className="bg-gradient-to-br from-amber-50 to-yellow-50 border-2 border-amber-400 rounded-lg p-4">
                        <h3 className="font-bold text-amber-900 mb-3 text-lg flex items-center gap-2">
                          <span className="text-xl">📋</span> DM Notizen
                        </h3>
                        <div className="bg-white/70 rounded-lg p-3 border border-amber-300 min-h-[200px]">
                          <p className="text-sm text-gray-600 italic">Bereich für Notizen oder zusätzliche Infos...</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Spieler: Spezialeffekt-Feld */
                    <div className="bg-gradient-to-br from-amber-50 to-yellow-50 border-2 border-amber-400 rounded-lg p-4 mt-6" style={{ maxWidth: '600px' }}>
                      <h3 className="font-bold text-amber-900 mb-3 text-lg flex items-center gap-2">
                        <span className="text-xl">⚔️</span> Dein Spezialeffekt
                      </h3>
                      <ArenaPlayerEffect
                        playerName={playerName}
                        combatPositions={combatPositions}
                        arenaEnemies={arenaEnemies}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            /* Bibliothek-Ansicht */
            <ArenaLibrary
              enemies={enemies}
              filter={filter}
              onFilterChange={setFilter}
              libraryTab={libraryTab}
              onToggleLibraryTab={() => { setLibraryTab(prev => prev === 'enemy' ? 'npc' : 'enemy'); setCreating(false); setFilter(''); }}
              creating={creating}
              onCreateNew={() => { setEditInitial(null); setCreating(true); }}
              editInitial={editInitial}
              onSaveNew={handleSaveNew}
              onCancelNew={() => { setCreating(false); setEditInitial(null); }}
              editingId={editingId}
              onEdit={setEditingId}
              onSaveInline={handleSaveInline}
              onCancelEdit={() => setEditingId(null)}
              deleteMode={deleteMode}
              selectedForDeletion={selectedForDeletion}
              onToggleSelection={toggleSelection}
            />
          )}
        </CardContent>
      </Card>
      
      {/* Modals */}
      <GegnerSelectModal
        show={showGegnerModal}
        onClose={() => setShowGegnerModal(false)}
        enemies={enemies}
        modalLibraryTab={modalLibraryTab}
        onToggleTab={() => setModalLibraryTab(prev => prev === 'enemy' ? 'npc' : 'enemy')}
        onSelectEnemy={addGegnerFromModal}
      />
      
      <ArchiveModal
        show={showCloseModal}
        eventName={closingEventName}
        onEventNameChange={setClosingEventName}
        onClose={() => { setShowCloseModal(false); setClosingEventName(''); }}
        onArchive={closeCombatAndArchive}
      />
      
      <OriginalBadgeModal
        enemy={viewingOriginal}
        onClose={() => setViewingOriginal(null)}
      />
    </div>
  );
};

export default Arena;
