import React, { useState, useEffect, useCallback } from 'react';
import Arena from './Arena';
import { Card, CardContent } from './ui/card';
import { MapPin, Swords } from 'lucide-react';

const API = process.env.REACT_APP_BACKEND_URL;

const ReisePlaceholder = ({ sessionData, onTabSave }) => (
  <div className="flex flex-col items-center justify-center h-64 gap-4 text-center p-8">
    <div className="w-16 h-16 rounded-full bg-emerald-900/40 flex items-center justify-center">
      <MapPin className="w-8 h-8 text-emerald-400" />
    </div>
    <div>
      <h2 className="text-xl font-bold text-amber-900 mb-1">Reise</h2>
      <p className="text-amber-600 text-sm">Die Reise-Ansicht ist in Vorbereitung.</p>
    </div>
  </div>
);

const EventHub = ({ sessionData, onTabSave, selectedEventId, selectedEvent, onArchived }) => {
  const sid = sessionData?.sessionId || sessionData?.id;
  const [archives, setArchives] = useState([]);
  const [loadingArchives, setLoadingArchives] = useState(false);

  const loadArchives = useCallback(async () => {
    if (!sid) return;
    setLoadingArchives(true);
    try {
      const res = await fetch(`${API}/api/sessions/${sid}/arena/archives`);
      const data = await res.json();
      setArchives(Array.isArray(data)
        ? data.sort((a, b) => new Date(b.archivedAt) - new Date(a.archivedAt))
        : []);
    } catch (e) {
      console.error('EventHub: Fehler beim Laden der Archive:', e);
    } finally {
      setLoadingArchives(false);
    }
  }, [sid]);

  useEffect(() => {
    if (!selectedEventId) loadArchives();
  }, [selectedEventId, loadArchives]);

  const handleArchived = useCallback(() => {
    if (onArchived) onArchived();
    loadArchives();
  }, [onArchived, loadArchives]);

  // Event ausgewählt
  if (selectedEventId) {
    if (selectedEvent?.eventType === 'reise') {
      return <ReisePlaceholder sessionData={sessionData} onTabSave={onTabSave} />;
    }
    return (
      <div className="w-full h-full">
        <Arena
          sessionData={sessionData}
          onTabSave={onTabSave}
          eventId={selectedEventId}
          onArchived={handleArchived}
        />
      </div>
    );
  }

  // Kein Event → Event Historie
  return (
    <div className="p-4 space-y-4">
      <h3 className="text-amber-900 font-bold text-sm uppercase tracking-wider">
        Event Historie
      </h3>
      {loadingArchives ? (
        <div className="text-amber-600 text-sm py-4 text-center">Lade...</div>
      ) : archives.length === 0 ? (
        <div className="text-amber-600 text-sm py-8 text-center">
          Keine abgeschlossenen Events vorhanden.
        </div>
      ) : (
        <div className="space-y-2">
          {archives.map((archive, idx) => (
            <Card
              key={archive.id || idx}
              className="bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-200"
              data-testid={`archive-event-${archive.id || idx}`}
            >
              <CardContent className="py-3 px-4 flex items-center gap-3">
                <div className={`p-2 rounded ${archive.eventType === 'reise' ? 'bg-emerald-100' : 'bg-red-100'}`}>
                  {archive.eventType === 'reise'
                    ? <MapPin className="w-4 h-4 text-emerald-700" />
                    : <Swords className="w-4 h-4 text-red-700" />
                  }
                </div>
                <div>
                  <div className="font-bold text-amber-900 text-sm">
                    {archive.eventName || 'Unbenanntes Ereignis'}
                  </div>
                  <div className="text-xs text-amber-600">
                    {archive.archivedAt && new Date(archive.archivedAt).toLocaleDateString('de-DE', {
                      day: '2-digit', month: '2-digit', year: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })}
                    {archive.enemies?.length > 0 && ` · ${archive.enemies.length} Gegner`}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default EventHub;
