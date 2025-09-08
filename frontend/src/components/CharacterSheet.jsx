import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { FileText, Plus, Trash2, BookOpen, AlertCircle } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { CharacterService } from '../services/characterService';

const CharacterSheet = ({ sessionData }) => {
  const [characterSheet, setCharacterSheet] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [autoSaving, setAutoSaving] = useState(false);

  // Initialize empty character data structure
  const getEmptyCharacterData = () => ({
    name: '',
    culture: '',
    calling: '',
    fellowship: '',
    awe: 0,
    athletics: 0,
    awareness: 0,
    hunting: 0,
    song: 0,
    craft: 0,
    enhearten: 0,
    travel: 0,
    insight: 0,
    healing: 0,
    courtesy: 0,
    battle: 0,
    persuade: 0,
    stealth: 0,
    scan: 0,
    explore: 0,
    riddle: 0,
    lore: 0,
    strength: 0,
    heart: 0,
    wits: 0,
    endurance: 0,
    hate: 0,
    parry: 0,
    armour: 0,
    shield: 0,
    exhausted: false,
    miserable: false,
    wounded: false,
    poisoned: false,
    advantages: [],
    equipment: [],
    rewards: [],
    notes: ''
  });

  // Load character sheet on component mount
  useEffect(() => {
    loadCharacterSheet();
  }, [sessionData?.sessionId, sessionData?.playerId]);

  const loadCharacterSheet = async () => {
    if (!sessionData?.sessionId || !sessionData?.playerId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const existingSheet = await CharacterService.getCharacterSheet(
        sessionData.sessionId,
        sessionData.playerId
      );

      if (existingSheet) {
        setCharacterSheet(existingSheet);
      } else {
        // Create new empty character sheet
        const emptyData = getEmptyCharacterData();
        const newSheet = await CharacterService.createCharacterSheet(
          sessionData.sessionId,
          sessionData.playerId,
          sessionData.playerName || 'Unbekannt',
          emptyData
        );
        setCharacterSheet(newSheet);
      }
      
    } catch (error) {
      console.error('Error loading character sheet:', error);
      toast({
        title: 'Fehler beim Laden',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-save function with debouncing
  const autoSave = async (updateData) => {
    if (!characterSheet || autoSaving) return;

    setAutoSaving(true);
    try {
      const updatedSheet = await CharacterService.updateCharacterSheet(
        sessionData.sessionId,
        sessionData.playerId,
        updateData
      );
      setCharacterSheet(updatedSheet);
    } catch (error) {
      console.error('Auto-save error:', error);
      toast({
        title: 'Speicherfehler',
        description: 'Änderungen konnten nicht gespeichert werden.',
        variant: 'destructive',
      });
    } finally {
      setAutoSaving(false);
    }
  };

  const handleNotesChange = (value) => {
    // Update local state immediately
    setCharacterSheet(prev => ({
      ...prev,
      data: {
        ...prev.data,
        notes: value
      }
    }));
    
    // Auto-save after input
    autoSave({
      data: {
        ...characterSheet.data,
        notes: value
      },
      customPages: characterSheet.customPages
    });
  };

  const handleAddCustomPage = async () => {
    try {
      const updatedSheet = await CharacterService.addCustomPage(
        sessionData.sessionId,
        sessionData.playerId,
        `Pergamentseite ${(characterSheet?.customPages?.length || 0) + 1}`,
        ''
      );
      
      setCharacterSheet(updatedSheet);
      toast({
        title: 'Seite hinzugefügt',
        description: 'Neue Pergamentseite wurde erstellt.',
      });
    } catch (error) {
      console.error('Error adding custom page:', error);
      toast({
        title: 'Fehler',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleUpdateCustomPage = async (pageId, title, content) => {
    try {
      const updatedSheet = await CharacterService.updateCustomPage(
        sessionData.sessionId,
        sessionData.playerId,
        pageId,
        title,
        content
      );
      
      setCharacterSheet(updatedSheet);
    } catch (error) {
      console.error('Error updating custom page:', error);
      toast({
        title: 'Fehler',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleDeleteCustomPage = async (pageId) => {
    if (!confirm('Möchten Sie diese Pergamentseite wirklich löschen?')) return;

    try {
      const updatedSheet = await CharacterService.deleteCustomPage(
        sessionData.sessionId,
        sessionData.playerId,
        pageId
      );
      
      setCharacterSheet(updatedSheet);
      toast({
        title: 'Seite gelöscht',
        description: 'Pergamentseite wurde entfernt.',
      });
    } catch (error) {
      console.error('Error deleting custom page:', error);
      toast({
        title: 'Fehler',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center text-amber-200">
          <FileText className="w-12 h-12 mx-auto mb-4 opacity-50 animate-pulse" />
          <p>Charakterbogen wird geladen...</p>
        </div>
      </div>
    );
  }

  if (!characterSheet) {
    return (
      <div className="text-center text-amber-200 py-12">
        <AlertCircle className="w-16 h-16 mx-auto mb-4 opacity-50" />
        <h2 className="text-2xl font-bold mb-2">Fehler beim Laden</h2>
        <p>Charakterbogen konnte nicht geladen werden.</p>
        <Button 
          onClick={loadCharacterSheet} 
          className="mt-4 bg-amber-600 hover:bg-amber-700"
        >
          Erneut versuchen
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* PDF Character Sheet - Full Size */}
      <div className="w-full">
        <iframe
          src={CharacterService.getCharacterSheetPdfUrl()}
          className="w-full h-screen border-0"
          title="Charakterbogen PDF"
        />
      </div>

      {/* Schnellnotizen mit Pergamentseiten */}
      <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
        <CardHeader>
          <CardTitle className="text-amber-900 flex items-center justify-between">
            <span>Schnellnotizen & Pergamentseiten</span>
            {autoSaving && (
              <span className="text-sm text-amber-600">Speichert...</span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Schnellnotizen */}
          <div>
            <h3 className="text-amber-800 font-semibold mb-2">Notizen</h3>
            <Textarea
              value={characterSheet.data.notes}
              onChange={(e) => handleNotesChange(e.target.value)}
              placeholder="Hier können Sie schnelle Notizen zu Ihrem Charakter machen..."
              className="min-h-32 bg-white border-amber-300 focus:border-amber-500 text-lg font-bold"
            />
          </div>

          {/* Add Page Button */}
          <div>
            <Button
              onClick={handleAddCustomPage}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Neue Pergamentseite hinzufügen
            </Button>
          </div>

          {/* Custom Pergament Pages */}
          {characterSheet.customPages && characterSheet.customPages.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-amber-800 font-semibold">Pergamentseiten</h3>
              {characterSheet.customPages.map((page, index) => (
                <Card 
                  key={page.id} 
                  className="bg-gradient-to-b from-yellow-100/95 to-yellow-50/90 border-2 border-yellow-600"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-yellow-900 text-lg">
                        {page.title}
                      </CardTitle>
                      
                      <Button
                        onClick={() => handleDeleteCustomPage(page.id)}
                        variant="outline"
                        size="sm"
                        className="border-red-400 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardHeader>
                  
                  <CardContent>
                    <Textarea
                      defaultValue={page.content}
                      placeholder="Schreiben Sie hier Ihre Notizen auf dieses Pergament..."
                      className="min-h-48 bg-yellow-50/50 border-yellow-300 focus:border-yellow-500 font-serif text-yellow-900 placeholder-yellow-600 text-lg font-bold"
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3csvg width='100' height='100' xmlns='http://www.w3.org/2000/svg'%3e%3cdefs%3e%3cpattern id='grain' patternUnits='userSpaceOnUse' width='100' height='100'%3e%3cfilter id='noiseFilter'%3e%3cfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3e%3c/filter%3e%3crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.05'/%3e%3c/pattern%3e%3c/defs%3e%3crect width='100%25' height='100%25' fill='url(%23grain)'/%3e%3c/svg%3e")`,
                        backgroundBlendMode: 'multiply'
                      }}
                      onBlur={(e) => {
                        if (e.target.value !== page.content) {
                          handleUpdateCustomPage(page.id, page.title, e.target.value);
                        }
                      }}
                    />
                    
                    <div className="mt-3 text-xs text-yellow-700 text-right">
                      Pergamentseite {index + 1} • Im Querformat
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CharacterSheet;