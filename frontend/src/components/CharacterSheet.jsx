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

      {/* Schnellnotizen */}
      <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
        <CardHeader>
          <CardTitle className="text-amber-900 flex items-center justify-between">
            <span>Charakternotizen</span>
            {autoSaving && (
              <span className="text-sm text-amber-600">Speichert...</span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={characterSheet.data.notes}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder="Hier können Sie Notizen zu Ihrem Charakter machen..."
            className="min-h-32 bg-white border-amber-300 focus:border-amber-500 text-lg font-bold"
          />
        </CardContent>
      </Card>
    </div>
  );
};

export default CharacterSheet;