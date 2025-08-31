import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Plus, Users, Crown, Trash2, X } from 'lucide-react';

const DMSessionManager = ({ onNavigate, sessionData }) => {
  const [existingSessions, setExistingSessions] = useState([
    // Mock data for existing sessions - will be replaced with real data later
    // profiles = DM + Spieler, hasPassword = false für Test-Sessions
    { id: 1, name: "Mittelerde Kampagne", profiles: 5, created: "2024-01-15", hasPassword: false, password: "" },
    { id: 2, name: "Das Auenland Abenteuer", profiles: 3, created: "2024-01-10", hasPassword: false, password: "" }
  ]);

  // Add new session if passed from DM2
  useEffect(() => {
    if (sessionData?.newSession) {
      const newSession = {
        id: Date.now(), // Simple ID for mock
        name: sessionData.newSession.partyName,
        profiles: 1, // Start with 1 (the DM)
        created: new Date().toLocaleDateString('de-DE'),
        hasPassword: sessionData.newSession.password !== "",
        password: sessionData.newSession.password
      };
      setExistingSessions(prev => [newSession, ...prev]);
    }
  }, [sessionData]);
  const [deletePassword, setDeletePassword] = useState('');
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [joinPassword, setJoinPassword] = useState('');
  const [sessionToJoin, setSessionToJoin] = useState(null);
  const [isJoinDialogOpen, setIsJoinDialogOpen] = useState(false);

  const handleCreateNewSession = () => {
    // Navigate to DM2 (Session Creation)
    onNavigate('dm-session-creator');
  };

  const handleSelectSession = (sessionId) => {
    const session = existingSessions.find(s => s.id === sessionId);
    
    if (session.hasPassword) {
      // Session requires password
      setSessionToJoin(session);
      setIsJoinDialogOpen(true);
      setJoinPassword('');
    } else {
      // Test session without password - direct access
      console.log("Joining session without password:", session.name);
      // TODO: Navigate to session/dice tool
      onNavigate('dice-roller', {
        sessionData: {
          partyName: session.name,
          dmName: 'Test DM', // Placeholder for existing sessions
          role: 'dm'
        }
      });
    }
  };

  const handleDeleteSession = (sessionId, event) => {
    event.stopPropagation(); // Prevent session selection when clicking delete
    const session = existingSessions.find(s => s.id === sessionId);
    setSessionToDelete(session);
    setIsDeleteDialogOpen(true);
    setDeletePassword('');
  };

  const confirmDeleteSession = () => {
    if (!sessionToDelete) return;
    
    // Check password - compare with actual session password
    if (sessionToDelete.hasPassword && deletePassword !== sessionToDelete.password) {
      alert('Falsches Passwort!');
      return;
    }
    
    // Delete session
    setExistingSessions(prev => prev.filter(s => s.id !== sessionToDelete.id));
    setIsDeleteDialogOpen(false);
    setSessionToDelete(null);
    setDeletePassword('');
    console.log("Session deleted:", sessionToDelete.name);
  };

  const cancelDelete = () => {
    setIsDeleteDialogOpen(false);
    setSessionToDelete(null);
    setDeletePassword('');
  };

  const confirmJoinSession = () => {
    if (!sessionToJoin) return;
    
    // Check password for protected sessions
    if (sessionToJoin.hasPassword && joinPassword !== sessionToJoin.password) {
      alert('Falsches Passwort!');
      return;
    }
    
    // Join session
    console.log("Joining session:", sessionToJoin.name);
    onNavigate('dice-roller', {
      sessionData: {
        partyName: sessionToJoin.name,
        dmName: 'Session DM', // Placeholder - in real implementation this would come from session data
        role: 'dm'
      }
    });
    
    setIsJoinDialogOpen(false);
    setSessionToJoin(null);
    setJoinPassword('');
  };

  const cancelJoin = () => {
    setIsJoinDialogOpen(false);
    setSessionToJoin(null);
    setJoinPassword('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-emerald-900 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-amber-100 mb-2 font-serif">
            Der Eine Ring - Spielleiter
          </h1>
          <p className="text-emerald-200 italic">Session-Verwaltung</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create New Session */}
          <Card className="bg-slate-800/50 border-slate-600 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-amber-100 flex items-center gap-2">
                <Crown className="w-5 h-5" />
                Neue Session erstellen
              </CardTitle>
            </CardHeader>
            <CardContent className="flex justify-center">
              <button
                onClick={handleCreateNewSession}
                className="w-16 h-16 rounded-full border-2 border-slate-400 hover:border-amber-400 bg-slate-700/50 hover:bg-slate-600/50 transition-all duration-200 flex items-center justify-center group"
              >
                <Plus className="w-8 h-8 text-slate-400 group-hover:text-amber-400 transition-colors" />
              </button>
            </CardContent>
          </Card>

          {/* Existing Sessions */}
          <Card className="bg-slate-800/50 border-slate-600 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-amber-100 flex items-center gap-2">
                <Users className="w-5 h-5" />
                Bestehende Sessions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {existingSessions.length > 0 ? (
                existingSessions.map((session) => (
                  <div
                    key={session.id}
                    onClick={() => handleSelectSession(session.id)}
                    className="p-3 bg-slate-700/50 border border-slate-600 rounded-lg hover:bg-slate-600/50 cursor-pointer transition-colors group"
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex-1">
                        <h3 className="text-slate-200 font-semibold">{session.name}</h3>
                        <p className="text-slate-400 text-sm">{session.profiles} Profile hinterlegt</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-slate-400 text-xs">
                          {session.created}
                        </div>
                        <button
                          onClick={(e) => handleDeleteSession(session.id, e)}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded text-red-400 hover:text-red-300 hover:bg-red-900/20 transition-all"
                          title="Session löschen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-slate-400 py-8">
                  <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Keine Sessions vorhanden</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Delete Session Dialog */}
        <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <DialogContent className="bg-slate-800 border-slate-600">
            <DialogHeader>
              <DialogTitle className="text-amber-100">Session löschen</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-slate-200">
                Möchten Sie die Session "{sessionToDelete?.name}" wirklich löschen?
              </p>
              {sessionToDelete?.hasPassword ? (
                <div>
                  <label className="text-slate-300 text-sm">Passwort eingeben:</label>
                  <Input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    className="bg-slate-700 border-slate-600 text-slate-100 mt-1"
                    placeholder="Session-Passwort"
                  />
                  <p className="text-slate-400 text-xs mt-1">
                    Aktuelles Passwort: {sessionToDelete?.password}
                  </p>
                </div>
              ) : (
                <p className="text-slate-400 text-sm italic">
                  Diese Test-Session hat keinen Passwortschutz.
                </p>
              )}
              <div className="flex gap-2 justify-end">
                <Button
                  onClick={cancelDelete}
                  variant="outline"
                  className="border-slate-600 text-slate-300 hover:bg-slate-700"
                >
                  Abbrechen
                </Button>
                <Button
                  onClick={confirmDeleteSession}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  Löschen
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Join Session Dialog */}
        <Dialog open={isJoinDialogOpen} onOpenChange={setIsJoinDialogOpen}>
          <DialogContent className="bg-slate-800 border-slate-600">
            <DialogHeader>
              <DialogTitle className="text-amber-100">Session beitreten</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-slate-200">
                Session "{sessionToJoin?.name}" beitreten
              </p>
              {sessionToJoin?.hasPassword ? (
                <div>
                  <label className="text-slate-300 text-sm">Session-Passwort eingeben:</label>
                  <Input
                    type="password" 
                    value={joinPassword}
                    onChange={(e) => setJoinPassword(e.target.value)}
                    className="bg-slate-700 border-slate-600 text-slate-100 mt-1"
                    placeholder="Session-Passwort"
                    onKeyPress={(e) => e.key === 'Enter' && confirmJoinSession()}
                  />
                  <p className="text-slate-400 text-xs mt-1">
                    Aktuelles Passwort: {sessionToJoin?.password}
                  </p>
                </div>
              ) : (
                <p className="text-slate-400 text-sm italic">
                  Diese Test-Session hat keinen Passwortschutz.
                </p>
              )}
              <div className="flex gap-2 justify-end">
                <Button
                  onClick={cancelJoin}
                  variant="outline"
                  className="border-slate-600 text-slate-300 hover:bg-slate-700"
                >
                  Abbrechen
                </Button>
                <Button
                  onClick={confirmJoinSession}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Beitreten
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Tool Label */}
        <div className="fixed bottom-4 left-4 text-amber-200 text-sm opacity-70">
          DM 1
        </div>
      </div>
    </div>
  );
};

export default DMSessionManager;