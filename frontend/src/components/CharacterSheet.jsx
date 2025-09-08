import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { FileText } from 'lucide-react';

const CharacterSheet = ({ sessionData }) => {
  return (
    <div className="text-center text-amber-200 py-12">
      <FileText className="w-16 h-16 mx-auto mb-4 opacity-50" />
      <h2 className="text-2xl font-bold mb-2">Charakterbogen</h2>
      <p>Feature wird implementiert...</p>
      <div className="mt-6 text-sm text-amber-300">
        <p>Spieler: {sessionData?.playerName || 'Unbekannt'}</p>
        <p>Session: {sessionData?.partyName || 'Unbekannte Session'}</p>
      </div>
    </div>
  );
};

export default CharacterSheet;