import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Plus, Trash2, Shield, Sparkles, Crown } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { SessionService } from '../services/sessionService';

const NewDMSessionManager = ({ onNavigate }) => {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingSessionId, setDeletingSessionId] = useState(null);

  useEffect(() => {
    loadSessions();
  }, []);

  const loadSessions = async () => {
    setIsLoading(true);
    try {
      const sessionList = await SessionService.getAllSessions();
      setSessions(sessionList);
      console.log('📋 Sessions geladen:', sessionList);
    } catch (error) {
      console.error('Error loading sessions:', error);
      toast({
        title: 'Fehler beim Laden',
        description: 'Sessions konnten nicht geladen werden.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateNewSession = () => {
    console.log('🎯 Creating new session - navigating to DM2');
    onNavigate('dm-session-creator');
  };

  const handleDeleteSession = async (sessionId, partyName) => {
    if (!window.confirm(`Möchten Sie die Session "${partyName}" wirklich löschen?`)) {
      return;
    }

    const password = window.prompt('Bitte das Session-Passwort eingeben (Standard: Mellon):', 'Mellon');
    if (password === null) return; // Abbruch

    setDeletingSessionId(sessionId);
    try {
      await SessionService.deleteSession(sessionId, password);
      toast({
        title: 'Session gelöscht',
        description: `"${partyName}" wurde erfolgreich gelöscht.`,
      });
      // Reload sessions
      await loadSessions();
    } catch (error) {
      console.error('Error deleting session:', error);
      toast({
        title: 'Fehler beim Löschen',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setDeletingSessionId(null);
    }
  };

  const handleJoinSession = (session) => {
    console.log('🎯 Joining session as DM:', session.partyName);
    onNavigate('dm-session-info', { sessionData: session });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-900 via-amber-900 to-slate-800 p-6 flex items-center justify-center">
        <div className="text-center text-amber-200">
          <Crown className="w-16 h-16 mx-auto mb-4 opacity-50 animate-pulse" />
          <h2 className="text-2xl font-bold mb-2">Lade Sessions...</h2>
          <p className="text-amber-300">Die Macht der Ringe erwacht...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-amber-900 to-slate-800 p-6">
      {/* Header */}
      <div className="max-w-6xl mx-auto mb-8">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <Shield className="w-12 h-12 text-amber-400 mr-4" />
            <h1 className="text-5xl font-bold text-amber-200 tracking-wider">
              Session-Verwaltung
            </h1>
            <Sparkles className="w-12 h-12 text-amber-400 ml-4" />
          </div>
          <p className="text-xl text-amber-300 font-serif">
            Verwalte deine Abenteuer in Mittelerde
          </p>
          <div className="w-32 h-1 bg-gradient-to-r from-amber-600 to-amber-400 mx-auto mt-4 rounded-full"></div>
        </div>

        {/* Create New Session */}
        <Card className="bg-gradient-to-br from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-2xl mb-8">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl text-amber-900 font-serif flex items-center justify-center">
              <Crown className="w-6 h-6 mr-2" />
              Neue Session erschaffen
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-amber-800 mb-6 font-serif">
              Erschaffe eine neue Reise durch die Länder von Arda
            </p>
            <Button
              onClick={handleCreateNewSession}
              className="bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white px-8 py-4 text-lg font-bold shadow-lg transform hover:scale-105 transition-all duration-200"
            >
              <Plus className="w-6 h-6 mr-2" />
              Session erschaffen
            </Button>
          </CardContent>
        </Card>

        {/* Existing Sessions */}
        <div className="space-y-6">
          <h2 className="text-3xl font-bold text-amber-200 text-center font-serif">
            Bestehende Gefährtschaften
          </h2>

          {sessions.length === 0 ? (
            <Card className="bg-gradient-to-br from-slate-800/95 to-slate-700/90 border-2 border-slate-600 shadow-xl">
              <CardContent className="text-center py-12">
                <Shield className="w-24 h-24 mx-auto mb-6 text-slate-500 opacity-50" />
                <h3 className="text-2xl font-bold text-slate-300 mb-2">Keine Sessions gefunden</h3>
                <p className="text-slate-400">Die Welt wartet auf deine erste Gefährtschaft...</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {sessions.map((session) => (
                <Card
                  key={session.id}
                  className="bg-gradient-to-br from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-xl hover:shadow-2xl transition-all duration-200 hover:scale-105"
                >
                  <CardHeader className="pb-3">
                    <CardTitle className="text-xl text-amber-900 font-serif flex items-center">
                      <Crown className="w-5 h-5 mr-2" />
                      {session.partyName}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="text-sm text-amber-700">
                        <p><strong>Spielleiter:</strong> {session.dmName}</p>
                        <p><strong>Gefährten:</strong> {typeof session.playersCount === 'number' ? session.playersCount : (session.profiles?.filter(p => p.role === 'player').length || 0)}</p>
                        <p><strong>Erstellt:</strong> {new Date(session.createdAt).toLocaleDateString('de-DE')}</p>
                      </div>

                      <div className="flex gap-2 pt-4">
                        <Button
                          onClick={() => handleJoinSession(session)}
                          className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white"
                        >
                          <Shield className="w-4 h-4 mr-2" />
                          Beitreten
                        </Button>
                        <Button
                          onClick={() => handleDeleteSession(session.id, session.partyName)}
                          disabled={deletingSessionId === session.id}
                          variant="outline"
                          className="border-red-400 text-red-600 hover:bg-red-50"
                        >
                          {deletingSessionId === session.id ? (
                            <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* DM1 Breadcrumb / Marker */}
      <div className="fixed left-4 bottom-4 text-xs font-semibold text-amber-200 bg-amber-900/40 border border-amber-600/40 rounded px-2 py-1">
        DM 1
      </div>
    </div>
  );
};

export default NewDMSessionManager;