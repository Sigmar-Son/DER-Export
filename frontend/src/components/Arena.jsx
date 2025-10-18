import React from 'react';
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Dice6, Sword, Swords } from 'lucide-react';
import { toast } from '../hooks/use-toast';
const EVENT_TYPES = [
  { id: 'combat', label: 'Kampf' },
];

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
