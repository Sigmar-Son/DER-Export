import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Link, ArrowLeft, Dice1 } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { SessionService } from '../services/sessionService';

const DM21SessionInfo = ({ onNavigate, sessionData }) => {
  const handleBackToDM1 = () => {
    onNavigate('dm-session-manager');
  };

  const generateSessionId = (partyName) => {
    return partyName.toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') + '-' + Date.now().toString(36);
  };

  const handleGoToParty = () => {
    // Navigate zur gemeinsamen Session-URL
    const sessionId = generateSessionId(sessionData.name);
    window.location.href = `/session/${sessionId}?dmName=${encodeURIComponent(sessionData.dmName)}&role=dm&partyName=${encodeURIComponent(sessionData.name)}`;
  };

  const copyLinkToClipboard = async () => {
    const sessionId = generateSessionId(sessionData.name);
    const sessionLink = `${window.location.origin}/join/${sessionId}`;
    
    try {
      await navigator.clipboard.writeText(sessionLink);
      toast({
        title: "Link kopiert!",
        description: "Der Session-Link wurde in die Zwischenablage kopiert",
      });
    } catch (error) {
      toast({
        title: "Fehler beim Kopieren",
        description: "Link konnte nicht kopiert werden",
        variant: "destructive",
      });
    }
  };

  // Generate session link based on session name
  const sessionLink = `${window.location.origin}/join/${sessionData.name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')}-session`;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-emerald-900 p-6">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-4 mb-4">
            <Button
              onClick={handleBackToDM1}
              variant="ghost"
              className="text-slate-400 hover:text-amber-200"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Zurück
            </Button>
            <h1 className="text-4xl font-bold text-amber-100 font-serif">
              Session beigetreten
            </h1>
          </div>
          <p className="text-emerald-200 italic">Session-Informationen</p>
        </div>

        {/* Session Info */}
        <Card className="bg-slate-800/50 border-slate-600 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-amber-100 flex items-center gap-2">
              <Link className="w-5 h-5" />
              Session-Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="bg-slate-700/50 p-4 rounded-lg border border-slate-600">
                <h3 className="text-emerald-200 font-semibold mb-2">Session aktiv!</h3>
                <div className="space-y-2 text-sm">
                  <p><span className="text-slate-400">Party:</span> <span className="text-slate-200">{sessionData.name}</span></p>
                  <p><span className="text-slate-400">Profile:</span> <span className="text-slate-200">{sessionData.profiles} hinterlegt</span></p>
                  <p><span className="text-slate-400">Erstellt:</span> <span className="text-slate-200">{sessionData.created}</span></p>
                  {sessionData.hasPassword && sessionData.password && (
                    <p><span className="text-slate-400">Session-Passwort:</span> <span className="text-slate-200 font-mono bg-slate-600/50 px-2 py-1 rounded">{sessionData.password}</span></p>
                  )}
                </div>
              </div>

              <div>
                <Label className="text-slate-200 text-sm">Session-Link für Spieler:</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    value={sessionLink}
                    readOnly
                    className="bg-slate-700 border-slate-600 text-slate-100 text-xs"
                  />
                  <Button
                    onClick={copyLinkToClipboard}
                    size="sm"
                    className="bg-slate-600 hover:bg-slate-500 text-slate-200"
                  >
                    Kopieren
                  </Button>
                </div>
                <p className="text-slate-400 text-xs mt-1">
                  Teilen Sie diesen Link mit Ihren Spielern
                </p>
              </div>

              <Button
                onClick={handleGoToParty}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-emerald-50 font-bold py-3"
              >
                <Dice1 className="w-5 h-5 mr-2" />
                Zur Party
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tool Label */}
        <div className="fixed bottom-4 left-4 text-amber-200 text-sm opacity-70">
          DM 2.1
        </div>
      </div>
    </div>
  );
};

export default DM21SessionInfo;