import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { ScrollText, Plus, Edit2, Save, X, Trash2, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { LogbookService } from '../services/logbookService';

const Logbook = ({ sessionData, onTabSave }) => {
  const [entries, setEntries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newEntry, setNewEntry] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [currentEntryIndex, setCurrentEntryIndex] = useState(0);

  // Auto-save function für Tab-Wechsel
  const autoSave = async () => {
    if (newEntry.trim()) {
      try {
        await handleCreateEntry();
      } catch (error) {
        console.warn('Auto-save failed:', error);
      }
    }
  };

  // Register auto-save mit parent component
  useEffect(() => {
    if (onTabSave) {
      onTabSave(autoSave);
    }
    return () => {
      if (onTabSave) {
        onTabSave(null);
      }
    };
  }, [onTabSave, newEntry]);

  // Navigation zwischen Einträgen
  const goToNextEntry = () => {
    if (currentEntryIndex < entries.length - 1) {
      setCurrentEntryIndex(currentEntryIndex + 1);
      setEditingEntry(null); // Cancel editing when navigating
    }
  };

  const goToPrevEntry = () => {
    if (currentEntryIndex > 0) {
      setCurrentEntryIndex(currentEntryIndex - 1);
      setEditingEntry(null); // Cancel editing when navigating
    }
  };

  // Reset index wenn entries sich ändern
  useEffect(() => {
    if (entries.length > 0 && currentEntryIndex >= entries.length) {
      setCurrentEntryIndex(0);
    }
  }, [entries, currentEntryIndex]);

  useEffect(() => {
    if (sessionData?.sessionId) {
      loadLogbookEntries();
    }
  }, [sessionData?.sessionId]);

  const loadLogbookEntries = async () => {
    if (!sessionData?.sessionId) return;
    
    setIsLoading(true);
    try {
      const logbookEntries = await LogbookService.getLogbookEntries(sessionData.sessionId);
      setEntries(logbookEntries);
      console.log("📚 Logbook entries loaded:", logbookEntries);
    } catch (error) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateEntry = async () => {
    if (!newEntry.trim()) {
      toast({
        title: "Fehler",
        description: "Bitte geben Sie einen Text ein.",
        variant: "destructive",
      });
      return;
    }

    setIsCreating(true);
    try {
      const entryData = {
        content: newEntry,
        authorName: sessionData?.role === 'dm' ? 'Dungeonmaster' : sessionData?.playerName || 'Unbekannt',
        authorRole: sessionData?.role || 'player'
      };

      const createdEntry = await LogbookService.createLogbookEntry(sessionData.sessionId, entryData);
      setEntries(prev => [createdEntry, ...prev]);
      setNewEntry('');
      
      toast({
        title: "Logbuch-Eintrag erstellt",
        description: "Ihr Eintrag wurde erfolgreich hinzugefügt.",
      });
    } catch (error) {
      toast({
        title: "Fehler beim Erstellen",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleEditEntry = (entry) => {
    setEditingEntry(entry.id);
    setEditContent(entry.content);
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim()) {
      toast({
        title: "Fehler",
        description: "Der Eintrag darf nicht leer sein.",
        variant: "destructive",
      });
      return;
    }

    try {
      const updatedEntry = await LogbookService.updateLogbookEntry(editingEntry, {
        content: editContent
      });
      
      setEntries(prev => prev.map(entry => 
        entry.id === editingEntry ? updatedEntry : entry
      ));
      
      setEditingEntry(null);
      setEditContent('');
      
      toast({
        title: "Eintrag aktualisiert",
        description: "Ihre Änderungen wurden gespeichert.",
      });
    } catch (error) {
      toast({
        title: "Fehler beim Speichern",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleCancelEdit = () => {
    setEditingEntry(null);
    setEditContent('');
  };

  const handleDeleteEntry = async (entryId) => {
    if (!window.confirm('Möchten Sie diesen Logbuch-Eintrag wirklich löschen?')) {
      return;
    }

    try {
      await LogbookService.deleteLogbookEntry(entryId);
      setEntries(prev => prev.filter(entry => entry.id !== entryId));
      
      toast({
        title: "Eintrag gelöscht",
        description: "Der Logbuch-Eintrag wurde entfernt.",
      });
    } catch (error) {
      toast({
        title: "Fehler beim Löschen",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    
    // Automatische Zeitzone-Erkennung des Users
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    // Heute, gestern oder volles Datum anzeigen
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const entryDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    
    let datePrefix = '';
    if (entryDate.getTime() === today.getTime()) {
      datePrefix = 'Heute ';
    } else if (entryDate.getTime() === yesterday.getTime()) {
      datePrefix = 'Gestern ';
    }
    
    if (datePrefix) {
      // Nur Uhrzeit für heute/gestern
      return datePrefix + date.toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: userTimezone
      });
    } else {
      // Volles Datum für ältere Einträge
      return date.toLocaleString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: userTimezone
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-emerald-900 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-amber-200 mb-2 font-serif drop-shadow-lg flex items-center justify-center gap-3">
            <ScrollText className="w-10 h-10" />
            Logbuch - {sessionData?.partyName || "Session"}
          </h1>
        </div>

        {/* New Entry Card */}
        <Card className="mb-6 bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-xl">
          <CardHeader>
            <CardTitle className="text-amber-900 flex items-center gap-2">
              <Plus className="w-5 h-5" />
              Neuer Logbuch-Eintrag
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Textarea
                value={newEntry}
                onChange={(e) => setNewEntry(e.target.value)}
                placeholder="Beschreiben Sie hier Ihre Abenteuer, Erkenntnisse oder wichtige Ereignisse..."
                className="min-h-[120px] bg-white border-amber-300 focus:border-amber-500 text-black"
                disabled={isCreating}
              />
              <div className="flex justify-between items-center">
                <span className="text-sm text-amber-700">
                  Als: {sessionData?.role === 'dm' ? 'Dungeonmaster' : sessionData?.playerName || 'Unbekannt'}
                </span>
                <Button
                  onClick={handleCreateEntry}
                  disabled={isCreating || !newEntry.trim()}
                  className="bg-amber-600 hover:bg-amber-700 text-white"
                >
                  {isCreating ? 'Erstelle...' : 'Eintrag hinzufügen'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Existing Entries */}
        <div className="space-y-4">
          {isLoading ? (
            <div className="text-center text-amber-200 py-8">
              <div className="w-8 h-8 mx-auto mb-4 border-2 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
              <p>Logbuch wird geladen...</p>
            </div>
          ) : entries.length > 0 ? (
            entries.map((entry) => (
              <Card key={entry.id} className="bg-gradient-to-b from-amber-50/95 to-white/90 border border-amber-300 shadow-md">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div className="text-sm text-amber-700">
                      <strong>{entry.authorName}</strong> • {formatDate(entry.createdAt)}
                      {entry.updatedAt !== entry.createdAt && (
                        <span className="ml-2 italic">(bearbeitet: {formatDate(entry.updatedAt)})</span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {/* Only allow editing own entries */}
                      {((sessionData?.role === 'dm' && entry.authorRole === 'dm') ||
                        (sessionData?.role === 'player' && entry.authorName === sessionData?.playerName)) && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditEntry(entry)}
                            className="p-1 h-7 w-7"
                            title="Bearbeiten"
                          >
                            <Edit2 className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteEntry(entry.id)}
                            className="p-1 h-7 w-7 text-red-600 hover:text-red-700"
                            title="Löschen"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  
                  {editingEntry === entry.id ? (
                    <div className="space-y-3">
                      <Textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="min-h-[100px] bg-white border-amber-300 focus:border-amber-500 text-black"
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={handleSaveEdit}
                          className="bg-green-600 hover:bg-green-700 text-white"
                        >
                          <Save className="w-3 h-3 mr-1" />
                          Speichern
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleCancelEdit}
                        >
                          <X className="w-3 h-3 mr-1" />
                          Abbrechen
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-black whitespace-pre-wrap leading-relaxed">
                      {entry.content}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="text-center text-amber-200 py-12">
              <ScrollText className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg">Das Logbuch ist noch leer</p>
              <p className="text-sm opacity-75">Erstellen Sie den ersten Eintrag für Ihr Abenteuer!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Logbook;