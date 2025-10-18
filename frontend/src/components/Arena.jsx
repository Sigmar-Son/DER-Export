import React from 'react';
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Dice6, Sword, Swords } from 'lucide-react';
import { toast } from '../hooks/use-toast';
const EVENT_TYPES = [
  { id: 'combat', label: 'Kampf' },
];
const DMEventCreator = ({ sessionData, onCreated }) => {
  const [open, setOpen] = React.useState(false);
  const [selected, setSelected] = React.useState(EVENT_TYPES[0].id);

  const isDM = sessionData?.role === 'dm';

  const createEvent = async () => {
    if (!isDM) return;
    try {
      if (selected === 'combat') {
        // For now, simply post a formatted logbook entry to announce combat
        const content = `Neues Ereignis: Kampf beginnt!`;
        await LogbookService.createLogbookEntry(sessionData.sessionId, {
          content,
          authorName: sessionData?.dmName || 'Dungeonmaster',
          authorRole: 'dm',
          clientTimestamp: new Date().toISOString().replace('Z', ''),
          clientTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone
        });
        toast({ title: 'Ereignis erstellt', description: 'Kampf wurde im Logbuch angekündigt.' });
        onCreated && onCreated({ type: 'combat' });
      }
      setOpen(false);
    } catch (e) {
      toast({ title: 'Fehler', description: 'Ereignis konnte nicht erstellt werden.', variant: 'destructive' });
    }
  };

  if (!isDM) return null;

  return (
    <div className="flex items-center gap-2">
      <Button onClick={() => setOpen((v) => !v)} className="bg-red-700 hover:bg-red-800 text-white">
        Neues Ereignis
      </Button>
      {open && (
        <div className="flex items-center gap-2 bg-amber-50 border border-amber-300 rounded p-2">
          <select
            className="bg-white border border-amber-300 rounded px-2 py-1 text-sm"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {EVENT_TYPES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
          <Button onClick={createEvent} className="bg-emerald-700 hover:bg-emerald-800 text-white text-sm">
            Erstellen
          </Button>
        </div>
      )}
    </div>
  );
};


import { LogbookService } from '../services/logbookService';

import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Dice6, Swords, Target } from 'lucide-react';

// Simple public tab visible to all users
// Placeholder for future arena features (PvE/PvP, Challenges, etc.)
const Arena = ({ sessionData, onTabSave }) => {
  // No autosave content yet, but keep API consistent
  React.useEffect(() => {
    if (onTabSave) onTabSave(null);
    return () => { if (onTabSave) onTabSave(null); };
  }, [onTabSave]);

  return (
    <div className="w-full h-full">
      <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
            <Dice6 className="w-5 h-5" />
            Die Arena
          </CardTitle>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>
    </div>
  );
};

export default Arena;
