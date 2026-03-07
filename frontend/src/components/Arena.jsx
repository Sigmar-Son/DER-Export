import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Dice6, Search, Plus, ArrowLeft, X } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { ArenaService } from '../services/arenaService';
import EnemyBadge from './EnemyBadge';
import EnemyBadgeEditor from './EnemyBadgeEditor';
import ArenaEnemyCard from './ArenaEnemyCard';

// Editierbares Gegner-Detail für Arena – identisches Layout wie EnemyBadge (ausgeklappt)
const ArenaEnemyDetail = ({ enemy, onUpdate, onClose }) => {
  const [form, setForm] = React.useState({ ...enemy });

  React.useEffect(() => {
    setForm({ ...enemy });
  }, [enemy]);

  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const toggleHassEntschlossenheit = () => {
    setForm((p) => {
      const nextType = p.hassEntschlossenheitType === 'Hass' ? 'Entschlossenheit' : 'Hass';
      return { ...p, hassEntschlossenheitType: nextType };
    });
  };

  const handleBlur = () => {
    if (JSON.stringify(form) !== JSON.stringify(enemy)) {
      onUpdate(form);
    }
  };

  // Rauten-Kachel mit editierbarem Input (identisch zu StatInput in EnemyBadge)
  const StatInput = ({ label, fieldKey, onLabelClick }) => (
    <div className="flex flex-col items-center text-[10px] gap-1">
      <button type="button" onClick={onLabelClick} className="text-amber-800 font-semibold uppercase tracking-wide hover:underline">
        {label}
      </button>
      <div className="relative" style={{ width: 36, height: 36 }}>
        <div className="absolute inset-0 rotate-45 border-2 border-amber-700 bg-amber-100 rounded-sm pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <input
            type="text"
            value={form[fieldKey] || ''}
            onChange={(e) => setField(fieldKey, e.target.value)}
            onBlur={handleBlur}
            className="w-10 text-center bg-transparent outline-none text-amber-900 font-extrabold text-[14px] leading-none"
          />
        </div>
      </div>
    </div>
  );

  // Kleine Raute für Attributsstufe (identisch zu AttribDiamond in EnemyBadge)
  const AttribDiamond = () => (
    <div className="ml-2" title="Attributsstufe">
      <div className="relative" style={{ width: 30, height: 30 }}>
        <div className="absolute inset-0 rotate-45 border-2 border-amber-700 bg-amber-100 rounded-sm pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          <input
            type="text"
            value={form.attributsstufe || ''}
            onChange={(e) => setField('attributsstufe', e.target.value)}
            onBlur={handleBlur}
            className="w-8 text-center bg-transparent outline-none text-amber-900 font-extrabold text-[12px] leading-none"
            style={{ textAlign: 'center' }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-2 rounded-lg border-2 border-amber-400 bg-gradient-to-br from-amber-50/95 to-amber-100/90 shadow relative">
      {/* Close Button */}
      <button
        onClick={onClose}
        className="absolute top-2 right-2 text-gray-500 hover:text-gray-700 font-bold text-xl z-10"
        title="Schließen"
      >
        ×
      </button>

      {/* Header: Name + [Klassifizierung] + Attributsstufe-Raute (inline) */}
      <div className="flex items-start justify-between mb-2 pr-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1 flex-wrap">
            <input
              type="text"
              value={form.name || ''}
              onChange={(e) => setField('name', e.target.value)}
              onBlur={handleBlur}
              className="text-sm font-extrabold text-amber-900 bg-transparent outline-none border-b border-amber-300 focus:border-amber-500"
              style={{ maxWidth: '50%' }}
              placeholder="Name"
            />
            <input
              type="text"
              value={form.klassifizierung || ''}
              onChange={(e) => setField('klassifizierung', e.target.value)}
              onBlur={handleBlur}
              placeholder="[Klassifizierung]"
              className="text-xs text-amber-600 bg-transparent outline-none border-b border-amber-200 focus:border-amber-400"
              style={{ width: '130px' }}
            />
            <div className="transform translate-y-[4px]">
              <AttribDiamond />
            </div>
          </div>
          {/* Eigenschaften unter dem Namen */}
          <input
            type="text"
            value={form.eigenschaften || ''}
            onChange={(e) => setField('eigenschaften', e.target.value)}
            onBlur={handleBlur}
            className="mt-0.5 w-full text-[11px] text-amber-700 bg-transparent outline-none border-b border-amber-200 focus:border-amber-400"
            placeholder="Eigenschaften"
          />
        </div>
      </div>

      {/* Stats-Reihe: 5 Rauten – Ausdauer | Macht | Entschl./Hass | Parade | Rüstung */}
      <div className="grid grid-cols-5 gap-3 mb-2 justify-items-center">
        <StatInput label="Ausdauer" fieldKey="ausdauer" />
        <StatInput label="Macht" fieldKey="macht" />
        <StatInput
          label={form.hassEntschlossenheitType === 'Hass' ? 'Hass' : 'Entschlossenheit'}
          fieldKey="hassEntschlossenheit"
          onLabelClick={toggleHassEntschlossenheit}
        />
        <StatInput label="Parade" fieldKey="parade" />
        <StatInput label="Rüstung" fieldKey="ruestung" />
      </div>

      {/* Kampffähigkeiten */}
      <div className="mb-2">
        <div className="text-amber-800 font-semibold text-xs mb-1">Kampffähigkeiten</div>
        <textarea
          value={form.kampffaehigkeiten || ''}
          onChange={(e) => setField('kampffaehigkeiten', e.target.value)}
          onBlur={handleBlur}
          className="w-full h-20 p-2 text-sm border border-amber-200 rounded bg-white resize-none outline-none focus:ring-1 focus:ring-amber-400"
          placeholder="z. B. Kurzschwert 3 (3/16), Bogen 2 (3/14, Durchstoßen)"
        />
      </div>

      <div className="h-px w-full bg-amber-300 my-2" />

      {/* Grausame Fähigkeiten */}
      <div>
        <div className="text-amber-800 font-semibold text-xs mb-1">Grausame Fähigkeiten</div>
        <textarea
          value={form.grausameFaehigkeiten || ''}
          onChange={(e) => setField('grausameFaehigkeiten', e.target.value)}
          onBlur={handleBlur}
          className="w-full h-20 p-2 text-sm border border-amber-200 rounded bg-white resize-none outline-none focus:ring-1 focus:ring-amber-400"
          placeholder="Freitext"
        />
      </div>

      <div className="text-[9px] text-amber-600 italic mt-2">
        Änderungen wirken sich nur auf diesen Kampf aus, nicht auf die Bibliotheks-Vorlage.
      </div>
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
  const [view, setView] = React.useState('arena'); // 'arena' (combat table) oder 'library'
  const [libraryTab, setLibraryTab] = React.useState('enemy'); // 'enemy' oder 'npc'
  const [combatActive, setCombatActive] = React.useState(false); // Kampf aktiv?
  const [arenaEnemies, setArenaEnemies] = React.useState([]); // Gegner in der Arena
  const [viewingOriginal, setViewingOriginal] = React.useState(null); // Welches Badge wird im Detail angezeigt
  
  // Combat Table States
  const [combatPositions, setCombatPositions] = React.useState({}); // { enemyId: { fernkampf: ['hero1'], defensiv: [], ... } }
  const [showGegnerModal, setShowGegnerModal] = React.useState(false); // Modal zum Gegner hinzufügen
  
  // DM Detail View States
  const [selectedEnemy, setSelectedEnemy] = React.useState(null); // Ausgewählter Gegner für Detail-Ansicht
  const [selectedPlayer, setSelectedPlayer] = React.useState(null); // Ausgewählter Spieler für Spezialeffekt-Ansicht
  const [npcToPlace, setNpcToPlace] = React.useState(null); // NPC der gerade positioniert wird

  // Ampel / Kampf-Abschluss States
  const [showCloseModal, setShowCloseModal] = React.useState(false); // Modal für Ereignisname beim Kampfende
  const [closingEventName, setClosingEventName] = React.useState(''); // Eingabe für Ereignisname

  React.useEffect(() => {
    if (onTabSave) onTabSave(null);
    return () => { if (onTabSave) onTabSave(null); };
  }, [onTabSave]);


  const sid = sessionData?.sessionId || sessionData?.id;

  // Split arena enemies into hostiles (table rows) and friendly NPCs (positionable like players)
  const arenaHostiles = arenaEnemies.filter(e => e.creatureType !== 'npc');
  const arenaFriendlyNPCs = arenaEnemies.filter(e => e.creatureType === 'npc');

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

  const saveCombatPositions = async (newPositions) => {
    if (!sid) return;
    try {
      await ArenaService.updateCombatPositions(sid, newPositions);
    } catch (e) {
      console.error('Fehler beim Speichern der Kampf-Positionen:', e);
      toast({ title: 'Fehler', description: 'Positionen konnten nicht gespeichert werden', variant: 'destructive' });
    }
  };

  // Lade Bibliothek-Gegner beim Öffnen des Modals
  React.useEffect(() => {
    if (showGegnerModal) {
      loadEnemies();
    }
  }, [showGegnerModal]);

  // Lade Combat-Positionen beim Start
  React.useEffect(() => {
    if (sid) {
      loadCombatPositions();
    }
  }, [sessionData]);

  // SSE für Echtzeit-Updates
  React.useEffect(() => {
    if (!sid) return;

    const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
    const eventSource = new EventSource(`${backendUrl}/api/sse/${sid}`);

    // Combat Positions Updates
    eventSource.addEventListener('arena_positions_updated', (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('🔄 Arena Positions Update via SSE:', data);
        setCombatPositions(data.positions || {});
      } catch (e) {
        console.error('Fehler beim Verarbeiten von SSE arena_positions_updated:', e);
      }
    });

    // Arena Enemy Added
    eventSource.addEventListener('arena_enemy_added', (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('➕ Arena Enemy Added via SSE:', data);
        setArenaEnemies((prev) => {
          // Prüfe ob bereits vorhanden
          if (prev.find(e => e.id === data.enemy.id)) return prev;
          return [...prev, data.enemy];
        });
      } catch (e) {
        console.error('Fehler beim Verarbeiten von SSE arena_enemy_added:', e);
      }
    });

    // Arena Enemy Removed
    eventSource.addEventListener('arena_enemy_removed', (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('➖ Arena Enemy Removed via SSE:', data);
        setArenaEnemies((prev) => prev.filter(e => e.id !== data.enemyId));
      } catch (e) {
        console.error('Fehler beim Verarbeiten von SSE arena_enemy_removed:', e);
      }
    });

    // Arena Enemy Updated
    eventSource.addEventListener('arena_enemy_updated', (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('🔄 Arena Enemy Updated via SSE:', data);
        setArenaEnemies((prev) => prev.map(e => e.id === data.enemy.id ? data.enemy : e));
      } catch (e) {
        console.error('Fehler beim Verarbeiten von SSE arena_enemy_updated:', e);
      }
    });

    // Arena Combat Closed (archiviert) – für alle Clients: Arena zurücksetzen
    eventSource.addEventListener('arena_combat_closed', (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('🏁 Arena Combat Closed via SSE:', data);
        setCombatActive(false);
        setArenaEnemies([]);
        setCombatPositions({});
        setSelectedEnemy(null);
        setSelectedPlayer(null);
      } catch (e) {
        console.error('Fehler beim Verarbeiten von SSE arena_combat_closed:', e);
      }
    });

    eventSource.onerror = (error) => {
      console.error('SSE Connection Error:', error);
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [sid]);

  const filtered = enemies.filter((e) => {
    // Filter by creature type (default to 'enemy' for legacy entries without creatureType)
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

  const handleCancelNew = () => { setCreating(false); setEditInitial(null); };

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

  // Kampf schließen & archivieren (wird aus Modal heraus aufgerufen)
  const closeCombatAndArchive = async () => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    try {
      await ArenaService.closeCombatAndArchive(sid, closingEventName);
      setCombatActive(false);
      setArenaEnemies([]);
      setCombatPositions({});
      setSelectedEnemy(null);
      setSelectedPlayer(null);
      setShowCloseModal(false);
      setClosingEventName('');
      toast({ title: 'Ereignis gespeichert', description: `"${closingEventName || 'Unbenanntes Ereignis'}" wurde archiviert.` });
    } catch (e) {
      console.error('Fehler beim Archivieren des Kampfes:', e);
      toast({ title: 'Fehler', description: e.message || 'Kampf konnte nicht archiviert werden', variant: 'destructive' });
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
        originalId: enemy.id,
        displayName: '',
        creatureType: enemy.creatureType || 'enemy',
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
      // Alle editierbaren Felder senden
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
      
      // Aktualisiere lokalen State
      setArenaEnemies((prev) => prev.map(e => e.id === updated.id ? updated : e));
    } catch (e) {
      console.error('Fehler beim Aktualisieren des Arena-Gegners:', e);
      toast({ title: 'Fehler', description: e.message || 'Gegner konnte nicht aktualisiert werden', variant: 'destructive' });
    }
  };

  // Combat Table Functions
  const addGegnerFromModal = async (enemy) => {
    await addToArena(enemy);
    setShowGegnerModal(false);
  };

  const addHeroToPosition = async (enemyId, position) => {
    const playerName = sessionData?.playerName || sessionData?.ingameName || 'Unbekannt';
    
    // Berechne neue Positionen
    const cleanedPositions = {};
    
    Object.keys(combatPositions).forEach((eId) => {
      cleanedPositions[eId] = {
        fernkampf: combatPositions[eId].fernkampf.filter(h => h !== playerName),
        defensiv: combatPositions[eId].defensiv.filter(h => h !== playerName),
        bereitschaft: combatPositions[eId].bereitschaft.filter(h => h !== playerName),
        offensiv: combatPositions[eId].offensiv.filter(h => h !== playerName),
      };
    });
    
    // Füge Spieler zur neuen Position hinzu
    const enemyPositions = cleanedPositions[enemyId] || { fernkampf: [], defensiv: [], bereitschaft: [], offensiv: [] };
    const positionHeroes = enemyPositions[position] || [];
    
    // Prüfe ob Held bereits in dieser Position ist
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
    
    // Speichere in DB und aktualisiere lokalen State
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

  // DM: Place a friendly NPC into a position cell (like a player)
  const placeNPCAtPosition = async (enemyId, position) => {
    if (!npcToPlace) return;
    const npcName = `[NPC] ${npcToPlace.displayName || npcToPlace.name}`;

    // Remove NPC from all current positions first
    const cleanedPositions = {};
    Object.keys(combatPositions).forEach((eId) => {
      cleanedPositions[eId] = {
        fernkampf: (combatPositions[eId].fernkampf || []).filter(h => h !== npcName),
        defensiv: (combatPositions[eId].defensiv || []).filter(h => h !== npcName),
        bereitschaft: (combatPositions[eId].bereitschaft || []).filter(h => h !== npcName),
        offensiv: (combatPositions[eId].offensiv || []).filter(h => h !== npcName),
      };
    });

    const enemyPositions = cleanedPositions[enemyId] || { fernkampf: [], defensiv: [], bereitschaft: [], offensiv: [] };
    const newPositions = {
      ...cleanedPositions,
      [enemyId]: {
        ...enemyPositions,
        [position]: [...(enemyPositions[position] || []), npcName]
      }
    };

    setCombatPositions(newPositions);
    await saveCombatPositions(newPositions);
    setNpcToPlace(null);
    toast({ title: 'NPC positioniert', description: `${npcToPlace.name} wurde platziert` });
  };

  const removeOwnHero = async () => {
    const playerName = sessionData?.playerName || sessionData?.ingameName || 'Unbekannt';
    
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
              {sessionData?.role === 'dm' && view === 'arena' && (
                <Button onClick={() => { setView('library'); loadEnemies(); }} className="bg-amber-700 hover:bg-amber-800 text-white text-sm">
                  Zur Bibliothek
                </Button>
              )}
              {sessionData?.role === 'dm' && view === 'library' && (
                <Button onClick={() => setView('arena')} className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm">
                  Zur Arena
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {view === 'arena' ? (
            // Arena = Combat Table
            <div className="space-y-4">

              {/* ── Arena Artwork ── */}
              <div className="relative w-full rounded-xl overflow-hidden mb-4 select-none shadow-lg border border-amber-900/30 group" style={{ maxHeight: 240 }}>
                <img
                  src="https://customer-assets.emergentagent.com/job_4906c2fb-edc0-4f6b-bba0-693c9ca060c4/artifacts/h080i1js_ChatGPT%20Image%2019.%20Feb.%202026%2C%2017_26_44.png"
                  alt="Arena Artwork"
                  className="w-full object-cover object-center transform group-hover:scale-105 transition-transform duration-1000"
                  style={{ maxHeight: 240 }}
                />
                {/* Vignette & Fade */}
                <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-amber-50 pointer-events-none" />
                {/* Inner Border/Glow */}
                <div className="absolute inset-0 ring-1 ring-inset ring-amber-400/20 rounded-xl pointer-events-none" />
              </div>

              {/* ── Elvischer Titel-Banner ── */}
              <div className="flex flex-col items-center mb-2 select-none">
                <div className="text-amber-500/60 text-xs tracking-[0.35em] font-light mb-0.5">✦ ᚨ ᚱ ᛖ ᚾ ᚨ ✦</div>
                <h2 className="text-2xl font-bold text-amber-900 leading-tight">Arena</h2>
                <div className="flex items-center gap-1 mt-0.5 text-amber-400/50 text-[10px] tracking-widest">
                  <span>◈</span><span className="w-12 border-t border-amber-300/60 inline-block" /><span>◆</span><span className="w-12 border-t border-amber-300/60 inline-block" /><span>◈</span>
                </div>
              </div>

              {/* ── Drei-Punkte-Phasenindikator ── */}
              {view === 'arena' && (
                <div className="flex items-center justify-center gap-0 mb-1">
                  {/* Dekoratives Element links */}
                  <span className="text-amber-300/70 text-xs mr-3 tracking-widest">✧</span>

                  {/* Punkt 1 – Vorbereitung (gelb) */}
                  <button
                    onClick={sessionData?.role === 'dm' && combatActive ? endCombat : undefined}
                    disabled={sessionData?.role !== 'dm' || !combatActive}
                    title={sessionData?.role === 'dm' ? 'Vorbereitung' : ''}
                    className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${
                      !combatActive
                        ? 'bg-yellow-400 border-yellow-600 shadow-[0_0_8px_2px_rgba(234,179,8,0.5)] scale-125'
                        : 'bg-amber-100/60 border-amber-300/50'
                    } ${sessionData?.role === 'dm' && combatActive ? 'cursor-pointer hover:scale-110' : 'cursor-default'}`}
                  />

                  {/* Verbindungslinie */}
                  <div className="w-10 border-t border-amber-300/50 mx-1" />

                  {/* Punkt 2 – Kampf aktiv (grün) */}
                  <button
                    onClick={sessionData?.role === 'dm' && !combatActive ? startCombat : undefined}
                    disabled={sessionData?.role !== 'dm' || combatActive}
                    title={sessionData?.role === 'dm' ? 'Kampf eröffnen' : ''}
                    className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${
                      combatActive
                        ? 'bg-green-500 border-green-700 shadow-[0_0_8px_2px_rgba(34,197,94,0.5)] scale-125'
                        : 'bg-amber-100/60 border-amber-300/50'
                    } ${sessionData?.role === 'dm' && !combatActive ? 'cursor-pointer hover:scale-110' : 'cursor-default'}`}
                  />

                  {/* Verbindungslinie */}
                  <div className="w-10 border-t border-amber-300/50 mx-1" />

                  {/* Punkt 3 – Kampf beendet (rot) */}
                  <button
                    onClick={sessionData?.role === 'dm' && combatActive ? () => setShowCloseModal(true) : undefined}
                    disabled={sessionData?.role !== 'dm' || !combatActive}
                    title={sessionData?.role === 'dm' ? 'Kampf beenden & archivieren' : ''}
                    className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${
                      showCloseModal
                        ? 'bg-red-500 border-red-700 shadow-[0_0_8px_2px_rgba(239,68,68,0.5)] scale-125'
                        : 'bg-amber-100/60 border-amber-300/50'
                    } ${sessionData?.role === 'dm' && combatActive ? 'cursor-pointer hover:bg-red-200 hover:border-red-400' : 'cursor-default'}`}
                  />

                  {/* Dekoratives Element rechts */}
                  <span className="text-amber-300/70 text-xs ml-3 tracking-widest">✧</span>
                </div>
              )}

              {/* Spieler sehen Wartemeldung mit elvischem Stil */}
              {!combatActive && sessionData?.role !== 'dm' ? (
                <div className="text-center py-14 select-none">
                  <div className="text-amber-400/70 text-2xl mb-3 tracking-[0.5em]">✦ ◈ ✦</div>
                  <p className="text-amber-700 font-semibold text-base italic">Noch wartet die Arena...</p>
                  <div className="text-amber-400/50 text-xs mt-2 tracking-widest">ᚹ ᚨ ᚱ ᛏ ᛖ</div>
                </div>
              ) : (
              <>
              <div className="bg-white/80 rounded-lg border border-amber-300/70 p-4 shadow-inner">
                {/* Elvischer Trennstrich über dem Header */}
                <div className="flex items-center justify-center gap-1 mb-3 text-amber-400/60 text-[10px] tracking-[0.3em] select-none">
                  <span>◈</span><span className="flex-1 border-t border-amber-200" /><span>✦</span><span className="flex-1 border-t border-amber-200" /><span>◈</span>
                </div>
                {/* Table Header */}
                <div className="grid grid-cols-5 gap-2 mb-2 font-bold text-amber-900 text-center border-b border-amber-300/70 pb-2 text-sm">
                  <div>Fernkampf</div>
                  <div>Defensiv</div>
                  <div>Bereitschaft</div>
                  <div>Offensiv</div>
                  <div>Gegner</div>
                </div>
                
                {/* Friendly NPCs - positionierbar wie Spieler */}
                {sessionData?.role === 'dm' && arenaFriendlyNPCs.length > 0 && (
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-emerald-800 font-semibold">NPCs:</span>
                    {arenaFriendlyNPCs.map(npc => (
                      <button
                        key={npc.id}
                        onClick={() => setNpcToPlace(npcToPlace?.id === npc.id ? null : npc)}
                        className={`px-2 py-1 text-xs rounded border font-semibold transition-all ${npcToPlace?.id === npc.id ? 'bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-400' : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'}`}
                        title={npcToPlace?.id === npc.id ? 'Klicke auf eine Zelle zum Platzieren' : 'Klicke um NPC zu positionieren'}
                        data-testid={`npc-place-${npc.id}`}
                      >
                        {npc.displayName || npc.name}
                        {npcToPlace?.id === npc.id && ' (platzieren...)'}
                      </button>
                    ))}
                    {npcToPlace && (
                      <button onClick={() => setNpcToPlace(null)} className="text-xs text-gray-500 hover:text-gray-700 underline">Abbrechen</button>
                    )}
                  </div>
                )}

                {/* Table Rows - nur feindliche Kreaturen */}
                {arenaHostiles.map((enemy) => (
                  <div key={enemy.id} className="grid grid-cols-5 gap-2 mb-2 border-b border-amber-200 pb-2">
                    {/* Fernkampf */}
                    <div 
                      onClick={() => npcToPlace ? placeNPCAtPosition(enemy.id, 'fernkampf') : sessionData?.role !== 'dm' && addHeroToPosition(enemy.id, 'fernkampf')}
                      className={`rounded p-2 min-h-[60px] flex flex-wrap gap-1 items-start border ${npcToPlace ? 'bg-teal-50 border-teal-300 cursor-pointer hover:bg-teal-100' : 'bg-amber-50 border-amber-200'} ${
                        sessionData?.role !== 'dm' ? 'cursor-pointer hover:bg-amber-100 hover:border-amber-400 transition-colors' : ''
                      }`}
                      title={sessionData?.role !== 'dm' ? 'Klicken um Position einzunehmen' : ''}
                    >
                      {(combatPositions[enemy.id]?.fernkampf || []).map((hero, idx) => {
                        const isOwnHero = hero === (sessionData?.playerName || sessionData?.ingameName);
                        const canRemove = sessionData?.role === 'dm' || isOwnHero;
                        
                        return (
                          <div 
                            key={idx} 
                            className={`${hero.startsWith('[NPC]') ? 'bg-teal-100 border border-teal-400 text-teal-900' : 'bg-emerald-100 border border-emerald-400 text-emerald-900'} rounded px-2 py-1 text-xs font-semibold flex items-center gap-1 ${
                              sessionData?.role === 'dm' ? 'cursor-pointer hover:bg-emerald-200 transition-colors' : ''
                            }`}
                            onClick={() => {
                              if (sessionData?.role === 'dm') {
                                setSelectedPlayer(hero);
                                setSelectedEnemy(null);
                              }
                            }}
                            title={sessionData?.role === 'dm' ? 'Klick um Spieler-Spezialeffekt zu sehen' : ''}
                          >
                            {hero}
                            {canRemove && (
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  if (sessionData?.role === 'dm') {
                                    removeHeroFromPosition(enemy.id, 'fernkampf', hero);
                                  } else {
                                    removeOwnHero();
                                  }
                                }} 
                                className="text-red-600 hover:text-red-800 ml-1"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    
                    {/* Defensiv */}
                    <div 
                      onClick={() => npcToPlace ? placeNPCAtPosition(enemy.id, 'defensiv') : sessionData?.role !== 'dm' && addHeroToPosition(enemy.id, 'defensiv')}
                      className={`rounded p-2 min-h-[60px] flex flex-wrap gap-1 items-start border ${npcToPlace ? 'bg-teal-50 border-teal-300 cursor-pointer hover:bg-teal-100' : 'bg-amber-50 border-amber-200'} ${
                        sessionData?.role !== 'dm' ? 'cursor-pointer hover:bg-amber-100 hover:border-amber-400 transition-colors' : ''
                      }`}
                      title={sessionData?.role !== 'dm' ? 'Klicken um Position einzunehmen' : ''}
                    >
                      {(combatPositions[enemy.id]?.defensiv || []).map((hero, idx) => {
                        const isOwnHero = hero === (sessionData?.playerName || sessionData?.ingameName);
                        const canRemove = sessionData?.role === 'dm' || isOwnHero;
                        
                        return (
                          <div 
                            key={idx} 
                            className={`${hero.startsWith('[NPC]') ? 'bg-teal-100 border border-teal-400 text-teal-900' : 'bg-emerald-100 border border-emerald-400 text-emerald-900'} rounded px-2 py-1 text-xs font-semibold flex items-center gap-1 ${
                              sessionData?.role === 'dm' ? 'cursor-pointer hover:bg-emerald-200 transition-colors' : ''
                            }`}
                            onClick={() => {
                              if (sessionData?.role === 'dm') {
                                setSelectedPlayer(hero);
                                setSelectedEnemy(null);
                              }
                            }}
                            title={sessionData?.role === 'dm' ? 'Klick um Spieler-Spezialeffekt zu sehen' : ''}
                          >
                            {hero}
                            {canRemove && (
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  if (sessionData?.role === 'dm') {
                                    removeHeroFromPosition(enemy.id, 'defensiv', hero);
                                  } else {
                                    removeOwnHero();
                                  }
                                }} 
                                className="text-red-600 hover:text-red-800 ml-1"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    
                    {/* Bereitschaft */}
                    <div 
                      onClick={() => npcToPlace ? placeNPCAtPosition(enemy.id, 'bereitschaft') : sessionData?.role !== 'dm' && addHeroToPosition(enemy.id, 'bereitschaft')}
                      className={`rounded p-2 min-h-[60px] flex flex-wrap gap-1 items-start border ${npcToPlace ? 'bg-teal-50 border-teal-300 cursor-pointer hover:bg-teal-100' : 'bg-amber-50 border-amber-200'} ${
                        sessionData?.role !== 'dm' ? 'cursor-pointer hover:bg-amber-100 hover:border-amber-400 transition-colors' : ''
                      }`}
                      title={sessionData?.role !== 'dm' ? 'Klicken um Position einzunehmen' : ''}
                    >
                      {(combatPositions[enemy.id]?.bereitschaft || []).map((hero, idx) => {
                        const isOwnHero = hero === (sessionData?.playerName || sessionData?.ingameName);
                        const canRemove = sessionData?.role === 'dm' || isOwnHero;
                        
                        return (
                          <div 
                            key={idx} 
                            className={`${hero.startsWith('[NPC]') ? 'bg-teal-100 border border-teal-400 text-teal-900' : 'bg-emerald-100 border border-emerald-400 text-emerald-900'} rounded px-2 py-1 text-xs font-semibold flex items-center gap-1 ${
                              sessionData?.role === 'dm' ? 'cursor-pointer hover:bg-emerald-200 transition-colors' : ''
                            }`}
                            onClick={() => {
                              if (sessionData?.role === 'dm') {
                                setSelectedPlayer(hero);
                                setSelectedEnemy(null);
                              }
                            }}
                            title={sessionData?.role === 'dm' ? 'Klick um Spieler-Spezialeffekt zu sehen' : ''}
                          >
                            {hero}
                            {canRemove && (
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  if (sessionData?.role === 'dm') {
                                    removeHeroFromPosition(enemy.id, 'bereitschaft', hero);
                                  } else {
                                    removeOwnHero();
                                  }
                                }} 
                                className="text-red-600 hover:text-red-800 ml-1"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    
                    {/* Offensiv */}
                    <div 
                      onClick={() => npcToPlace ? placeNPCAtPosition(enemy.id, 'offensiv') : sessionData?.role !== 'dm' && addHeroToPosition(enemy.id, 'offensiv')}
                      className={`rounded p-2 min-h-[60px] flex flex-wrap gap-1 items-start border ${npcToPlace ? 'bg-teal-50 border-teal-300 cursor-pointer hover:bg-teal-100' : 'bg-amber-50 border-amber-200'} ${
                        sessionData?.role !== 'dm' ? 'cursor-pointer hover:bg-amber-100 hover:border-amber-400 transition-colors' : ''
                      }`}
                      title={sessionData?.role !== 'dm' ? 'Klicken um Position einzunehmen' : ''}
                    >
                      {(combatPositions[enemy.id]?.offensiv || []).map((hero, idx) => {
                        const isOwnHero = hero === (sessionData?.playerName || sessionData?.ingameName);
                        const canRemove = sessionData?.role === 'dm' || isOwnHero;
                        
                        return (
                          <div 
                            key={idx} 
                            className={`${hero.startsWith('[NPC]') ? 'bg-teal-100 border border-teal-400 text-teal-900' : 'bg-emerald-100 border border-emerald-400 text-emerald-900'} rounded px-2 py-1 text-xs font-semibold flex items-center gap-1 ${
                              sessionData?.role === 'dm' ? 'cursor-pointer hover:bg-emerald-200 transition-colors' : ''
                            }`}
                            onClick={() => {
                              if (sessionData?.role === 'dm') {
                                setSelectedPlayer(hero);
                                setSelectedEnemy(null);
                              }
                            }}
                            title={sessionData?.role === 'dm' ? 'Klick um Spieler-Spezialeffekt zu sehen' : ''}
                          >
                            {hero}
                            {canRemove && (
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  if (sessionData?.role === 'dm') {
                                    removeHeroFromPosition(enemy.id, 'offensiv', hero);
                                  } else {
                                    removeOwnHero();
                                  }
                                }} 
                                className="text-red-600 hover:text-red-800 ml-1"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    
                    {/* Gegner */}
                    <div className="bg-amber-100 border border-amber-300 rounded p-2 min-h-[60px] flex items-center justify-between">
                      <span 
                        className={`font-bold text-amber-900 ${sessionData?.role === 'dm' ? 'cursor-pointer hover:text-amber-600 transition-colors' : ''}`}
                        onClick={() => sessionData?.role === 'dm' && setSelectedEnemy(enemy)}
                        title={sessionData?.role === 'dm' ? 'Klick um Gegner-Details zu sehen' : ''}
                      >
                        {enemy.displayName || enemy.name}
                      </span>
                      {sessionData?.role === 'dm' && (
                        <button 
                          onClick={() => removeFromArena(enemy.id)}
                          className="text-red-600 hover:text-red-800 font-bold text-lg"
                          title="Gegner entfernen"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                
                {/* Plus-Zeile für DM */}
                {sessionData?.role === 'dm' && (
                  <div className="grid grid-cols-5 gap-2 mt-4">
                    <div className="col-span-4"></div>
                    <div className="flex justify-center">
                      <button
                        onClick={() => setShowGegnerModal(true)}
                        className="w-10 h-10 rounded-full bg-red-700 hover:bg-red-800 text-white flex items-center justify-center text-2xl font-bold"
                        title="Gegner hinzufügen"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}
              </div>
              
              {/* DM: Volle Breite / Spieler: Volle Breite (Spezialeffekt) */}
              {sessionData?.role === 'dm' ? (
                <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4" style={{ maxWidth: '900px' }}>
                  {/* DM: Detail-Ansicht - Gegner-Detail oder Spieler-Spezialeffekt */}
                  <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-400 rounded-lg p-4">
                    <h3 className="font-bold text-blue-900 mb-3 text-lg flex items-center gap-2">
                      <span className="text-xl">👁️</span> {selectedEnemy ? 'Gegner-Detail' : selectedPlayer ? 'Spieler-Spezialeffekt' : 'Detail-Ansicht'}
                    </h3>
                    {selectedEnemy ? (
                      // Gegner-Detail anzeigen (editierbar, EnemyBadge-Layout)
                      <ArenaEnemyDetail 
                        enemy={selectedEnemy} 
                        onUpdate={(updatedEnemy) => {
                          updateArenaEnemy(updatedEnemy);
                          setSelectedEnemy(updatedEnemy);
                        }}
                        onClose={() => setSelectedEnemy(null)}
                      />
                    ) : selectedPlayer ? (
                      // Spieler-Spezialeffekt anzeigen (selbe Logik wie rechts)
                      (() => {
                        let playerPosition = null;
                        let enemyName = null;
                        
                        // Finde Position des ausgewählten Spielers
                        Object.keys(combatPositions).forEach(enemyId => {
                          const positions = combatPositions[enemyId];
                          if (positions.fernkampf?.includes(selectedPlayer)) {
                            playerPosition = 'fernkampf';
                            enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
                          } else if (positions.defensiv?.includes(selectedPlayer)) {
                            playerPosition = 'defensiv';
                            enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
                          } else if (positions.bereitschaft?.includes(selectedPlayer)) {
                            playerPosition = 'bereitschaft';
                            enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
                          } else if (positions.offensiv?.includes(selectedPlayer)) {
                            playerPosition = 'offensiv';
                            enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
                          }
                        });
                        
                        if (!playerPosition) {
                          return (
                            <div className="text-center py-8">
                              <p className="text-gray-600 italic">{selectedPlayer} hat noch keine Position eingenommen.</p>
                            </div>
                          );
                        }
                        
                        // Zeige Spezialeffekt
                        if (playerPosition === 'fernkampf') {
                          return (
                            <div className="bg-white/70 rounded-lg p-3 border-2 border-blue-400">
                              <h4 className="font-bold text-blue-900 mb-2">🏹 KAMPFHALTUNG FERNKAMPF</h4>
                              <p className="text-sm text-gray-600 mb-2">Spieler: <span className="font-bold">{selectedPlayer}</span> | Gegen: <span className="font-bold">{enemyName}</span></p>
                              <p className="text-xs text-gray-700 mb-2 italic">Du bleibst dem Gedränge des Kampfes fern, um deine Widersacher aus der Ferne anzugreifen.</p>
                              <ul className="text-xs text-gray-800 space-y-1 mb-2">
                                <li>♦ Nur Fernkampfwaffen möglich</li>
                                <li>♦ Nur Ziel von Fernkampfangriffen</li>
                              </ul>
                              <div className="bg-blue-50 p-2 rounded border border-blue-300 mt-2">
                                <p className="font-semibold text-xs text-blue-900 mb-1">Kampfaufgabe: Schuss vorbereiten</p>
                                <p className="text-xs text-gray-700"><strong>UNTERSUCHEN:</strong> Bei Erfolg (1W) zum nächsten Fernangriff + (1W) pro QS</p>
                              </div>
                            </div>
                          );
                        } else if (playerPosition === 'defensiv') {
                          return (
                            <div className="bg-white/70 rounded-lg p-3 border-2 border-green-400">
                              <h4 className="font-bold text-green-900 mb-2">🛡️ KAMPFHALTUNG DEFENSIV</h4>
                              <p className="text-sm text-gray-600 mb-2">Spieler: <span className="font-bold">{selectedPlayer}</span> | Gegen: <span className="font-bold">{enemyName}</span></p>
                              <p className="text-xs text-gray-700 mb-2 italic">Du kämpfst zurückhaltend und versuchst, dich und andere zu schützen.</p>
                              <ul className="text-xs text-gray-800 space-y-1 mb-2">
                                <li>♦ Nahkampfangriffe gegen dich verlieren (1W)</li>
                                <li>♦ Deine Angriffe verlieren (1W) pro Feind</li>
                              </ul>
                              <div className="bg-green-50 p-2 rounded border border-green-300 mt-2">
                                <p className="font-semibold text-xs text-green-900 mb-1">Kampfaufgabe: Gefährten beschützen</p>
                                <p className="text-xs text-gray-700"><strong>KRIEGSKUNST:</strong> Nächster Angriff gegen beschützten Helden verliert (1W) + (1W) pro QS</p>
                              </div>
                            </div>
                          );
                        } else if (playerPosition === 'bereitschaft') {
                          return (
                            <div className="bg-white/70 rounded-lg p-3 border-2 border-yellow-400">
                              <h4 className="font-bold text-yellow-900 mb-2">⚡ KAMPFHALTUNG BEREITSCHAFT</h4>
                              <p className="text-sm text-gray-600 mb-2">Spieler: <span className="font-bold">{selectedPlayer}</span> | Gegen: <span className="font-bold">{enemyName}</span></p>
                              <p className="text-xs text-gray-700 mb-2 italic">Du kämpfst, ohne dich selbst zu schonen, achtest aber genau auf die Handlungen des Feindes.</p>
                              <ul className="text-xs text-gray-800 space-y-1 mb-2">
                                <li>♦ Keine Vor- oder Nachteile</li>
                              </ul>
                              <div className="bg-yellow-50 p-2 rounded border border-yellow-300 mt-2">
                                <p className="font-semibold text-xs text-yellow-900 mb-1">Kampfaufgabe: Kameraden anspornen</p>
                                <p className="text-xs text-gray-700"><strong>ERMUTIGEN:</strong> Offensiv-Helden erhalten (1W). QS 1: auch Bereitschaft. QS 2+: alle Nahkämpfer</p>
                              </div>
                            </div>
                          );
                        } else if (playerPosition === 'offensiv') {
                          return (
                            <div className="bg-white/70 rounded-lg p-3 border-2 border-red-400">
                              <h4 className="font-bold text-red-900 mb-2">⚔️ KAMPFHALTUNG OFFENSIV</h4>
                              <p className="text-sm text-gray-600 mb-2">Spieler: <span className="font-bold">{selectedPlayer}</span> | Gegen: <span className="font-bold">{enemyName}</span></p>
                              <p className="text-xs text-gray-700 mb-2 italic">Du nutzt jede Gelegenheit für einen Angriff, auch wenn du dabei mit einem Gegenschlag rechnen musst.</p>
                              <ul className="text-xs text-gray-800 space-y-1 mb-2">
                                <li>♦ Deine Angriffswürfe erhalten (1W)</li>
                                <li>♦ Nahkampfangriffe gegen dich erhalten (1W)</li>
                              </ul>
                              <div className="bg-red-50 p-2 rounded border border-red-300 mt-2">
                                <p className="font-semibold text-xs text-red-900 mb-1">Kampfaufgabe: Feind einschüchtern</p>
                                <p className="text-xs text-gray-700"><strong>BEEINDRUCKEN:</strong> Macht-1-Gegner Erschöpft. QS 1: auch Macht-2. QS 2+: alle Gegner</p>
                              </div>
                            </div>
                          );
                        }
                      })()
                    ) : (
                      // Kein Gegner/Spieler ausgewählt
                      <div className="text-center py-12">
                        <p className="text-gray-600 italic mb-2">Klicke auf einen Gegner-Namen oder Spieler-Badge in der Tabelle.</p>
                        <p className="text-sm text-gray-500">• Gegner → Zeigt vollständige Details</p>
                        <p className="text-sm text-gray-500">• Spieler → Zeigt deren Spezialeffekt</p>
                      </div>
                    )}
                  </div>
                  
                  {/* DM: Rechte Spalte - Notizen/Info */}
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
                // Spieler: Nur Spezialeffekt-Feld
                <div className="bg-gradient-to-br from-amber-50 to-yellow-50 border-2 border-amber-400 rounded-lg p-4 mt-6" style={{ maxWidth: '600px' }}>
                  <h3 className="font-bold text-amber-900 mb-3 text-lg flex items-center gap-2">
                    <span className="text-xl">⚔️</span> Dein Spezialeffekt
                  </h3>
                  {(() => {
                    const playerName = sessionData?.playerName || sessionData?.ingameName;
                    let playerPosition = null;
                    let enemyName = null;
                    
                    // Finde Position des Spielers
                    Object.keys(combatPositions).forEach(enemyId => {
                      const positions = combatPositions[enemyId];
                      if (positions.fernkampf?.includes(playerName)) {
                        playerPosition = 'fernkampf';
                        enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
                      } else if (positions.defensiv?.includes(playerName)) {
                        playerPosition = 'defensiv';
                        enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
                      } else if (positions.bereitschaft?.includes(playerName)) {
                        playerPosition = 'bereitschaft';
                        enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
                      } else if (positions.offensiv?.includes(playerName)) {
                        playerPosition = 'offensiv';
                        enemyName = arenaEnemies.find(e => e.id === enemyId)?.displayName || arenaEnemies.find(e => e.id === enemyId)?.name;
                      }
                    });
                    
                    if (!playerPosition) {
                      return (
                        <div className="text-center py-8">
                          <p className="text-gray-600 italic">Du hast noch keine Position eingenommen.</p>
                          <p className="text-sm text-gray-500 mt-2">Klicke auf eine Zelle in der Tabelle, um eine Position zu wählen.</p>
                        </div>
                      );
                    }
                    
                    // Zeige entsprechenden Effekt
                    if (playerPosition === 'fernkampf') {
                      return (
                        <div className="bg-white/70 rounded-lg p-3 border-2 border-blue-400">
                          <h4 className="font-bold text-blue-900 mb-2">🏹 KAMPFHALTUNG FERNKAMPF (HINTEN)</h4>
                          <p className="text-sm text-gray-600 mb-2">Gegen: <span className="font-bold">{enemyName}</span></p>
                          <p className="text-xs text-gray-700 mb-2 italic">Du bleibst dem Gedränge des Kampfes fern, um deine Widersacher aus der Ferne anzugreifen.</p>
                          <ul className="text-xs text-gray-800 space-y-1 mb-2">
                            <li>♦ Nur Fernkampfwaffen möglich</li>
                            <li>♦ Nur Ziel von Fernkampfangriffen</li>
                          </ul>
                          <div className="bg-blue-50 p-2 rounded border border-blue-300 mt-2">
                            <p className="font-semibold text-xs text-blue-900 mb-1">Kampfaufgabe: Schuss vorbereiten</p>
                            <p className="text-xs text-gray-700"><strong>UNTERSUCHEN:</strong> Bei Erfolg (1W) zum nächsten Fernangriff + (1W) pro QS</p>
                          </div>
                        </div>
                      );
                    } else if (playerPosition === 'defensiv') {
                      return (
                        <div className="bg-white/70 rounded-lg p-3 border-2 border-green-400">
                          <h4 className="font-bold text-green-900 mb-2">🛡️ KAMPFHALTUNG DEFENSIV (NAHKAMPF)</h4>
                          <p className="text-sm text-gray-600 mb-2">Gegen: <span className="font-bold">{enemyName}</span></p>
                          <p className="text-xs text-gray-700 mb-2 italic">Du kämpfst zurückhaltend und versuchst, dich und andere zu schützen.</p>
                          <ul className="text-xs text-gray-800 space-y-1 mb-2">
                            <li>♦ Nahkampfangriffe gegen dich verlieren (1W)</li>
                            <li>♦ Deine Angriffe verlieren (1W) pro Feind</li>
                          </ul>
                          <div className="bg-green-50 p-2 rounded border border-green-300 mt-2">
                            <p className="font-semibold text-xs text-green-900 mb-1">Kampfaufgabe: Gefährten beschützen</p>
                            <p className="text-xs text-gray-700"><strong>KRIEGSKUNST:</strong> Nächster Angriff gegen beschützten Helden verliert (1W) + (1W) pro QS</p>
                          </div>
                        </div>
                      );
                    } else if (playerPosition === 'bereitschaft') {
                      return (
                        <div className="bg-white/70 rounded-lg p-3 border-2 border-yellow-400">
                          <h4 className="font-bold text-yellow-900 mb-2">⚡ KAMPFHALTUNG BEREITSCHAFT (NAHKAMPF)</h4>
                          <p className="text-sm text-gray-600 mb-2">Gegen: <span className="font-bold">{enemyName}</span></p>
                          <p className="text-xs text-gray-700 mb-2 italic">Du kämpfst, ohne dich selbst zu schonen, achtest aber genau auf die Handlungen des Feindes.</p>
                          <ul className="text-xs text-gray-800 space-y-1 mb-2">
                            <li>♦ Keine Vor- oder Nachteile</li>
                          </ul>
                          <div className="bg-yellow-50 p-2 rounded border border-yellow-300 mt-2">
                            <p className="font-semibold text-xs text-yellow-900 mb-1">Kampfaufgabe: Kameraden anspornen</p>
                            <p className="text-xs text-gray-700"><strong>ERMUTIGEN:</strong> Offensiv-Helden erhalten (1W). QS 1: auch Bereitschaft. QS 2+: alle Nahkämpfer</p>
                          </div>
                        </div>
                      );
                    } else if (playerPosition === 'offensiv') {
                      return (
                        <div className="bg-white/70 rounded-lg p-3 border-2 border-red-400">
                          <h4 className="font-bold text-red-900 mb-2">⚔️ KAMPFHALTUNG OFFENSIV (NAHKAMPF)</h4>
                          <p className="text-sm text-gray-600 mb-2">Gegen: <span className="font-bold">{enemyName}</span></p>
                          <p className="text-xs text-gray-700 mb-2 italic">Du nutzt jede Gelegenheit für einen Angriff, auch wenn du dabei mit einem Gegenschlag rechnen musst.</p>
                          <ul className="text-xs text-gray-800 space-y-1 mb-2">
                            <li>♦ Deine Angriffswürfe erhalten (1W)</li>
                            <li>♦ Nahkampfangriffe gegen dich erhalten (1W)</li>
                          </ul>
                          <div className="bg-red-50 p-2 rounded border border-red-300 mt-2">
                            <p className="font-semibold text-xs text-red-900 mb-1">Kampfaufgabe: Feind einschüchtern</p>
                            <p className="text-xs text-gray-700"><strong>BEEINDRUCKEN:</strong> Macht-1-Gegner Erschöpft. QS 1: auch Macht-2. QS 2+: alle Gegner</p>
                          </div>
                        </div>
                      );
                    }
                  })()}
                </div>
              )}
            </>
            )}
            </div>
          ) : (
            // Bibliothek-Ansicht (nur für DM)
            <div>
              {/* Library Tab Toggle + Header */}
              {sessionData?.role === 'dm' && (
                <div className="mb-3 space-y-3">
                  {/* Single Toggle Button */}
                  <button
                    onClick={() => { setLibraryTab(prev => prev === 'enemy' ? 'npc' : 'enemy'); setCreating(false); setFilter(''); }}
                    className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-all border ${libraryTab === 'enemy' ? 'bg-red-700 text-white border-red-800 hover:bg-red-800' : 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'}`}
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
                          onChange={(e) => setFilter(e.target.value)}
                          className="pl-7 pr-3 py-2 text-sm bg-white border border-amber-300 rounded outline-none focus:border-amber-500 w-32"
                          data-testid="library-search-input"
                        />
                      </div>
                      <Button
                        onClick={() => { setEditInitial(null); setCreating(true); }}
                        className={`text-white text-xs flex items-center gap-1 ${libraryTab === 'npc' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-700 hover:bg-red-800'}`}
                        size="sm"
                        data-testid="library-create-btn"
                      >
                        <Plus className="w-3 h-3" /> {libraryTab === 'npc' ? 'Neuen NPC erstellen' : 'Neuen Gegner erstellen'}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {creating && sessionData?.role === 'dm' && (
                <div className="mb-5" style={{ width: '480px' }}>
                  <EnemyBadgeEditor initial={editInitial || {}} onSave={handleSaveNew} onCancel={handleCancelNew} />
                </div>
              )}

              {/* Normalized badge list — fixed width, no screen scaling */}
              <div className="space-y-2">
                {filtered.length === 0 && !creating && (
                  <div className="text-amber-700 text-sm">
                    {libraryTab === 'npc'
                      ? 'Keine freundlichen NPCs gespeichert. Erstellen Sie einen neuen NPC.'
                      : 'Keine Gegner gespeichert. Erstellen Sie einen neuen Gegner.'}
                  </div>
                )}
                {filtered.map((enemy) => (
                  <div key={enemy.id} className="flex items-center gap-2" style={{ width: '480px' }}>
                    {/* Pfeil zum Hinzufügen zur Arena */}
                    {sessionData?.role === 'dm' && !deleteMode && (
                      <button
                        onClick={() => addToArena(enemy)}
                        className="flex-shrink-0 p-2 hover:bg-emerald-100 rounded-full transition-colors"
                        title="Zur Arena hinzufügen"
                        data-testid={`add-to-arena-${enemy.id}`}
                      >
                        <ArrowLeft className="w-5 h-5 text-emerald-600" />
                      </button>
                    )}
                    
                    <div className="flex-1 min-w-0">
                      <EnemyBadge
                        data={editingId === enemy.id ? { ...enemy } : enemy}
                        isDM={sessionData?.role === 'dm'}
                        onSelect={() => toast({ title: 'Ausgewählt', description: enemy.name })}
                        onEdit={(en) => setEditingId(en.id)}
                        editing={editingId === enemy.id}
                        onSaveEdit={(updated) => handleSaveInline({ ...updated, id: enemy.id, creatureType: enemy.creatureType })}
                        onCancelEdit={() => setEditingId(null)}
                        deleteMode={deleteMode}
                        isSelected={selectedForDeletion.has(enemy.id)}
                        onToggleSelection={() => toggleSelection(enemy.id)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Modal: Gegner aus Bibliothek hinzufügen */}
      {showGegnerModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-2xl border-2 border-amber-400 max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b border-amber-300 flex justify-between items-center">
              <h3 className="text-lg font-bold text-amber-900">Gegner zur Arena hinzufügen</h3>
              <button onClick={() => setShowGegnerModal(false)} className="text-amber-600 hover:text-amber-900 text-2xl font-bold">×</button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              {enemies.length === 0 ? (
                <p className="text-amber-700 text-center py-8">Keine Gegner in der Bibliothek. Erstellen Sie zuerst Gegner.</p>
              ) : (
                <div className="space-y-2">
                  {enemies.map((enemy) => (
                    <div
                      key={enemy.id}
                      onClick={() => addGegnerFromModal(enemy)}
                      className="p-3 bg-amber-50 border border-amber-300 rounded hover:bg-amber-100 cursor-pointer transition-colors"
                    >
                      <div className="font-bold text-amber-900">{enemy.name}</div>
                      <div className="text-sm text-amber-700">{enemy.eigenschaften}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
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

      {/* ===== MODAL: Ereignisname beim Kampfende ===== */}
      {showCloseModal && (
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
              value={closingEventName}
              onChange={(e) => setClosingEventName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && closeCombatAndArchive()}
              placeholder="z. B. Kampf bei den Ruinen..."
              className="w-full px-4 py-2 border border-amber-300 rounded-lg text-sm outline-none focus:border-amber-500 bg-white/80 mb-4"
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => { setShowCloseModal(false); setClosingEventName(''); }}
                className="px-4 py-2 rounded-lg border border-amber-300 text-amber-700 text-sm hover:bg-amber-100 transition-colors"
              >
                Abbrechen
              </button>
              <button
                onClick={closeCombatAndArchive}
                className="px-5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white font-bold text-sm transition-colors"
              >
                Archivieren
              </button>
            </div>
            <div className="flex items-center justify-center gap-1 mt-4 text-amber-400/60 text-[10px] tracking-[0.3em] select-none">
              <span>◈</span><span className="flex-1 border-t border-amber-300" /><span>✦</span><span className="flex-1 border-t border-amber-300" /><span>◈</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Arena;
