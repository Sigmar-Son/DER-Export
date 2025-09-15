import React, { useEffect, useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { FileText, Plus, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { CharacterService } from '../services/characterService';
import { toast } from '../hooks/use-toast';

const ParchmentPage = ({ value, onChange }) => (
  <div className="rounded-lg border border-amber-400 bg-amber-50 p-3">
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full h-64 bg-amber-50 border border-amber-300 rounded p-3 text-[18px] font-bold text-stone-900 placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
      placeholder="Eigene Notizen..."
    />
  </div>
);

const CharacterSheet = ({ sessionData }) => {
  const [fileUrl, setFileUrl] = useState(null);
  const [notes, setNotes] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [saving, setSaving] = useState(false);

  const sessionId = sessionData?.sessionId;
  const playerId = sessionData?.playerId;

  const loadMeta = async () => {
    if (!sessionId || !playerId) return;
    try {
      const meta = await CharacterService.getSheetMeta(sessionId, playerId);
      if (meta?.fileEndpoint) setFileUrl(CharacterService.fileUrl(sessionId, playerId));
    } catch (e) {
      setFileUrl(null);
    }
  };

  const loadNotes = async () => {
    if (!sessionId || !playerId) return;
    try {
      const data = await CharacterService.getNotes(sessionId, playerId);
      if (data.length === 0) {
        // ensure one default page exists
        const first = await CharacterService.createNote(sessionId, playerId);
        setNotes([first]);
      } else {
        setNotes(data);
      }
      setCurrentPage(0);
    } catch (e) {
      setNotes([]);
    }
  };

  useEffect(() => {
    loadMeta();
    loadNotes();
  }, [sessionId, playerId]);

  // Debounced autosave per note
  const saveTimers = useRef({});
  const scheduleSave = (noteId, content) => {
    if (saveTimers.current[noteId]) clearTimeout(saveTimers.current[noteId]);
    saveTimers.current[noteId] = setTimeout(async () => {
      setSaving(true);
      try {
        await CharacterService.updateNote(sessionId, playerId, noteId, content);
      } catch {
        toast({ title: 'Fehler', description: 'Autosave fehlgeschlagen.', variant: 'destructive' });
      } finally {
        setSaving(false);
      }
    }, 600);
  };

  const handleAddPage = async () => {
    try {
      const newNote = await CharacterService.createNote(sessionId, playerId);
      setNotes((prev) => [...prev, newNote]);
      setCurrentPage(notes.length);
    } catch {
      toast({ title: 'Fehler', description: 'Seite konnte nicht angelegt werden.', variant: 'destructive' });
    }
  };

  const handleDeleteCurrent = async () => {
    if (notes.length === 0) return;
    const note = notes[currentPage];
    if (!note) return;
    const ok = window.confirm('Diese Seite wirklich löschen?');
    if (!ok) return;
    try {
      await CharacterService.deleteNote(sessionId, playerId, note.id);
      const newNotes = notes.filter((n) => n.id !== note.id);
      setNotes(newNotes);
      const newIndex = Math.max(0, currentPage - 1);
      setCurrentPage(newIndex);
      // if no pages left, create one default again
      if (newNotes.length === 0) {
        const first = await CharacterService.createNote(sessionId, playerId);
        setNotes([first]);
        setCurrentPage(0);
      }
    } catch {
      toast({ title: 'Fehler', description: 'Seite konnte nicht gelöscht werden.', variant: 'destructive' });
    }
  };

  const handleChangeNote = (noteId, content) => {
    setNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, content } : n)));
    scheduleSave(noteId, content);
  };

  const totalPages = notes.length;
  const currentNote = notes[currentPage] || null;

  const gotoPrev = () => setCurrentPage((p) => Math.max(0, p - 1));
  const gotoNext = () => setCurrentPage((p) => Math.min(totalPages - 1, p + 1));

  const viewerUrl = fileUrl ? `${fileUrl}#toolbar=0&navpanes=0&scrollbar=0&zoom=page-width` : null;

  return (
    <div className="space-y-6">
      {/* PDF Viewer read-only with dynamic fit (page-width) */}
      <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
            <FileText className="w-5 h-5" /> Charakterbogen
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!viewerUrl ? (
            <div className="text-amber-700 text-sm">
              <p>Kein Charakterbogen gefunden. Bitte beim Spielleiter hinterlegen lassen.</p>
            </div>
          ) : (
            <div className="relative w-full max-w-[860px] mx-auto h-[75vh] rounded overflow-hidden bg-white">
              <iframe title="Charakterbogen" src={viewerUrl} className="w-full h-full block bg-white" />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination header */}
      <div className="flex items-center justify-between bg-amber-900/20 border border-amber-700/30 rounded p-2">
        <div className="flex items-center gap-2">
          <Button onClick={gotoPrev} disabled={currentPage <= 0} variant="outline" className="border-amber-400 text-amber-200 hover:bg-amber-900/20 h-8 px-2">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="text-amber-200 text-sm">Seite {totalPages === 0 ? 0 : currentPage + 1} / {totalPages}</div>
          <Button onClick={gotoNext} disabled={currentPage >= totalPages - 1} variant="outline" className="border-amber-400 text-amber-200 hover:bg-amber-900/20 h-8 px-2">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleAddPage} className="bg-amber-700 hover:bg-amber-800 text-white text-sm">
            <Plus className="w-4 h-4 mr-1" /> Seite hinzufügen
          </Button>
          <Button onClick={handleDeleteCurrent} disabled={totalPages === 0} variant="outline" className="border-red-400 text-red-300 hover:bg-red-900/20 h-8 px-3 text-xs">
            <Trash2 className="w-4 h-4 mr-1" /> Seite löschen
          </Button>
        </div>
      </div>

      {/* Current page */}
      {currentNote ? (
        <ParchmentPage value={currentNote.content} onChange={(val) => handleChangeNote(currentNote.id, val)} />
      ) : (
        <div className="text-amber-300 text-sm">Keine Seiten vorhanden.</div>
      )}

      <div className="text-right text-xs text-amber-300 opacity-70">
        {saving ? 'Speichere...' : 'Automatisch gespeichert'}
      </div>
    </div>
  );
};

export default CharacterSheet;