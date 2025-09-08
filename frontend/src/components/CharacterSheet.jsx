import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Separator } from './ui/separator';
import { FileText, Plus, Trash2, Save, BookOpen, AlertCircle, Download } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { CharacterService } from '../services/characterService';

const CharacterSheet = ({ sessionData }) => {
  const [characterSheet, setCharacterSheet] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [activeView, setActiveView] = useState('sheet'); // 'sheet' or 'pages'
  const [editingPageId, setEditingPageId] = useState(null);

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
      
      setHasUnsavedChanges(false);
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

  const handleSave = async () => {
    if (!characterSheet || !hasUnsavedChanges) return;

    setIsSaving(true);
    try {
      const updatedSheet = await CharacterService.updateCharacterSheet(
        sessionData.sessionId,
        sessionData.playerId,
        {
          data: characterSheet.data,
          customPages: characterSheet.customPages
        }
      );

      setCharacterSheet(updatedSheet);
      setHasUnsavedChanges(false);
      
      toast({
        title: 'Gespeichert',
        description: 'Charakterbogen wurde erfolgreich gespeichert.',
      });
    } catch (error) {
      console.error('Error saving character sheet:', error);
      toast({
        title: 'Fehler beim Speichern',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDataChange = (field, value) => {
    if (!characterSheet) return;

    setCharacterSheet(prev => ({
      ...prev,
      data: {
        ...prev.data,
        [field]: value
      }
    }));
    setHasUnsavedChanges(true);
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
      setEditingPageId(null);
      toast({
        title: 'Seite gespeichert',
        description: 'Pergamentseite wurde aktualisiert.',
      });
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
      {/* Header with navigation and save button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h2 className="text-2xl font-bold text-amber-200 flex items-center gap-2">
            <FileText className="w-6 h-6" />
            Charakterbogen - {sessionData?.playerName}
          </h2>
          
          {/* View Toggle */}
          <div className="flex border border-amber-600/30 rounded-lg overflow-hidden">
            <button
              onClick={() => setActiveView('sheet')}
              className={`px-4 py-2 text-sm font-medium transition-all ${
                activeView === 'sheet'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-900/20 text-amber-200 hover:bg-amber-900/40'
              }`}
            >
              <FileText className="w-4 h-4 inline mr-2" />
              Charakterbogen
            </button>
            <button
              onClick={() => setActiveView('pages')}
              className={`px-4 py-2 text-sm font-medium transition-all ${
                activeView === 'pages'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-900/20 text-amber-200 hover:bg-amber-900/40'
              }`}
            >
              <BookOpen className="w-4 h-4 inline mr-2" />
              Pergamentseiten ({characterSheet.customPages?.length || 0})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasUnsavedChanges && (
            <span className="text-orange-400 text-sm flex items-center gap-1">
              <AlertCircle className="w-4 h-4" />
              Ungespeicherte Änderungen
            </span>
          )}
          
          <Button
            onClick={handleSave}
            disabled={isSaving || !hasUnsavedChanges}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            <Save className="w-4 h-4 mr-2" />
            {isSaving ? 'Speichert...' : 'Speichern'}
          </Button>
        </div>
      </div>

      {activeView === 'sheet' && (
        <div className="space-y-6">
          {/* PDF Character Sheet */}
          <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
            <CardHeader>
              <CardTitle className="text-amber-900 flex items-center justify-between">
                <span>Offizieller Charakterbogen</span>
                <Button
                  onClick={() => window.open(CharacterService.getCharacterSheetPdfUrl(), '_blank')}
                  className="bg-amber-600 hover:bg-amber-700 text-white"
                  size="sm"
                >
                  <Download className="w-4 h-4 mr-2" />
                  PDF öffnen
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center text-amber-800 mb-4">
                <p className="text-lg font-semibold">Der Eine Ring - Zweite Edition</p>
                <p className="text-sm">Charakterbogen im Querformat</p>
              </div>
              
              {/* PDF Embed */}
              <div className="w-full h-96 border-2 border-amber-300 rounded-lg overflow-hidden bg-white">
                <iframe
                  src={CharacterService.getCharacterSheetPdfUrl()}
                  className="w-full h-full"
                  title="Charakterbogen PDF"
                />
              </div>
              
              <div className="mt-4 text-center text-amber-700 text-sm">
                <p>📋 Der offizielle Charakterbogen wird als Asset behandelt und nicht verändert.</p>
                <p>Nutzen Sie die Pergamentseiten für zusätzliche Notizen und Anpassungen.</p>
              </div>
            </CardContent>
          </Card>

          {/* Quick Notes Section */}
          <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
            <CardHeader>
              <CardTitle className="text-amber-900">Schnellnotizen</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={characterSheet.data.notes}
                onChange={(e) => handleDataChange('notes', e.target.value)}
                placeholder="Hier können Sie schnelle Notizen zu Ihrem Charakter machen..."
                className="min-h-32 bg-white border-amber-300 focus:border-amber-500"
              />
            </CardContent>
          </Card>
        </div>
      )}

      {activeView === 'pages' && (
        <div className="space-y-6">
          {/* Add Page Button */}
          <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
            <CardContent className="p-4">
              <Button
                onClick={handleAddCustomPage}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white"
              >
                <Plus className="w-4 h-4 mr-2" />
                Neue Pergamentseite hinzufügen
              </Button>
            </CardContent>
          </Card>

          {/* Custom Pages */}
          {characterSheet.customPages && characterSheet.customPages.length > 0 ? (
            <div className="space-y-4">
              {characterSheet.customPages.map((page, index) => (
                <Card 
                  key={page.id} 
                  className="bg-gradient-to-b from-yellow-100/95 to-yellow-50/90 border-2 border-yellow-600 shadow-lg"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-yellow-900 text-lg">
                        {editingPageId === page.id ? (
                          <Input
                            defaultValue={page.title}
                            className="bg-white border-yellow-400 focus:border-yellow-600"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleUpdateCustomPage(
                                  page.id,
                                  e.target.value,
                                  page.content
                                );
                              }
                            }}
                          />
                        ) : (
                          <span className="cursor-pointer" onClick={() => setEditingPageId(page.id)}>
                            {page.title}
                          </span>
                        )}
                      </CardTitle>
                      
                      <div className="flex items-center gap-2">
                        <Button
                          onClick={() => handleDeleteCustomPage(page.id)}
                          variant="outline"
                          size="sm"
                          className="border-red-400 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  
                  <CardContent>
                    <Textarea
                      defaultValue={page.content}
                      placeholder="Schreiben Sie hier Ihre Notizen auf dieses Pergament..."
                      className="min-h-48 bg-yellow-50/50 border-yellow-300 focus:border-yellow-500 font-serif text-yellow-900 placeholder-yellow-600"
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
          ) : (
            <div className="text-center text-amber-200 py-12">
              <BookOpen className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <h3 className="text-xl font-bold mb-2">Keine Pergamentseiten</h3>
              <p>Erstellen Sie zusätzliche Seiten für Ihre Charakternotizen.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CharacterSheet;