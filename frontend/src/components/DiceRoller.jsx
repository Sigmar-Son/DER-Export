import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Separator } from './ui/separator';
import { Dice6, Users, Zap, Shield, AlertTriangle, Target, ScrollText, BookOpen, Feather, Swords, MapPin, ChevronRight, Clock, LibraryBig } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { DiceService, sseManager } from '../services/diceService';
import { SessionService } from '../services/sessionService';
import ActiveUsers from './ActiveUsers';
import Logbook from './Logbook';
import CharacterSheet from './CharacterSheet';
import Wiki from './Wiki';
import Story from './Story';
import Library from './Library';
import { ProtocolDraw } from './ProtocolDraw';
import Arena from './Arena';
import EventHub from './EventHub';
import MusicPlayer from './MusicPlayer';
import HuntBar from './HuntBar';
import PatronPortrait from './PatronPortrait';

const NEXT_DICE_MODE = { standard: 'frei', frei: 'zufall', zufall: 'standard' };
const nextDiceMode = (mode, isDM) => (isDM ? NEXT_DICE_MODE[mode] : mode === 'standard' ? 'frei' : 'standard');
const DICE_MODE_LABELS = { standard: 'Standard', frei: 'Frei', zufall: 'Los' };
const DICE_MODE_TITLES = { standard: 'Würfelkonfiguration', frei: 'Freies Würfeln', zufall: 'Protokoll-Los' };

