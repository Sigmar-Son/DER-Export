import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Users, Plus, User, ArrowLeft, Dice1, Trash2, Pencil } from 'lucide-react';
import { SessionService } from '../services/sessionService';
import { toast } from '../hooks/use-toast';

const S2PlayerProfiles = ({ onNavigate }) => {
  const { sessionId } = useParams();
  const [sessionData, setSessionData] = useState(null);
  const [existingProfiles, setExistingProfiles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (sessionId) {
      loadSessionData();
    }
  }, [sessionId]);

  const loadSessionData = async () => {
    setIsLoading(true);
    try {
      // Session-Daten und Profile vom Backend laden
      const session = await SessionService.getSession(sessionId);
      setSessionData(session);
      
      // Nur Spieler-Profile laden (DM-Profil ausschließen)
      const playerProfiles = session.profiles.filter(profile => profile.role === 'player');
      setExistingProfiles(playerProfiles);
      
      console.log("✅ S2: Session und Profile geladen:", session);
      
    } catch (error) {
      console.error("❌ Fehler beim Laden der Session:", error);
      toast({
        title: "Fehler",
        description: "Session konnte nicht geladen werden.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectProfile = (profile) => {
    console.log("Profil ausgewählt:", profile);
    // Navigation zur gemeinsamen Session-URL mit partyName aus sessionData
    const playerName = profile.ingameName || profile.name;
    const culture = profile.culture || '';
    const realName = profile.realName || '';
    const partyName = sessionData?.partyName || `Session ${sessionId}`;
    
    window.location.href = `/session/${sessionId}?playerName=${encodeURIComponent(playerName)}&role=player&culture=${encodeURIComponent(culture)}&realName=${encodeURIComponent(realName)}&partyName=${encodeURIComponent(partyName)}`;
  };

  const handleDeleteProfile = async (profile, e) => {
    e.stopPropagation();
    
    if (window.confirm(`Möchten Sie das Profil "${profile.ingameName || profile.name}" wirklich löschen?`)) {
      try {
        await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/sessions/${sessionId}/profiles/${profile.id}`, {
          method: 'DELETE',
        });
        setExistingProfiles(prev => prev.filter(p => p.id !== profile.id));
        toast({
          title: "Profil gelöscht",
          description: `Profil "${profile.ingameName || profile.name}" wurde gelöscht`,
        });
      } catch (err) {
        console.error("Fehler beim Löschen:", err);
        toast({ title: "Fehler", description: "Profil konnte nicht gelöscht werden", variant: "destructive" });
      }
    }
  };

  const handleCreateNewProfile = () => {
    console.log("Neues Profil erstellen");
    // Navigation zum Profileditor (S2.1)
    window.location.href = `/s21/${sessionId}`;
  };

  const handleEditProfile = (profile, e) => {
    e.stopPropagation(); // Verhindert die Auswahl beim Bearbeiten
    console.log("Profil bearbeiten:", profile);
    // Navigation zum Profileditor mit Profil-ID für Bearbeitung
    window.location.href = `/s21/${sessionId}?edit=${profile.id}`;
  };

  const handleBackToS1 = () => {
    // Zurück zur Passwort-Eingabe
    window.history.back();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-emerald-900 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-4 mb-4">
            <Button
              onClick={handleBackToS1}
              variant="ghost"
              className="text-slate-400 hover:text-amber-200"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Zurück
            </Button>
            <h1 className="text-4xl font-bold text-amber-100 font-serif">
              Der Eine Ring - Spieler
            </h1>
          </div>
          <p className="text-emerald-200 italic">Profil-Auswahl</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Neues Profil erstellen */}
          <Card className="bg-slate-800/50 border-slate-600 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-amber-100 flex items-center gap-2">
                <Plus className="w-5 h-5" />
                Neues Profil erstellen
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="w-24 h-24 bg-slate-700/50 rounded-full flex items-center justify-center mb-6 border-2 border-dashed border-slate-500">
                <Plus className="w-12 h-12 text-slate-400" />
              </div>
              <Button
                onClick={handleCreateNewProfile}
                className="bg-amber-600 hover:bg-amber-700 text-amber-50 font-bold py-3 px-8"
              >
                <User className="w-5 h-5 mr-2" />
                Profil erstellen
              </Button>
            </CardContent>
          </Card>

          {/* Bestehende Profile */}
          <Card className="bg-slate-800/50 border-slate-600 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-amber-100 flex items-center gap-2">
                <Users className="w-5 h-5" />
                Bestehende Profile
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center text-slate-400 py-8">
                  <div className="w-8 h-8 mx-auto mb-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></div>
                  <p>Profile werden geladen...</p>
                </div>
              ) : existingProfiles.length === 0 ? (
                <div className="text-center text-slate-400 py-12">
                  <Users className="w-16 h-16 mx-auto mb-4 opacity-50" />
                  <p className="mb-2">Keine Profile vorhanden</p>
                  <p className="text-sm">Erstellen Sie Ihr erstes Spieler-Profil</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {existingProfiles.map((profile) => (
                    <div
                      key={profile.id}
                      className="bg-slate-700/50 p-4 rounded-lg border border-slate-600 hover:bg-slate-600/50 transition-colors cursor-pointer"
                      onClick={() => handleSelectProfile(profile)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-emerald-600 rounded-full flex items-center justify-center">
                            <User className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <h3 className="text-emerald-200 font-semibold">{profile.ingameName || profile.name}</h3>
                            <p className="text-slate-400 text-sm">Erstellt: {profile.createdDate}</p>
                            {profile.culture && <p className="text-slate-300 text-xs">{profile.culture}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-emerald-50"
                          >
                            <Dice1 className="w-4 h-4 mr-1" />
                            Auswählen
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-amber-600/20 border-amber-500/50 text-amber-300 hover:bg-amber-600/40"
                            onClick={(e) => handleEditProfile(profile, e)}
                            title="Profil bearbeiten"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-red-600/20 border-red-500/50 text-red-300 hover:bg-red-600/40"
                            onClick={(e) => handleDeleteProfile(profile, e)}
                            title="Profil löschen"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Tool Label */}
      <div className="fixed bottom-4 left-4 text-amber-200 text-sm opacity-70">
        S2
      </div>
    </div>
  );
};

export default S2PlayerProfiles;