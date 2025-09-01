import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Separator } from './ui/separator';
import { Crown, Users, Key, Link, ArrowLeft, Dice1 } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { SessionService } from '../services/sessionService';

const DM2SessionCreator = ({ onNavigate }) => {
  const [formData, setFormData] = useState({
    partyName: '',
    dmName: '',
    password: 'Mellon'
  });
  const [sessionCreated, setSessionCreated] = useState(false);
  const [sessionLink, setSessionLink] = useState('');
  const [sessionData, setSessionData] = useState(null);
  const [isCreating, setIsCreating] = useState(false);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const validateForm = () => {
    if (!formData.partyName.trim()) {
      toast({
        title: "Fehler",
        description: "Partyname ist erforderlich",
        variant: "destructive",
      });
      return false;
    }
    if (!formData.dmName.trim()) {
      toast({
        title: "Fehler", 
        description: "Name des Spielleiters ist erforderlich",
        variant: "destructive",
      });
      return false;
    }
    if (!formData.password.trim()) {
      toast({
        title: "Fehler",
        description: "Passwort ist erforderlich", 
        variant: "destructive",
      });
      return false;
    }
    return true;
  };

  const handleGenerateSession = async () => {
    if (!validateForm()) return;

    setIsCreating(true);
    try {
      // Session im Backend erstellen
      const createdSession = await SessionService.createSession({
        partyName: formData.partyName,
        dmName: formData.dmName,
        password: formData.password
      });
      
      // Session-Link generieren
      const link = SessionService.generateSessionLink(createdSession.id);
      
      setSessionData(createdSession);
      setSessionLink(link);
      setSessionCreated(true);
      
      console.log("✅ Session erfolgreich erstellt:", createdSession);

      toast({
        title: "Session erfolgreich erstellt!",
        description: `Party "${formData.partyName}" wurde erstellt`,
      });

    } catch (error) {
      console.error("❌ Fehler beim Erstellen der Session:", error);
      toast({
        title: "Fehler beim Erstellen der Session",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleBackToDM1 = () => {
    onNavigate('dm-session-manager');
  };

  const generateSessionId = (partyName) => {
    // Erstelle eine eindeutige Session-ID basierend auf Party-Name
    const cleanName = partyName.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `${cleanName}-${timestamp}-${random}`;
  };

  const handleGoToParty = () => {
    // Navigate zur gemeinsamen Session-URL mit Backend-Session-ID
    if (sessionData) {
      window.location.href = `/session/${sessionData.id}?dmName=${encodeURIComponent(formData.dmName)}&role=dm&partyName=${encodeURIComponent(formData.partyName)}`;
    }
  };

  const handleBackToDM1WithSession = () => {
    // Navigate back to DM1 - Session wird jetzt im Backend gespeichert
    onNavigate('dm-session-manager');
  };

  const copyLinkToClipboard = async () => {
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

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-emerald-900 p-6">
      <div className="max-w-4xl mx-auto">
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
              Neue Session erstellen
            </h1>
          </div>
          <p className="text-emerald-200 italic">Session-Konfiguration</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Session Creation Form */}
          <Card className="bg-slate-800/50 border-slate-600 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-amber-100 flex items-center gap-2">
                <Crown className="w-5 h-5" />
                Session & Spielleiter-Profil
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="partyName" className="text-slate-200">Partyname</Label>
                <Input
                  id="partyName"
                  value={formData.partyName}
                  onChange={(e) => handleInputChange('partyName', e.target.value)}
                  placeholder="z.B. Mittelerde Abenteurer"
                  className="bg-slate-700 border-slate-600 text-slate-100 mt-1"
                  disabled={sessionCreated}
                />
                <p className="text-slate-400 text-xs mt-1">Eindeutige Identifikation der Session</p>
              </div>

              <div>
                <Label htmlFor="dmName" className="text-slate-200">Name des Spielleiters</Label>
                <Input
                  id="dmName"
                  value={formData.dmName}
                  onChange={(e) => handleInputChange('dmName', e.target.value)}
                  placeholder="z.B. Gandalf"
                  className="bg-slate-700 border-slate-600 text-slate-100 mt-1"
                  disabled={sessionCreated}
                />
                <p className="text-slate-400 text-xs mt-1">Eindeutige Identifikation des Dungeonmasters</p>
              </div>

              <div>
                <Label htmlFor="password" className="text-slate-200 flex items-center gap-2">
                  <Key className="w-4 h-4" />
                  Session-Passwort
                </Label>
                <Input
                  id="password"
                  type="text"
                  value={formData.password}
                  onChange={(e) => handleInputChange('password', e.target.value)}
                  className="bg-slate-700 border-slate-600 text-slate-100 mt-1"
                  disabled={sessionCreated}
                />
                <p className="text-slate-400 text-xs mt-1">
                  Für Spieler-Beitritt und Session-Löschung (Standard: "Mellon")
                </p>
              </div>

              <Separator className="bg-slate-600" />

              {!sessionCreated ? (
                <Button
                  onClick={handleGenerateSession}
                  disabled={isCreating}
                  className="w-full bg-amber-600 hover:bg-amber-700 text-amber-50 font-bold py-3"
                >
                  {isCreating ? (
                    <>
                      <div className="w-4 h-4 mr-2 border-2 border-amber-200 border-t-transparent rounded-full animate-spin" />
                      Session wird erstellt...
                    </>
                  ) : (
                    <>
                      <Users className="w-5 h-5 mr-2" />
                      Session generieren
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  onClick={handleGoToParty}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-emerald-50 font-bold py-3"
                >
                  <Dice1 className="w-5 h-5 mr-2" />
                  Zur Party
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Session Info / Link Output */}
          <Card className="bg-slate-800/50 border-slate-600 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-amber-100 flex items-center gap-2">
                <Link className="w-5 h-5" />
                Session-Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!sessionCreated ? (
                <div className="text-center text-slate-400 py-12">
                  <Users className="w-16 h-16 mx-auto mb-4 opacity-50" />
                  <p className="mb-2">Session noch nicht erstellt</p>
                  <p className="text-sm">Füllen Sie die Felder aus und generieren Sie die Session</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-slate-700/50 p-4 rounded-lg border border-slate-600">
                    <h3 className="text-emerald-200 font-semibold mb-2">Session erstellt!</h3>
                    <div className="space-y-2 text-sm">
                      <p><span className="text-slate-400">Session ID:</span> <span className="text-slate-200 font-mono text-xs">{sessionData?.id}</span></p>
                      <p><span className="text-slate-400">Party:</span> <span className="text-slate-200">{formData.partyName}</span></p>
                      <p><span className="text-slate-400">Spielleiter:</span> <span className="text-slate-200">{formData.dmName}</span></p>
                      <p><span className="text-slate-400">Profile:</span> <span className="text-slate-200">{sessionData?.profiles?.length || 0} (DM-Profil erstellt)</span></p>
                      <p><span className="text-slate-400">Session-Passwort:</span> <span className="text-slate-200 font-mono bg-slate-600/50 px-2 py-1 rounded">{formData.password}</span></p>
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
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Tool Label */}
        <div className="fixed bottom-4 left-4 text-amber-200 text-sm opacity-70">
          DM 2
        </div>
      </div>
    </div>
  );
};

export default DM2SessionCreator;