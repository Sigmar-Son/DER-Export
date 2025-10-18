import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Dice6, Search } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { LogbookService } from '../services/logbookService';
import EnemyBadge from './EnemyBadge';

const EVENT_TYPES = [
  { id: 'combat', label: 'Kampf' },
];

const SAMPLE_ENEMIES = [
  {
    id: 'orc-raider',
    name: 'Ork-Plünderer',
    eigenschaften: 'Grausam, Grausig, Wild',
    attributsstufe: '2',
    ausdauer: '18',
    macht: '1',
    hassEntschlossenheit: '2',
    parade: '+1',
    ruestung: '2',
    kampffaehigkeiten: 'Krummklinge (Schaden 3, Verletzung 16)\nKurzer Bogen (Schaden 2, Verletzung 14)',
    grausameFaehigkeiten: 'Hass auf Sonnenlicht; Gefährliche Überzahl'
  },
  {
    id: 'goblin-scout',
    name: 'Goblin-Späher',
    eigenschaften: 'Listig, Heimtückisch',
    attributsstufe: '1',
    ausdauer: '12',
    macht: '0',
    hassEntschlossenheit: '1',
    parade: '+0',
    ruestung: '1',
    kampffaehigkeiten: 'Stichmesser (Schaden 2, Verletzung 14)\nKurzer Speer (Schaden 2, Verletzung 14)',
    grausameFaehigkeiten: 'Giftige List; Hinterhalt'
  },
  {
    id: 'warg-rider',
    name: 'Warg-Reiter',
    eigenschaften: 'Furchteinflößend, Brutal',
    attributsstufe: '3',
    ausdauer: '22',
    macht: '2',
    hassEntschlossenheit: '3',
    parade: '+2',
    ruestung: '3',
    kampffaehigkeiten: 'Säbel (Schaden 3, Verletzung 16)\nWarg-Biss (Schaden 4, Verletzung 16)',
    grausameFaehigkeiten: 'Anreiten; Packen und Niederreißen'
  },
  {
    id: 'brigand',
    name: 'Straßenräuber',
    eigenschaften: 'Gierig, Skrupellos',
    attributsstufe: '2',
    ausdauer: '16',
    macht: '0',
    hassEntschlossenheit: '2',
    parade: '+1',
    ruestung: '2',
    kampffaehigkeiten: 'Kurzschwert (Schaden 2, Verletzung 16)\nWurfmesser (Schaden 2, Verletzung 12)',
    grausameFaehigkeiten: 'Dreckige Tricks; Einschüchterung'
  }
];

const DMEventCreator = ({ sessionData, onCreated }) => {
  const [open, setOpen] = React.useState(false);
  const [selected, setSelected] = React.useState(EVENT_TYPES[0].id);

  const isDM = sessionData?.role === 'dm';

  const createEvent = async () => {
    if (!isDM) return;
    try {
      if (selected === 'combat') {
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

// Simple public tab visible to all users
const Arena = ({ sessionData, onTabSave }) => {
  const [showCombatLibrary, setShowCombatLibrary] = React.useState(false);
  const [filter, setFilter] = React.useState('');

  React.useEffect(() => {
    if (onTabSave) onTabSave(null);
    return () => { if (onTabSave) onTabSave(null); };
  }, [onTabSave]);

  const handleCreated = (evt) => {
    if (evt?.type === 'combat' && sessionData?.role === 'dm') {
      setShowCombatLibrary(true);
    }
  };

  const list = SAMPLE_ENEMIES.filter((e) => {
    if (!filter) return true;
    const f = filter.toLowerCase();
    return (
      e.name.toLowerCase().includes(f) ||
      (e.eigenschaften || '').toLowerCase().includes(f) ||
      (e.kampffaehigkeiten || '').toLowerCase().includes(f) ||
      (e.grausameFaehigkeiten || '').toLowerCase().includes(f)
    );
  });

  const handleSelectEnemy = (enemy) => {
    toast({ title: 'Ausgewählt', description: `${enemy.name} wurde ausgewählt.` });
    // Future: push to a combat tracker or right-side panel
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
              {sessionData?.role === 'dm' && (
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
              <div className="flex items-center justify-between mb-4">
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
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {list.map((enemy) => (
                  <EnemyBadge key={enemy.id} data={enemy} onSelect={handleSelectEnemy} />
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
