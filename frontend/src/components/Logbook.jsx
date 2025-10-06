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
      // Echte lokale Zeit des Clients mit Zeitzone-Offset senden
      const now = new Date();
      const clientTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      
      // Zeitzone-Offset berechnen und korrekte lokale Zeit erstellen
      const timezoneOffset = now.getTimezoneOffset();
      const localTime = new Date(now.getTime() - (timezoneOffset * 60000));
      
      // Lokale Zeit im ISO-Format OHNE Z-Suffix (damit es nicht als UTC interpretiert wird)
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const seconds = String(now.getSeconds()).padStart(2, '0');
      
      const clientLocalTimestamp = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
      
      // Debug-Ausgaben
      console.log('Client local time:', now.toLocaleString('de-DE'));
      console.log('Client timezone:', clientTimezone);
      console.log('UTC time:', now.toISOString());
      console.log('Sending client time:', clientLocalTimestamp);
      
      const entryData = {
        content: newEntry,
        authorName: sessionData?.role === 'dm' ? 'Dungeonmaster' : sessionData?.playerName || 'Unbekannt',
        authorRole: sessionData?.role || 'player',
        clientTimestamp: clientLocalTimestamp, // Echte lokale Client-Zeit
        clientTimezone: clientTimezone
      };

      const createdEntry = await LogbookService.createLogbookEntry(sessionData.sessionId, entryData);
      setEntries(prev => [createdEntry, ...prev]);
      setNewEntry('');
      setCurrentEntryIndex(0); // Springe zum neuen Eintrag (oben in der Liste)
      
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
    
    // Heute, gestern oder volles Datum anzeigen (basierend auf lokaler Zeit)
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
        minute: '2-digit'
      });
    } else {
      // Volles Datum für ältere Einträge
      return date.toLocaleString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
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

        {/* Entry Navigation & Display */}
        {isLoading ? (
          <div className="text-center text-amber-200 py-8">
            <div className="w-8 h-8 mx-auto mb-4 border-2 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
            <p>Logbuch wird geladen...</p>
          </div>
        ) : entries.length > 0 ? (
          <div className="space-y-4">
            {/* Navigation Header */}
            <div className="flex items-center justify-between bg-gradient-to-r from-amber-100 to-amber-50 border border-amber-300 rounded-lg p-4">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-amber-700" />
                <span className="text-amber-900 font-semibold">
                  Eintrag {currentEntryIndex + 1} von {entries.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  onClick={goToPrevEntry}
                  disabled={currentEntryIndex === 0}
                  variant="outline"
                  size="sm"
                  className="border-amber-300 text-amber-800 hover:bg-amber-100"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Vorheriger
                </Button>
                <Button
                  onClick={goToNextEntry}
                  disabled={currentEntryIndex === entries.length - 1}
                  variant="outline"
                  size="sm"
                  className="border-amber-300 text-amber-800 hover:bg-amber-100"
                >
                  Nächster
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>

            {/* Current Entry Display */}
            {entries[currentEntryIndex] && (
              <Card className="bg-gradient-to-b from-amber-50/95 to-white/90 border border-amber-300 shadow-md">
                <CardContent className="p-0">
                  {/* Entry Header */}
                  <div className="p-4 border-b border-amber-200 bg-gradient-to-r from-amber-100/50 to-transparent">
                    <div className="flex justify-between items-start">
                      <div className="text-sm text-amber-700">
                        <strong>{entries[currentEntryIndex].authorName}</strong> • {formatDate(entries[currentEntryIndex].createdAt)}
                        {entries[currentEntryIndex].updatedAt !== entries[currentEntryIndex].createdAt && (
                          <span className="ml-2 italic">(bearbeitet: {formatDate(entries[currentEntryIndex].updatedAt)})</span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {/* Only allow editing own entries */}
                        {((sessionData?.role === 'dm' && entries[currentEntryIndex].authorRole === 'dm') ||
                          (sessionData?.role === 'player' && entries[currentEntryIndex].authorName === sessionData?.playerName)) && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEditEntry(entries[currentEntryIndex])}
                              className="p-1 h-7 w-7"
                              title="Bearbeiten"
                            >
                              <Edit2 className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDeleteEntry(entries[currentEntryIndex].id)}
                              className="p-1 h-7 w-7 text-red-600 hover:text-red-700"
                              title="Löschen"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Entry Content - A4 Height Limited with Scroll */}
                  <div className="p-4">
                    {editingEntry === entries[currentEntryIndex].id ? (
                      <div className="space-y-3">
                        <Textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="min-h-[400px] max-h-[700px] bg-white border-amber-300 focus:border-amber-500 resize-none overflow-auto"
                          style={{ height: '600px' }}
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingEntry(null);
                              setEditContent('');
                            }}
                            className="px-3 h-8"
                          >
                            <X className="w-3 h-3 mr-1" />
                            Abbrechen
                          </Button>
                          <Button
                            size="sm"
                            onClick={handleSaveEdit}
                            className="bg-amber-600 hover:bg-amber-700 text-white px-3 h-8"
                          >
                            <Save className="w-3 h-3 mr-1" />
                            Speichern
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div 
                        className="prose prose-sm max-w-none text-gray-800 overflow-auto bg-white border border-amber-200 rounded p-4"
                        style={{ 
                          height: '600px', // A4-ähnliche Höhe (ca. 21cm = ~600px bei Standard-DPI)
                          lineHeight: '1.5'
                        }}
                      >
                        <div className="whitespace-pre-wrap">{entries[currentEntryIndex].content}</div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <div className="text-center text-amber-200 py-12">
            <ScrollText className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p className="text-xl">Noch keine Einträge im Logbuch</p>
            <p className="text-sm opacity-75 mt-2">Erstellen Sie den ersten Eintrag oben.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Logbook;