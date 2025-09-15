import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { FileText, Plus } from 'lucide-react';
import { CharacterService } from '../services/characterService';
import { toast } from '../hooks/use-toast';

const debounce = (fn, delay = 500) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
};

const ParchmentPage = ({ value, onChange }) => (
  <div className="rounded-lg border border-amber-400 bg-[url('https://i.imgur.com/8w1i1lB.png')] bg-cover bg-center bg-no-repeat p-3">
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full h-64 bg-amber-50/80 border border-amber-300 rounded p-3 text-[18px] font-bold text-stone-900 placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
      placeholder="Eigene Notizen..."
    />
  </div>
);

const CharacterSheet = ({ sessionData }) => {
  const [fileUrl, setFileUrl] = useState(null);
  const [notes, setNotes] = useState([]);
  const [saving, setSaving] = useState(false);

  const sessionId = sessionData?.sessionId;
  const playerId = sessionData?.playerId;

  const loadMeta = async () => {
    if (!sessionId || !playerId) return;
    try {
      const meta = await CharacterService.getSheetMeta(sessionId, playerId);
      if (meta?.fileEndpoint) {
        setFileUrl(CharacterService.fileUrl(sessionId, playerId));
      }
    } catch (e) {
      setFileUrl(null);
    }
  };

  const loadNotes = async () => {
    if (!sessionId || !playerId) return;
    try {
      const data = await CharacterService.getNotes(sessionId, playerId);
      setNotes(data);
    } catch (e) {
      setNotes([]);
    }
  };

  useEffect(() => {
    loadMeta();
    loadNotes();
  }, [sessionId, playerId]);

  const debouncedSave = useRef(
    debounce(async (noteId, content) => {
      setSaving(true);
      try {
        await CharacterService.updateNote(sessionId, playerId, noteId, content);
      } catch (e) {
        toast({ title: 'Fehler', description: 'Autosave fehlgeschlagen.', variant: 'destructive' });
      } finally {
        setSaving(false);
      }
    }, 600)
  ).current;

  const handleAddPage = async () => {
    try {
      const newNote = await CharacterService.createNote(sessionId, playerId);
      setNotes((prev) => [...prev, newNote]);
    } catch (e) {
      toast({ title: 'Fehler', description: 'Seite konnte nicht angelegt werden.', variant: 'destructive' });
    }
  };

  const handleChangeNote = (noteId, content) => {
    setNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, content } : n)));
    debouncedSave(noteId, content);
  };

  return (
    <div className="space-y-6">
      {/* PDF Viewer read-only */}
      <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
            <FileText className="w-5 h-5" /> Charakterbogen
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!fileUrl ? (
            <div className="text-amber-700 text-sm">
              <p>Kein Charakterbogen gefunden. Bitte beim Spielleiter hinterlegen lassen.</p>
            </div>
          ) : (
            <div className="relative w-full max-w-[860px] mx-auto aspect-[1/1.4142] border border-amber-300 rounded overflow-hidden bg-white">
              <iframe title="Charakterbogen" src={fileUrl} className="w-full h-full block" />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Parchment Notes */}
      <div className="flex items-center justify-between">
        <h3 className="text-amber-200 font-semibold">Pergament-Notizen</h3>
        <Button onClick={handleAddPage} className="bg-amber-700 hover:bg-amber-800 text-white text-sm">
          <Plus className="w-4 h-4 mr-1" /> Seite hinzufügen
        </Button>
      </div>

      {notes.length === 0 && (
        <div className="text-amber-300 text-sm">Noch keine Notizen. Füge eine Seite hinzu, um zu beginnen.</div>
      )}

      <div className="space-y-4">
        {notes.map((note) => (
          <ParchmentPage key={note.id} value={note.content} onChange={(val) => handleChangeNote(note.id, val)} />
        ))}
      </div>

      <div className="text-right text-xs text-amber-300 opacity-70">
        {saving ? 'Speichere...' : 'Automatisch gespeichert'}
      </div>
    </div>
  );
};

export default CharacterSheet;