import React, { useState, useEffect } from 'react';
import { ArenaService } from '../services/arenaService';
import Arena from './Arena';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Swords, MapPin, ChevronRight } from 'lucide-react';

const EventHub = ({ sessionData, onTabSave }) => {
  const sid = sessionData?.sessionId || sessionData?.id;
  const [activeEvent, setActiveEvent] = useState(null); // { eventType, combatActive, ... }
  const [archives, setArchives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createMode, setCreateMode] = useState(null); // null | 'kampf' | 'reise'

  const loadState = async () => {
    if (!sid) return;
    setLoading(true);
    try {
      const status = await ArenaService.getCombatStatus(sid);
      // Active = combatActive OR has active enemies (in preparation)
      const activeEnemies = await ArenaService.getActiveEnemies(sid);
      const hasActiveContent = status.combatActive || activeEnemies.length > 0;
      
      if (hasActiveContent) {
        setActiveEvent({
          eventType: status.eventType || 'kampf',
          combatActive: status.combatActive,
        });
      } else {
        setActiveEvent(null);
      }

      // Load archives
      const archiveData = await ArenaService.getArchivedEvents(sid);
      setArchives(archiveData.sort((a, b) => new Date(b.archivedAt) - new Date(a.archivedAt)));
    } catch (e) {
      console.error('EventHub: Fehler beim Laden:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadState();
  }, [sid]);

  // DM startet ein neues Event
  const handleCreateEvent = async (type) => {
    if (type === 'kampf') {
      // Set eventType in combat status, then switch to Arena
      try {
        const backendUrl = process.env.REACT_APP_BACKEND_URL;
        await fetch(`${backendUrl}/api/sessions/${sid}/arena/combat-status/set-type`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventType: 'kampf' }),
        });
        setActiveEvent({ eventType: 'kampf', combatActive: false });
        setCreateMode(null);
      } catch (e) {
        console.error('Fehler beim Erstellen:', e);
      }
    } else if (type === 'reise') {
      try {
        const backendUrl = process.env.REACT_APP_BACKEND_URL;
        await fetch(`${backendUrl}/api/sessions/${sid}/arena/combat-status/set-type`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventType: 'reise' }),
        });
        setActiveEvent({ eventType: 'reise', combatActive: false });
        setCreateMode(null);
      } catch (e) {
        console.error('Fehler beim Erstellen:', e);
      }
    }
  };

  // Render: Active Event vorhanden → direkt anzeigen
  if (!loading && activeEvent) {
    if (activeEvent.eventType === 'kampf') {
      return <Arena sessionData={sessionData} onTabSave={onTabSave} />;
    }
    if (activeEvent.eventType === 'reise') {
      return (
        <div className="p-6 text-center">
          <Card className="max-w-lg mx-auto bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-300">
            <CardContent className="pt-6">
              <MapPin className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
              <h2 className="text-xl font-bold text-emerald-900 mb-2">Reise-Event aktiv</h2>
              <p className="text-emerald-700 text-sm">Die Reise-Ansicht wird im nächsten Schritt implementiert.</p>
            </CardContent>
          </Card>
        </div>
      );
    }
  }

  // Render: Loading
  if (loading) {
    return <div className="flex items-center justify-center h-40 text-amber-600">Lade Events...</div>;
  }

  // Render: Kein aktives Event → Vergangene Events oder Event erstellen
  return (
    <div className="p-4 space-y-4">
      {/* DM: Neues Event erstellen */}
      {sessionData?.role === 'dm' && (
        <div className="flex items-center gap-3 mb-4">
          <span className="text-amber-900 font-bold text-sm">Neues Event:</span>
          <Button
            onClick={() => handleCreateEvent('kampf')}
            className="bg-red-700 hover:bg-red-800 text-white text-sm"
            size="sm"
            data-testid="create-event-kampf"
          >
            <Swords className="w-4 h-4 mr-1.5" /> Kampf
          </Button>
          <Button
            onClick={() => handleCreateEvent('reise')}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm"
            size="sm"
            data-testid="create-event-reise"
          >
            <MapPin className="w-4 h-4 mr-1.5" /> Reise
          </Button>
        </div>
      )}

      {/* Vergangene Events */}
      <div>
        <h3 className="text-amber-900 font-bold text-sm mb-3 uppercase tracking-wider">Vergangene Events</h3>
        {archives.length === 0 ? (
          <div className="text-amber-600 text-sm py-8 text-center">Keine vergangenen Events vorhanden.</div>
        ) : (
          <div className="space-y-2">
            {archives.map((archive, idx) => (
              <Card key={archive.id || idx} className="bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-200 hover:border-amber-400 transition-colors">
                <CardContent className="py-3 px-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded ${archive.eventType === 'reise' ? 'bg-emerald-100' : 'bg-red-100'}`}>
                      {archive.eventType === 'reise' 
                        ? <MapPin className="w-4 h-4 text-emerald-700" />
                        : <Swords className="w-4 h-4 text-red-700" />
                      }
                    </div>
                    <div>
                      <div className="font-bold text-amber-900 text-sm">{archive.eventName || 'Unbenanntes Ereignis'}</div>
                      <div className="text-xs text-amber-600">
                        {archive.archivedAt ? new Date(archive.archivedAt).toLocaleDateString('de-DE', { 
                          day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
                        }) : ''}
                        {' · '}
                        {archive.enemies?.length || 0} Gegner
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-amber-400" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default EventHub;