const DiceRoller = ({ onNavigate, sessionData, setSessionData }) => {
  const [numD6, setNumD6] = useState(2);
  const [isPreferred, setIsPreferred] = useState(false);
  const [isDisadvantaged, setIsDisadvantaged] = useState(false);
  const [isDesperate, setIsDesperate] = useState(false);
  const [isExhausted, setIsExhausted] = useState(false);
  const [isSecretRoll, setIsSecretRoll] = useState(false); // Verdecktes Würfeln für DM
  const [diceMode, setDiceMode] = useState('standard'); // 'standard' | 'frei' | 'zufall'
  const [freeD6, setFreeD6] = useState(1);
  const [freeD12, setFreeD12] = useState(0);
  const [freeResult, setFreeResult] = useState(null);
  const [currentResult, setCurrentResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [isRolling, setIsRolling] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [activeTab, setActiveTab] = useState('logbook');
  const [forceUpdate, setForceUpdate] = useState(0);
  const [dmViewPlayer, setDmViewPlayer] = useState(null); // {id, ingameName}
  const [showArenaNotification, setShowArenaNotification] = useState(false); // Ausrufezeichen für Arena
  const [activeEvents, setActiveEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [eventDropdownOpen, setEventDropdownOpen] = useState(false);
  
  // Auto-save system for tab switching
  const [currentTabSaveFunc, setCurrentTabSaveFunc] = useState(null);

  const loadHistory = async () => {
    if (!sessionData?.sessionId) return;
    setIsLoadingHistory(true);
    try {
      const historyData = await DiceService.getDiceHistory(sessionData.sessionId);
      setHistory(historyData);
    } catch (error) {
      toast({ title: 'Fehler', description: error.message, variant: 'destructive' });
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const loadCurrentResult = async () => {
    if (!sessionData?.sessionId) return;
    try {
      const latestResult = await DiceService.getLatestResult(sessionData.sessionId);
      setCurrentResult(latestResult);
    } catch (error) {
      // no toast here
    }
  };

  useEffect(() => {
    const initData = async () => {
      await loadHistory();
      await loadCurrentResult();
    };
    initData();

    let unsubscribe = null;
    if (sessionData?.sessionId) {
      unsubscribe = sseManager.subscribe(
        sessionData.sessionId,
        async (eventData) => {
          if (eventData.type === '_reconnected') {
            // Refetch all state after reconnect
            try { await loadHistory(); await loadCurrentResult(); loadActiveEvents(); } catch (_) { /* safe */ }
            try {
              const updatedSession = await SessionService.getSession(sessionData.sessionId);
              setSessionData(prev => ({ ...prev, backendSession: updatedSession, _userJoinedTimestamp: Date.now() }));
            } catch (_) { /* safe */ }
            return;
          }
          if (eventData.type === 'dice_roll') {
            try {
              await loadHistory();
              await loadCurrentResult();
            } catch {}
          } else if (eventData.type === 'user_joined') {
            if (sessionData?.backendSession) {
              try {
                const updatedSession = await SessionService.getSession(sessionData.sessionId);
                setSessionData(prev => ({ ...prev, backendSession: updatedSession, _userJoinedTimestamp: Date.now() }));
              } catch {}
            }
          } else if (['event_created', 'event_updated', 'event_archived'].includes(eventData.type)) {
            loadActiveEvents();
          }
        }
      );
    }
    return () => { if (unsubscribe) unsubscribe(); };
  }, [sessionData?.sessionId]);

  // Prüfe Arena-Notification für Spieler
  useEffect(() => {
    if (sessionData?.role !== 'dm') {
      const sid = sessionData?.sessionId || sessionData?.id;
      if (sid) {
        const combatTimestamp = localStorage.getItem(`arena_combat_${sid}`);
        const lastVisit = localStorage.getItem(`arena_visit_${sid}`);
        
        if (combatTimestamp && (!lastVisit || parseInt(lastVisit) < parseInt(combatTimestamp))) {
          setShowArenaNotification(true);
        }
      }
    }
  }, [sessionData]);

  // Entferne Notification wenn Arena-Tab geöffnet wird
  useEffect(() => {
    if (activeTab === 'arena' && showArenaNotification) {
      const sid = sessionData?.sessionId || sessionData?.id;
      if (sid) {
        localStorage.setItem(`arena_visit_${sid}`, new Date().getTime().toString());
        setShowArenaNotification(false);
      }
    }
  }, [activeTab]);

  const handleSelectPlayerForDM = (player) => {
    if (sessionData?.role !== 'dm') return;
    setDmViewPlayer(player); // {id, ingameName}
    handleTabSwitch('character');
  };

  // Auto-save beim Tab-Wechsel
  const handleTabSwitch = async (newTab) => {
    // Aktuellen Tab-Inhalt speichern, falls Auto-Save-Funktion vorhanden
    if (currentTabSaveFunc) {
      try {
        await currentTabSaveFunc();
        console.log('✅ Auto-save completed for tab:', activeTab);
      } catch (error) {
        console.warn('❌ Auto-save failed for tab:', activeTab, error);
        toast({
          title: 'Speicherung fehlgeschlagen',
          description: 'Ihre Änderungen konnten nicht automatisch gespeichert werden.',
          variant: 'destructive'
        });
      }
    }
    
    // Zu neuem Tab wechseln
    setActiveTab(newTab);
    setCurrentTabSaveFunc(null); // Reset für neuen Tab
  };

  // Callback für Child-Komponenten, um Auto-Save-Funktion zu registrieren
  const handleTabSaveRegistration = useCallback((saveFunc) => {
    setCurrentTabSaveFunc(() => saveFunc);
  }, []);

  const loadActiveEvents = useCallback(async () => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/sessions/${sid}/events`);
      const data = await res.json();
      const active = Array.isArray(data) ? data.filter(e => e.status !== 'archiviert') : [];
      setActiveEvents(active);
      setSelectedEventId(prev => prev && active.find(e => e.id === prev) ? prev : null);
    } catch (e) {
      console.error('Fehler beim Laden der Events:', e);
    }
  }, [sessionData?.sessionId, sessionData?.id]);

  const handleCreateEventTab = async (type) => {
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    setEventDropdownOpen(false);
    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/sessions/${sid}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType: type, eventName: '' }),
      });
      const created = await res.json();
      setActiveEvents(prev => [created, ...prev]);
      setSelectedEventId(created.id);
      handleTabSwitch('arena');
    } catch (e) {
      console.error('Fehler beim Erstellen des Events:', e);
    }
  };

  const handleArchiveEvent = async (e, eventId) => {
    e.stopPropagation();
    const sid = sessionData?.sessionId || sessionData?.id;
    if (!sid) return;
    const ev = activeEvents.find(evt => evt.id === eventId);
    try {
      await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/sessions/${sid}/events/${eventId}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventName: ev?.eventName || '' }),
      });
      const remaining = activeEvents.filter(evt => evt.id !== eventId);
      setActiveEvents(remaining);
      if (selectedEventId === eventId) {
        const sorted = [...remaining].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        setSelectedEventId(sorted.length > 0 ? sorted[0].id : null);
      }
    } catch (err) {
      console.error('Fehler beim Archivieren:', err);
    }
  };

  const handleEventArchived = useCallback(() => {
    setSelectedEventId(null);
    loadActiveEvents();
  }, [loadActiveEvents]);

  // Events laden wenn Session sich ändert
  useEffect(() => { loadActiveEvents(); }, [loadActiveEvents]);

  // Ältestes Event automatisch auswählen wenn man ZUM Event-Reiter wechselt (nicht wenn schon drin)
  const prevTabRef = useRef(null);
  useEffect(() => {
    const wasOnArena = prevTabRef.current === 'arena';
    prevTabRef.current = activeTab;
    if (activeTab === 'arena' && !wasOnArena && activeEvents.length > 0 && !selectedEventId) {
      const sorted = [...activeEvents].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      setSelectedEventId(sorted[0].id);
    }
  }, [activeTab, activeEvents, selectedEventId]);

  const rollDice = async () => {
    if (isRolling || !sessionData?.sessionId) return;
    
    setIsRolling(true);
    try {
      const config = {
        numD6,
        isPreferred,
        isDisadvantaged,
        isDesperate,
        isExhausted,
        isSecretRoll: sessionData?.role === 'dm' ? isSecretRoll : false,
        rolledBy: sessionData?.role === 'dm' ? 'Dungeonmaster' : (sessionData?.playerName || 'Unbekannt')
      };
      
      const result = await DiceService.rollDice(config, sessionData.sessionId);
      setCurrentResult(result);
      await loadHistory();
      
      toast({
        title: 'Gewürfelt!',
        description: `Endergebnis: ${result.total}${result.isCritical ? ' (Kritischer Treffer!)' : ''}`
      });
    } catch (error) {
      console.error('Dice roll failed:', error);
      toast({ title: 'Fehler beim Würfeln', description: error.message || 'Unbekannter Fehler', variant: 'destructive' });
    } finally {
      setIsRolling(false);
    }
  };

  const rollFreeDice = async () => {
    if (isRolling || !sessionData?.sessionId || (freeD6 === 0 && freeD12 === 0)) return;
    setIsRolling(true);
    try {
      const rolledBy = sessionData?.role === 'dm' ? 'Dungeonmaster' : (sessionData?.playerName || 'Unbekannt');
      const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/dice/roll-free/${sessionData.sessionId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numD6: freeD6, numD12: freeD12, rolledBy }),
      });
      const result = await res.json();
      setFreeResult(result);
      setCurrentResult(result);
      await loadHistory();
      toast({ title: 'Gewürfelt!', description: `Freier Wurf: ${result.total}` });
    } catch (error) {
      toast({ title: 'Fehler', description: 'Würfeln fehlgeschlagen', variant: 'destructive' });
    } finally {
      setIsRolling(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-950 via-stone-900 to-red-950 flex">
      {/* Left Side - Tabs Content */}
      <div className="flex-1 p-6 pr-2">
        {/* Header with Patron Portrait */}
        <div className="flex items-start gap-4 mb-6">
          <PatronPortrait sessionData={sessionData} />
          <div className="flex-1 text-center pt-4">
            <h1 className="text-3xl font-bold text-amber-200 mb-2 font-serif drop-shadow-lg">
              {sessionData?.partyName || 'Der Eine Ring - Würfeltool'}
            </h1>
            {sessionData?.role === 'dm' && dmViewPlayer && (
              <div className="text-amber-300 text-sm">Anzeigen: {dmViewPlayer.ingameName}</div>
            )}
          </div>
        </div>

        {/* Active Users Display with DM selection */}
        <ActiveUsers 
          sessionData={sessionData} 
          backendSession={sessionData?.backendSession}
          onSelectPlayer={handleSelectPlayerForDM}
        />

        {/* Hunt Bar — Jagdwert / Schwellenwert */}
        <HuntBar sessionData={sessionData} />

        {/* Tab Navigation */}
        <div className="mb-0">
          <div className="flex border-b border-amber-700/40">
            <button
              onClick={(e) => {
                e.preventDefault();
                handleTabSwitch('logbook');
                if (sessionData?.role === 'dm') setDmViewPlayer(null);
              }}
              className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all ${
                activeTab === 'logbook'
                  ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/30'
                  : 'text-amber-300 hover:text-amber-200 hover:bg-amber-900/20'
              }`}
            >
              <ScrollText className="w-4 h-4" />
              Logbuch
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                handleTabSwitch('character');
              }}
              className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all ${
                activeTab === 'character'
                  ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/30'
                  : 'text-amber-300 hover:text-amber-200 hover:bg-amber-900/20'
              }`}
            >
              <Users className="w-4 h-4" />
              Charakterbogen {sessionData?.role === 'dm' && dmViewPlayer && `(${dmViewPlayer.ingameName})`}
            </button>
            <div
              className="relative"
              onMouseEnter={() => setEventDropdownOpen(true)}
              onMouseLeave={() => setEventDropdownOpen(false)}
            >
              <button
                onClick={(e) => {
                  e.preventDefault();
                  handleTabSwitch('arena');
                  if (sessionData?.role === 'dm') setDmViewPlayer(null);
                }}
                className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all relative ${
                  activeTab === 'arena'
                    ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/30'
                    : 'text-amber-300 hover:text-amber-200 hover:bg-amber-900/20'
                }`}
                data-testid="event-tab-btn"
              >
                <Dice6 className="w-4 h-4" />
                Event
                {showArenaNotification && sessionData?.role !== 'dm' && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                  </span>
                )}
              </button>
              {/* DM Hover-Dropdown */}
              {sessionData?.role === 'dm' && eventDropdownOpen && (
                <div className="absolute left-0 top-full flex flex-col bg-amber-950 border border-amber-700 rounded-b-lg shadow-xl z-50 min-w-[180px]">
                  {/* Neues Event mit Untermenü */}
                  <div className="relative group/newevent border-b border-amber-800">
                    <button className="w-full px-4 py-2.5 text-left text-sm text-amber-200 hover:bg-amber-800/60 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className="text-amber-400 text-xs font-bold">+</span> Neues Event
                      </span>
                      <ChevronRight className="w-3 h-3 text-amber-500" />
                    </button>
                    <div className="absolute left-full top-0 hidden group-hover/newevent:flex flex-col bg-amber-950 border border-amber-700 rounded-r shadow-xl z-50 min-w-[140px]">
                      <button
                        onClick={() => handleCreateEventTab('kampf')}
                        className="px-4 py-2.5 text-left text-sm text-amber-200 hover:bg-amber-800 flex items-center gap-2 border-b border-amber-800"
                        data-testid="create-kampf-tab"
                      >
                        <Swords className="w-3.5 h-3.5 text-red-400" /> Kampf
                      </button>
                      <button
                        onClick={() => handleCreateEventTab('reise')}
                        className="px-4 py-2.5 text-left text-sm text-amber-200 hover:bg-amber-800 flex items-center gap-2"
                        data-testid="create-reise-tab"
                      >
                        <MapPin className="w-3.5 h-3.5 text-emerald-400" /> Reise
                      </button>
                    </div>
                  </div>
                  {/* Event Historie */}
                  <button
                    onClick={() => { setEventDropdownOpen(false); setSelectedEventId(null); handleTabSwitch('arena'); }}
                    className="px-4 py-2.5 text-left text-sm text-amber-200 hover:bg-amber-800/60 flex items-center gap-2"
                    data-testid="event-historie-btn"
                  >
                    <Clock className="w-3.5 h-3.5 text-amber-400" /> Event Historie
                  </button>
                </div>
              )}
            </div>
            <button
              onClick={(e) => {
                e.preventDefault();
                handleTabSwitch('wiki');
                if (sessionData?.role === 'dm') setDmViewPlayer(null);
              }}
              className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all ${
                activeTab === 'wiki'
                  ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/30'
                  : 'text-amber-300 hover:text-amber-200 hover:bg-amber-900/20'
              }`}
              data-testid="wiki-tab-btn"
            >
              <BookOpen className="w-4 h-4" />
              Regeln
            </button>
            {sessionData?.role === 'dm' && (
              <button
                onClick={(e) => {
                  e.preventDefault();
                  console.log('Story button clicked!');
                  handleTabSwitch('story');
                  console.log('activeTab set to story');
                  setDmViewPlayer(null);
                }}
                className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all ${
                  activeTab === 'story'
                    ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/30'
                    : 'text-amber-300 hover:text-amber-200 hover:bg-amber-900/20'
                }`}
              >
                <Feather className="w-4 h-4" />
                Die Story
              </button>
            )}
            {sessionData?.role === 'dm' && (
              <button
                onClick={(e) => { e.preventDefault(); handleTabSwitch('library'); setDmViewPlayer(null); }}
                className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all ${
                  activeTab === 'library'
                    ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/30'
                    : 'text-amber-300 hover:text-amber-200 hover:bg-amber-900/20'
                }`}
                data-testid="library-tab-btn"
              >
                <LibraryBig className="w-4 h-4" />
                Bibliothek
              </button>
            )}
          </div>
        </div>

        {/* Event Tab Strip – nur sichtbar im Event-Reiter */}
        {activeTab === 'arena' && (
          <div className="flex items-stretch border-b border-amber-700/60 bg-amber-950/40 mb-4 overflow-x-auto">
            {[...activeEvents]
              .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
              .map(ev => (
                <button
                  key={ev.id}
                  onClick={() => setSelectedEventId(ev.id)}
                  className={`group/tab flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium border-r border-amber-800/40 transition-all whitespace-nowrap ${
                    selectedEventId === ev.id
                      ? 'bg-amber-900/60 text-amber-100 border-b-2 border-b-amber-400 -mb-px'
                      : 'text-amber-500 hover:text-amber-200 hover:bg-amber-900/30'
                  }`}
                  data-testid={`event-tab-${ev.id}`}
                >
                  {ev.eventType === 'kampf'
                    ? <Swords className="w-3 h-3 text-red-400 flex-shrink-0" />
                    : <MapPin className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                  }
                  <span className="max-w-[120px] truncate">
                    {ev.eventName || (ev.eventType === 'kampf' ? 'Kampf' : 'Reise')}
                  </span>
                  {sessionData?.role === 'dm' && (
                    <span
                      onClick={(e) => handleArchiveEvent(e, ev.id)}
                      className="ml-1 opacity-0 group-hover/tab:opacity-100 text-amber-600 hover:text-red-400 transition-opacity leading-none"
                      data-testid={`event-close-${ev.id}`}
                      title="Event abschließen"
                    >×</span>
                  )}
                </button>
              ))}
            {activeEvents.length === 0 && (
              <span className="px-4 py-1.5 text-amber-700 text-xs italic self-center">
                Keine aktiven Events — über "Event" Menü ein neues erstellen
              </span>
            )}
          </div>
        )}

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'logbook' && (
            <Logbook sessionData={sessionData} onTabSave={handleTabSaveRegistration} />
          )}
          {activeTab === 'character' && (
            sessionData?.role === 'dm' ? (
              (() => {
                const allProfiles = (sessionData?.backendSession?.profiles || []).filter(p => p.role === 'player');
                return (
                  <div>
                    {/* Dropdown für Charakterauswahl */}
                    <div className="mb-4 flex items-center gap-3">
                      <label className="text-amber-300 text-sm font-semibold whitespace-nowrap">Charakterbogen von:</label>
                      <select
                        value={dmViewPlayer?.id || ''}
                        onChange={(e) => {
                          const profile = allProfiles.find(p => p.id === e.target.value);
                          setDmViewPlayer(profile ? { id: profile.id, ingameName: profile.ingameName } : null);
                        }}
                        className="bg-amber-950/60 border border-amber-700/60 text-amber-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 min-w-[200px]"
                        data-testid="dm-character-select"
                      >
                        <option value="">— Spieler wählen —</option>
                        {allProfiles.map(p => (
                          <option key={p.id} value={p.id}>{p.ingameName}{p.culture ? ` (${p.culture})` : ''}</option>
                        ))}
                      </select>
                    </div>
                    {dmViewPlayer ? (
                      <CharacterSheet 
                        sessionData={sessionData} 
                        readOnly={true}
                        viewAsPlayerId={dmViewPlayer.id}
                        viewAsPlayerName={dmViewPlayer.ingameName}
                        onTabSave={handleTabSaveRegistration}
                      />
                    ) : (
                      <div className="text-center py-12">
                        <div className="bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-200 rounded-lg p-8 max-w-md mx-auto">
                          <Users className="w-12 h-12 text-amber-600 mx-auto mb-4" />
                          <h3 className="text-amber-900 text-lg font-semibold mb-2">Kein Spieler ausgewählt</h3>
                          <p className="text-amber-700 text-sm">
                            Wähle einen Spieler aus dem Dropdown oben, um dessen Charakterbogen einzusehen.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <CharacterSheet 
                sessionData={sessionData} 
                readOnly={false}
                onTabSave={handleTabSaveRegistration}
              />
            )
          )}
          {activeTab === 'arena' && (
            <EventHub
              sessionData={sessionData}
              onTabSave={handleTabSaveRegistration}
              selectedEventId={selectedEventId}
              selectedEvent={activeEvents.find(e => e.id === selectedEventId) || null}
              onArchived={handleEventArchived}
            />
          )}
          {activeTab === 'wiki' && (
            <Wiki sessionData={sessionData} />
          )}
          {activeTab === 'story' && sessionData?.role === 'dm' && (
            <Story sessionData={sessionData} onTabSave={handleTabSaveRegistration} />
          )}
          {activeTab === 'library' && sessionData?.role === 'dm' && (
            <Library sessionData={sessionData} />
          )}
        </div>
      </div>

      {/* Right Side - Fixed Dice Tool */}
      <div className="w-96 bg-gradient-to-b from-amber-900/20 to-red-900/20 border-l border-amber-700/40 p-4 overflow-y-auto">
        {/* Music Player (für alle - DM steuert, Spieler hören) */}
        <MusicPlayer sessionData={sessionData} />
        
        {/* Dice Configuration */}
        <Card className="mb-4 bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-xl">
          <CardHeader className="relative pb-2">
            {/* Mode toggle — top right */}
            <button
              onClick={() => { setDiceMode(m => nextDiceMode(m, sessionData?.role === 'dm')); setFreeResult(null); }}
              className="absolute top-3 right-3 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded transition-colors"
              style={{
                background: diceMode !== 'standard' ? '#b45309' : '#92400e40',
                color: diceMode !== 'standard' ? '#fff' : '#92400e',
                border: '1px solid #b4530980',
              }}
              data-testid="dice-mode-toggle"
            >
              {DICE_MODE_LABELS[nextDiceMode(diceMode, sessionData?.role === 'dm')]}
            </button>
            <CardTitle className="text-amber-900 text-lg">
              {DICE_MODE_TITLES[diceMode]}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {diceMode === 'zufall' && sessionData?.role === 'dm' ? (
              <ProtocolDraw sessionData={sessionData} showButton />
            ) : diceMode === 'standard' ? (
              <>
                <div>
                  <Label htmlFor="numD6" className="text-amber-800">Anzahl Fertigkeitswürfel (W6)</Label>
                  <Input id="numD6" type="number" min="0" max="6" value={numD6} onChange={(e) => setNumD6(parseInt(e.target.value) || 0)} className="bg-white border-amber-300 focus:border-amber-500 text-black" />
                </div>
                <Separator className="bg-amber-300" />
                <div className="space-y-3">
                  <h3 className="text-amber-800 font-semibold">Würfelbedingungen</h3>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="preferred" checked={isPreferred} onChange={(e) => { setIsPreferred(e.target.checked); if (e.target.checked) setIsDisadvantaged(false); }} className="w-4 h-4 text-amber-600 bg-amber-50 border-amber-300 rounded focus:ring-amber-500" />
                    <Label htmlFor="preferred" className="text-amber-800 flex items-center gap-2">
                      <Zap className="w-4 h-4 text-green-600" /> Bevorzugt
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="disadvantaged" checked={isDisadvantaged} onChange={(e) => { setIsDisadvantaged(e.target.checked); if (e.target.checked) setIsPreferred(false); }} className="w-4 h-4 text-amber-600 bg-amber-50 border-amber-300 rounded focus:ring-amber-500" />
                    <Label htmlFor="disadvantaged" className="text-amber-800 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-orange-600" /> Benachteiligt
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="desperate" checked={isDesperate} onChange={(e) => setIsDesperate(e.target.checked)} className="w-4 h-4 text-amber-600 bg-amber-50 border-amber-300 rounded focus:ring-amber-500" />
                    <Label htmlFor="desperate" className="text-amber-800 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600" /> Verzweifelt
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input type="checkbox" id="exhausted" checked={isExhausted} onChange={(e) => setIsExhausted(e.target.checked)} className="w-4 h-4 text-amber-600 bg-amber-50 border-amber-300 rounded focus:ring-amber-500" />
                    <Label htmlFor="exhausted" className="text-amber-800 flex items-center gap-2">
                      <Target className="w-4 h-4 text-gray-600" /> Erschöpft
                    </Label>
                  </div>
                  {sessionData?.role === 'dm' && (
                    <div className="flex items-center space-x-2">
                      <input type="checkbox" id="secretRoll" checked={isSecretRoll} onChange={(e) => setIsSecretRoll(e.target.checked)} className="w-4 h-4 text-amber-600 bg-amber-50 border-amber-300 rounded focus:ring-amber-500" />
                      <Label htmlFor="secretRoll" className="text-amber-800 flex items-center gap-2">
                        <ScrollText className="w-4 h-4 text-purple-600" /> Verdeckt würfeln
                      </Label>
                    </div>
                  )}
                </div>
                <Button onClick={rollDice} disabled={isRolling} className="w-full bg-red-700 hover:bg-red-800 text-white font-bold py-3 text-lg">{isRolling ? 'Würfelt...' : 'Würfeln'}</Button>
              </>
            ) : (
              <>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <Label htmlFor="freeD6" className="text-amber-800 text-sm">W6</Label>
                    <Input id="freeD6" type="number" min="0" max="99" value={freeD6} onChange={(e) => setFreeD6(Math.max(0, parseInt(e.target.value) || 0))} className="bg-white border-amber-300 focus:border-amber-500 text-black" data-testid="free-d6-input" />
                  </div>
                  <div className="flex-1">
                    <Label htmlFor="freeD12" className="text-amber-800 text-sm">W12</Label>
                    <Input id="freeD12" type="number" min="0" max="99" value={freeD12} onChange={(e) => setFreeD12(Math.max(0, parseInt(e.target.value) || 0))} className="bg-white border-amber-300 focus:border-amber-500 text-black" data-testid="free-d12-input" />
                  </div>
                </div>
                <Button onClick={rollFreeDice} disabled={isRolling || (freeD6 === 0 && freeD12 === 0)} className="w-full bg-red-700 hover:bg-red-800 text-white font-bold py-3 text-lg" data-testid="free-roll-btn">{isRolling ? 'Würfelt...' : 'Würfeln'}</Button>
              </>
            )}
          </CardContent>
        </Card>

        {diceMode !== 'zufall' && <ProtocolDraw sessionData={sessionData} showButton={false} />}

        {/* Free Roll Result */}
        {diceMode === 'frei' && freeResult && (
          <Card className="mb-4 bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-xl">
            <CardContent>
              <div className="text-left mb-4">
                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-lg font-semibold text-amber-900">Freies Ergebnis</h3>
                  <div className="text-sm font-bold text-amber-800">{freeResult.rolledBy}</div>
                </div>
                <div className="text-2xl font-bold text-amber-900 mb-4 text-center">{freeResult.total}</div>
                {freeResult.w12Rolls && freeResult.w12Rolls.length > 0 && (
                  <div className="mb-3">
                    <h4 className="text-sm font-bold text-amber-800 mb-2">W12</h4>
                    <div className="flex gap-2 flex-wrap">
                      {freeResult.w12Rolls.map((roll, i) => (
                        <div key={`fd12-${i}`} className="w-8 h-8 flex items-center justify-center text-sm font-bold rounded border-2 bg-amber-100 border-amber-700 text-amber-900">{roll}</div>
                      ))}
                    </div>
                  </div>
                )}
                {freeResult.d6Rolls && freeResult.d6Rolls.length > 0 && (
                  <div className="mb-3">
                    <h4 className="text-sm font-bold text-amber-800 mb-2">W6</h4>
                    <div className="flex gap-2 flex-wrap">
                      {freeResult.d6Rolls.map((roll, i) => (
                        <div key={`fd6-${i}`} className="w-8 h-8 flex items-center justify-center text-sm font-bold rounded border-2 bg-blue-100 border-blue-700 text-blue-900">{roll}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Current Result (Standard mode) */}
        {diceMode === 'standard' && currentResult && !currentResult.isFreeRoll && (
          <Card className="mb-4 bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-xl">
            <CardContent>
              <div className="text-left mb-4">
                {/* Header with title and player name */}
                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-lg font-semibold text-amber-900">Aktuelles Ergebnis</h3>
                  <div className="text-sm font-bold text-amber-800">{currentResult.rolledBy}</div>
                </div>
                
                {/* Check if this is a secret roll for players */}
                {currentResult.isSecretRoll && sessionData?.role !== 'dm' ? (
                  <div className="text-center py-8">
                    <ScrollText className="w-12 h-12 mx-auto mb-4 text-purple-600" />
                    <div className="text-lg font-bold text-purple-800 italic">
                      Alea iacta est - Das Schicksal ist entschieden
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Main result */}
                    <div className="text-2xl font-bold text-amber-900 mb-4 text-center">{currentResult.total}</div>
                
                {/* Quality level styled like dice headers */}
                <div className="mb-3">
                  <h4 className="text-sm font-bold text-amber-800 mb-2">Qualitätsstufe</h4>
                  <div className="flex gap-2">
                    <div className="w-8 h-8 flex items-center justify-center text-sm font-bold rounded border-2 bg-yellow-100 border-yellow-700 text-yellow-900">
                      {currentResult.qualityLevel}
                    </div>
                  </div>
                </div>
                
                {/* Heldenwürfel */}
                <div className="mb-3">
                  <h4 className="text-sm font-bold text-amber-800 mb-2">Heldenwürfel</h4>
                  <div className="flex gap-2">
                    {currentResult.w12Rolls && currentResult.w12Rolls.map((roll, index) => {
                      // Korrekte Logik für Pasch bei bevorzugt/benachteiligt
                      let isIgnored = false;
                      
                      if (currentResult.w12Rolls.length > 1) {
                        // Bei mehreren Würfeln: Prüfe ob dieser spezifische Würfel (per Index) ignoriert wird
                        const [first, second] = currentResult.w12Rolls;
                        
                        if (first === second) {
                          // Pasch: Nur den zweiten Würfel (Index 1) rot färben
                          isIgnored = index === 1;
                        } else {
                          // Unterschiedliche Werte: Der Würfel der nicht dem finalen Wert entspricht ist ignoriert
                          isIgnored = roll !== currentResult.w12Final;
                        }
                      }
                      
                      return (
                        <div
                          key={`w12-${index}`}
                          className={`w-8 h-8 flex items-center justify-center text-sm font-bold rounded border-2 ${
                            isIgnored
                              ? 'bg-red-200 border-red-600 text-red-900' 
                              : 'bg-amber-100 border-amber-700 text-amber-900'
                          }`}
                        >
                          {roll}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Fertigkeitswürfel */}
                <div className="mb-3">
                  <h4 className="text-sm font-bold text-amber-800 mb-2">Fertigkeitswürfel</h4>
                  <div className="flex gap-2 flex-wrap">
                    {currentResult.d6Rolls && currentResult.d6Rolls.map((roll, index) => {
                      // Prüfe ob dieser Würfel ignoriert wird (bei erschöpft: 1,2,3)
                      const isIgnored = currentResult.d6Ignored && currentResult.d6Ignored.includes(roll);
                      const isUsed = currentResult.d6Final && currentResult.d6Final.includes(roll);
                      
                      return (
                        <div
                          key={`d6-${index}`}
                          className={`w-8 h-8 flex items-center justify-center text-sm font-bold rounded border-2 ${
                            isIgnored || !isUsed
                              ? 'bg-red-200 border-red-600 text-red-900'
                              : 'bg-amber-100 border-amber-700 text-amber-900'
                          }`}
                        >
                          {roll}
                        </div>
                      );
                    })}
                  </div>
                </div>
                
                    {/* Kritischer Treffer - unten links nach Fertigkeitswürfeln */}
                    {currentResult.isCritical && (
                      <div className="text-sm font-bold text-red-600 mt-2">
                        🎯 Kritischer Treffer! 
                      </div>
                    )}
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* History */}
        <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-xl">
          <CardHeader>
            <CardTitle className="text-amber-900 text-lg">Würfelhistorie</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingHistory ? (
              <div className="text-center text-amber-700 py-4">
                <div className="w-6 h-6 mx-auto mb-2 border-2 border-amber-700 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-sm">Lade Historie...</p>
              </div>
            ) : history.length > 0 ? (
              <div className="space-y-3">
                {history.map((result, idx) => (
                  <div key={`history-${idx}`} className="p-3 bg-amber-50 rounded-lg border border-amber-300">
                    {/* Secret Roll check for history */}
                    {result.isSecretRoll && sessionData?.role !== 'dm' ? (
                      <div className="text-center py-4">
                        <ScrollText className="w-8 h-8 mx-auto mb-2 text-purple-600" />
                        <div className="text-sm font-bold text-purple-800 italic">
                          Alea iacta est - Das Schicksal ist entschieden
                        </div>
                        <div className="text-xs text-amber-600 mt-2">{result.rolledBy}</div>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-amber-800 font-semibold">{result.rolledBy}{result.isFreeRoll ? ' (Frei)' : ''}</span>
                          <span className="text-2xl font-bold text-amber-900">{result.total}</span>
                        </div>
                    
                    {result.isFreeRoll ? (
                      <div className="mb-2 space-y-2">
                        {result.w12Rolls && result.w12Rolls.length > 0 && (
                          <div>
                            <div className="text-xs font-medium text-amber-800 mb-1">W12</div>
                            <div className="flex gap-1 flex-wrap">
                              {result.w12Rolls.map((roll, index) => (
                                <div key={`h-fw12-${idx}-${index}`} className="w-6 h-6 flex items-center justify-center text-xs font-bold rounded border bg-amber-100 border-amber-600 text-amber-900">{roll}</div>
                              ))}
                            </div>
                          </div>
                        )}
                        {result.d6Rolls && result.d6Rolls.length > 0 && (
                          <div>
                            <div className="text-xs font-medium text-amber-800 mb-1">W6</div>
                            <div className="flex gap-1 flex-wrap">
                              {result.d6Rolls.map((roll, index) => (
                                <div key={`h-fd6-${idx}-${index}`} className="w-6 h-6 flex items-center justify-center text-xs font-bold rounded border bg-blue-100 border-blue-600 text-blue-900">{roll}</div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                    <div className="mb-2 space-y-2">
                      <div>
                        <div className="text-xs font-medium text-amber-800 mb-1">Heldenwürfel</div>
                        <div className="flex gap-1">
                          {result.w12Rolls && result.w12Rolls.map((roll, index) => {
                            // Korrigierte Pasch-Logik für Historie
                            let isIgnored = false;
                            
                            if (result.w12Rolls.length > 1) {
                              const [first, second] = result.w12Rolls;
                              
                              if (first === second) {
                                // Pasch: Nur den zweiten Würfel (Index 1) rot färben
                                isIgnored = index === 1;
                              } else {
                                // Unterschiedliche Werte: Der nicht-finale Wert ist ignoriert
                                isIgnored = roll !== result.w12Final;
                              }
                            }
                            
                            return (
                              <div
                                key={`h-w12-${idx}-${index}`}
                                className={`w-6 h-6 flex items-center justify-center text-xs font-bold rounded border ${
                                  isIgnored
                                    ? 'bg-red-200 border-red-500 text-red-900'
                                    : 'bg-amber-100 border-amber-600 text-amber-900'
                                }`}
                              >
                                {roll}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-medium text-amber-800 mb-1">Fertigkeitswürfel</div>
                        <div className="flex gap-1 flex-wrap">
                          {result.d6Rolls && result.d6Rolls.map((roll, index) => {
                            const isIgnored = result.d6Ignored && result.d6Ignored.includes(roll);
                            const isUsed = result.d6Final && result.d6Final.includes(roll);
                            
                            return (
                              <div
                                key={`h-d6-${idx}-${index}`}
                                className={`w-6 h-6 flex items-center justify-center text-xs font-bold rounded border ${
                                  isIgnored || !isUsed
                                    ? 'bg-red-200 border-red-500 text-red-900'
                                    : 'bg-amber-100 border-amber-600 text-amber-900'
                                }`}
                              >
                                {roll}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                    )}
                    
                        {!result.isFreeRoll && (
                          <div className="text-xs text-amber-600">Qualität: {result.qualityLevel}{result.isCritical && <span className="ml-2 text-red-600 font-bold">Kritisch!</span>}</div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-amber-600 py-8">
                <Dice6 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">Noch keine Würfe in dieser Session</p>
                <p className="text-xs opacity-75">Beginnen Sie Ihr Abenteuer...</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom-left role marker */}
      <div className="fixed left-4 bottom-4 text-xs font-semibold text-amber-200 bg-amber-900/40 border border-amber-600/40 rounded px-2 py-1">
        {sessionData?.role === 'dm' ? 'DM Dicetool' : 'S Dicetool'}
      </div>
    </div>
  );
};

export default DiceRoller;
