import React, { useState, useEffect, useCallback } from 'react';
import Arena from './Arena';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Swords, MapPin, ChevronRight, ArrowLeft } from 'lucide-react';

const API = process.env.REACT_APP_BACKEND_URL;

const EventHub = ({ sessionData, onTabSave }) => {
  const sid = sessionData?.sessionId || sessionData?.id;
  const [events, setEvents] = useState([]);
  const [archives, setArchives] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadEvents = useCallback(async () => {
    if (!sid) return;
    try {
      const [evRes, archRes] = await Promise.all([
        fetch(`${API}/api/sessions/${sid}/events`).then(r => r.json()),
        fetch(`${API}/api/sessions/${sid}/arena/archives`).then(r => r.json()),
      ]);
      const activeEvents = evRes.filter(e => e.status !== 'archiviert');
      setEvents(activeEvents);
      setArchives(archRes.sort((a, b) => new Date(b.archivedAt) - new Date(a.archivedAt)));

      // Auto-select: wenn nur ein aktives Event, direkt anzeigen
      if (activeEvents.length === 1 && !selectedEventId) {
        setSelectedEventId(activeEvents[0].id);
      }
    } catch (e) {
      console.error('EventHub: Fehler beim Laden:', e);
    } finally {
      setLoading(false);
    }
  }, [sid, selectedEventId]);

  useEffect(() => { loadEvents(); }, [loadEvents]);

  // SSE: Events in Echtzeit aktualisieren
  useEffect(() => {
    if (!sid) return;
    const es = new EventSource(`${API}/api/sse/session/${sid}`);
    es.addEventListener('event_created', () => loadEvents());
    es.addEventListener('event_updated', () => loadEvents());
    es.addEventListener('event_archived', () => { setSelectedEventId(null); loadEvents(); });
    return () => es.close();
  }, [sid, loadEvents]);

  const handleCreateEvent = async (type) => {
    try {
      const res = await fetch(`${API}/api/sessions/${sid}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType: type, eventName: '' }),
      });
      const created = await res.json();
      setEvents(prev => [created, ...prev]);
      setSelectedEventId(created.id);
    } catch (e) {
      console.error('Fehler beim Erstellen:', e);
    }
  };

  // Aktives Event ausgewaehlt → Komponente rendern
  const selectedEvent = events.find(e => e.id === selectedEventId);
  if (selectedEvent) {
    if (selectedEvent.eventType === 'kampf') {
      return (
        <div className="w-full h-full flex flex-col">
          {/* Zurueck-Leiste wenn mehrere Events aktiv */}
          {events.length > 1 && (
            <div className="flex-shrink-0 px-3 py-1.5 bg-amber-900/20 border-b border-amber-700/30 flex items-center gap-2">
              <button
                onClick={() => setSelectedEventId(null)}
                className="text-amber-300 hover:text-amber-100 text-xs flex items-center gap-1"
                data-testid="back-to-events"
              >
                <ArrowLeft className="w-3 h-3" /> Alle Events
              </button>
              <span className="text-amber-500 text-xs">|</span>
              {events.map(ev => (
                <button
                  key={ev.id}
                  onClick={() => setSelectedEventId(ev.id)}
                  className={`text-xs px-2 py-0.5 rounded ${ev.id === selectedEventId ? 'bg-amber-700 text-amber-100' : 'text-amber-400 hover:text-amber-200'}`}
                >
                  {ev.eventType === 'kampf' ? '⚔' : '🗺'} {ev.eventName || (ev.eventType === 'kampf' ? 'Kampf' : 'Reise')}
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 overflow-hidden">
            <Arena sessionData={sessionData} onTabSave={onTabSave} eventId={selectedEvent.id} onArchived={() => { setSelectedEventId(null); loadEvents(); }} />
          </div>
        </div>
      );
    }
    if (selectedEvent.eventType === 'reise') {
      return (
        <div className="w-full h-full flex flex-col">
          {events.length > 1 && (
            <div className="flex-shrink-0 px-3 py-1.5 bg-amber-900/20 border-b border-amber-700/30 flex items-center gap-2">
              <button onClick={() => setSelectedEventId(null)} className="text-amber-300 hover:text-amber-100 text-xs flex items-center gap-1" data-testid="back-to-events">
                <ArrowLeft className="w-3 h-3" /> Alle Events
              </button>
              <span className="text-amber-500 text-xs">|</span>
              {events.map(ev => (
                <button key={ev.id} onClick={() => setSelectedEventId(ev.id)} className={`text-xs px-2 py-0.5 rounded ${ev.id === selectedEventId ? 'bg-emerald-700 text-emerald-100' : 'text-amber-400 hover:text-amber-200'}`}>
                  {ev.eventType === 'kampf' ? '⚔' : '🗺'} {ev.eventName || (ev.eventType === 'kampf' ? 'Kampf' : 'Reise')}
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 p-6">
            <Card className="max-w-lg mx-auto bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-300">
              <CardContent className="pt-6 text-center">
                <MapPin className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
                <h2 className="text-xl font-bold text-emerald-900 mb-2">Reise-Event</h2>
                <p className="text-emerald-700 text-sm mb-4">Die Reise-Ansicht wird im naechsten Schritt implementiert.</p>
                {sessionData?.role === 'dm' && (
                  <Button onClick={() => { setSelectedEventId(null); loadEvents(); }} variant="outline" size="sm" className="border-emerald-400 text-emerald-700">
                    Zurueck zur Uebersicht
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      );
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-40 text-amber-600">Lade Events...</div>;
  }

  // Uebersicht: Aktive Events + Vergangene Events
  return (
    <div className="p-4 space-y-6">
      {/* Aktive Events */}
      {events.length > 0 && (
        <div>
          <h3 className="text-amber-900 font-bold text-sm mb-3 uppercase tracking-wider">Aktive Events</h3>
          <div className="space-y-2">
            {events.map(ev => (
              <Card
                key={ev.id}
                onClick={() => setSelectedEventId(ev.id)}
                className={`cursor-pointer transition-all hover:shadow-md ${ev.eventType === 'reise' ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-300 hover:border-emerald-500' : 'bg-gradient-to-r from-red-50 to-amber-50 border-red-300 hover:border-red-500'}`}
                data-testid={`active-event-${ev.id}`}
              >
                <CardContent className="py-3 px-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded ${ev.eventType === 'reise' ? 'bg-emerald-100' : 'bg-red-100'}`}>
                      {ev.eventType === 'reise' ? <MapPin className="w-4 h-4 text-emerald-700" /> : <Swords className="w-4 h-4 text-red-700" />}
                    </div>
                    <div>
                      <div className="font-bold text-sm">{ev.eventName || (ev.eventType === 'kampf' ? 'Kampf (Vorbereitung)' : 'Reise (Vorbereitung)')}</div>
                      <div className="text-xs text-gray-500">
                        {ev.status === 'vorbereitung' ? 'In Vorbereitung' : 'Aktiv'}
                        {' · '}
                        {new Date(ev.createdAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* DM: Neues Event erstellen */}
      {sessionData?.role === 'dm' && (
        <div className="flex items-center gap-3">
          <span className="text-amber-900 font-bold text-sm">Neues Event:</span>
          <Button onClick={() => handleCreateEvent('kampf')} className="bg-red-700 hover:bg-red-800 text-white text-sm" size="sm" data-testid="create-event-kampf">
            <Swords className="w-4 h-4 mr-1.5" /> Kampf
          </Button>
          <Button onClick={() => handleCreateEvent('reise')} className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm" size="sm" data-testid="create-event-reise">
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
              <Card key={archive.id || idx} className="bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-200">
                <CardContent className="py-3 px-4 flex items-center gap-3">
                  <div className={`p-2 rounded ${archive.eventType === 'reise' ? 'bg-emerald-100' : 'bg-red-100'}`}>
                    {archive.eventType === 'reise' ? <MapPin className="w-4 h-4 text-emerald-700" /> : <Swords className="w-4 h-4 text-red-700" />}
                  </div>
                  <div>
                    <div className="font-bold text-amber-900 text-sm">{archive.eventName || 'Unbenanntes Ereignis'}</div>
                    <div className="text-xs text-amber-600">
                      {archive.archivedAt && new Date(archive.archivedAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      {archive.enemies?.length > 0 && ` · ${archive.enemies.length} Gegner`}
                    </div>
                  </div>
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
