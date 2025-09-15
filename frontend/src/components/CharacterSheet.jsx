import React, { useEffect, useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { FileText, Plus, Trash2, ChevronLeft, ChevronRight, Image as ImageIcon, Check } from 'lucide-react';
import { CharacterService } from '../services/characterService';
import { toast } from '../hooks/use-toast';

const ParchmentPage = ({ value, onChange, backgroundUrl }) => (
  <div className="relative rounded-lg border border-amber-400 overflow-hidden">
    {/* Background layer */}
    <div
      className="absolute inset-0 bg-cover bg-center"
      style={{ backgroundImage: `url(${backgroundUrl})` }}
    />
    {/* Content layer */}
    <div className="relative p-3 bg-amber-50/70">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-64 bg-transparent border border-amber-300 rounded p-3 text-[18px] font-bold text-stone-900 placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
        placeholder="Eigene Notizen..."
      />
    </div>
  </div>
);

const CharacterSheet = ({ sessionData }) => {
  const [fileUrl, setFileUrl] = useState(null);
  const [notes, setNotes] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [bgInput, setBgInput] = useState('');
  const [parchmentBgUrl, setParchmentBgUrl] = useState('https://i.imgur.com/8w1i1lB.png');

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
      setNotes(data);
      if (data.length > 0) setCurrentPage(0);
    } catch (e) {
      setNotes([]);
    }
  };

  const loadSettings = async () => {
    if (!sessionId || !playerId) return;
    try {
      const s = await CharacterService.getNotesSettings(sessionId, playerId);
      if (s?.parchmentBackgroundUrl) setParchmentBgUrl(s.parchmentBackgroundUrl);
    } catch {}
  };

  useEffect(() => {
    loadMeta();
    loadNotes();
    loadSettings();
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
      setCurrentPage(notes.length); // jump to new page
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

  const applyBackground = async () => {
    const url = (bgInput || '').trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) {
      toast({ title: 'Hinweis', description: 'Bitte eine gültige http/https URL angeben.', variant: 'destructive' });
      return;
    }
    try {
      const s = await CharacterService.updateNotesSettings(sessionId, playerId, { parchmentBackgroundUrl: url });
      setParchmentBgUrl(s.parchmentBackgroundUrl || url);
      setBgInput('');
      toast({ title: 'Gespeichert', description: 'Pergament-Hintergrund aktualisiert.' });
    } catch {
      toast({ title: 'Fehler', description: 'Hintergrund konnte nicht gespeichert werden.', variant: 'destructive' });
    }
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

      {/* Notes header with background controls */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h3 className="text-amber-200 font-semibold">Pergament-Notizen</h3>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-amber-900/30 p-2 rounded border border-amber-700/40">
            <ImageIcon className="w-4 h-4 text-amber-300" />
            <input
              type="url"
              value={bgInput}
              onChange={(e) => setBgInput(e.target.value)}
              placeholder="Hintergrund-URL (http/https)"
              className="w-64 px-2 py-1 text-sm bg-amber-100/80 border border-amber-300 rounded text-amber-900 placeholder-amber-700/60 focus:outline-none"
            />
            <Button onClick={applyBackground} className="bg-amber-700 hover:bg-amber-800 text-white h-8 px-3 text-xs">
              <Check className="w-4 h-4 mr-1" /> Anwenden
            </Button>
          </div>
          <Button onClick={handleAddPage} className="bg-amber-700 hover:bg-amber-800 text-white text-sm">
            <Plus className="w-4 h-4 mr-1" /> Seite hinzufügen
          </Button>
        </div>
      </div>

      {/* Pagination and actions */}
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
        <div>
          <Button onClick={handleDeleteCurrent} disabled={totalPages === 0} variant="outline" className="border-red-400 text-red-300 hover:bg-red-900/20 h-8 px-3 text-xs">
            <Trash2 className="w-4 h-4 mr-1" /> Seite löschen
          </Button>
        </div>
      </div>

      {/* Current page */}
      {currentNote ? (
        <ParchmentPage value={currentNote.content} onChange={(val) => handleChangeNote(currentNote.id, val)} backgroundUrl={parchmentBgUrl} />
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