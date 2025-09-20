import React, { useEffect, useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { FileText, Plus, Trash2, ChevronLeft, ChevronRight, Edit3, Save, X, List } from 'lucide-react';
import { CharacterService } from '../services/characterService';
import { SessionService } from '../services/sessionService';
import { toast } from '../hooks/use-toast';
import { loadPdfArrayBuffer, writeOverlayToBlank } from '../services/pdfFormService';
import PdfOverlayViewer from './PdfOverlayViewer';

const ParchmentPage = ({ value, onChange, readOnly }) => (
  <div className="rounded-lg border border-amber-400 bg-amber-50 p-3">
    <textarea
      value={value}
      onChange={(e) => !readOnly && onChange(e.target.value)}
      readOnly={readOnly}
      className={`w-full h-64 bg-amber-50 border border-amber-300 rounded p-3 text-[18px] font-bold text-stone-900 placeholder-stone-500 focus:outline-none ${readOnly ? 'opacity-80 cursor-not-allowed' : 'focus:ring-2 focus:ring-amber-400'}`}
      placeholder="Eigene Notizen..."
    />
  </div>
);

const CharacterSheet = ({ sessionData, readOnly = false, viewAsPlayerId, viewAsPlayerName }) => {
  const [fileUrl, setFileUrl] = useState(null);
  const [notes, setNotes] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [mapping, setMapping] = useState([]);
  const [fieldValues, setFieldValues] = useState({});
  const [showManual, setShowManual] = useState(false);
  const [resolvedPlayerId, setResolvedPlayerId] = useState(null);

  const sessionId = sessionData?.sessionId;
  const basePlayerId = sessionData?.playerId;
  const effectivePlayerId = readOnly ? viewAsPlayerId : (basePlayerId || resolvedPlayerId);

  const resolvePlayerIdByName = async () => {
    if (!sessionId || !sessionData?.playerName || basePlayerId) return;
    try {
      const profiles = await SessionService.getSessionProfiles(sessionId);
      const match = profiles.find(p => p.role === 'player' && p.ingameName === sessionData.playerName);
      if (match) setResolvedPlayerId(match.id);
    } catch {}
  };

  const loadMeta = async () => {
    if (!sessionId || !effectivePlayerId) return;
    try {
      const meta = await CharacterService.getSheetMeta(sessionId, effectivePlayerId);
      if (meta?.fileEndpoint) setFileUrl(CharacterService.fileUrl(sessionId, effectivePlayerId));
    } catch (e) {
      setFileUrl(null);
    }
  };

  const loadNotes = async () => {
    if (!sessionId || !effectivePlayerId) return;
    try {
      const data = await CharacterService.getNotes(sessionId, effectivePlayerId);
      if (!readOnly) {
        if (data.length === 0) {
          const first = await CharacterService.createNote(sessionId, effectivePlayerId);
          setNotes([first]);
        } else {
          setNotes(data);
        }
      } else {
        setNotes(data);
      }
      setCurrentPage(0);
    } catch (e) {
      setNotes([]);
    }
  };

  const loadMapping = async () => {
    try {
      const m = await CharacterService.getMapping();
      setMapping(m.mapping || []);
      const vals = {};
      for (const entry of m.mapping || []) vals[entry.name] = '';
      setFieldValues(vals);
    } catch (e) {
      setMapping([]);
    }
  };

  useEffect(() => {
    resolvePlayerIdByName();
  }, [sessionId, sessionData?.playerName, basePlayerId]);

  useEffect(() => {
    setFileUrl(null);
    setNotes([]);
    setCurrentPage(0);
    setEditMode(false);
    setMapping([]);
    setFieldValues({});
    if (effectivePlayerId) {
      loadMeta();
      loadNotes();
      loadMapping();
    }
  }, [sessionId, effectivePlayerId, readOnly]);

  // Debounced autosave per note
  const saveTimers = useRef({});
  const scheduleSave = (noteId, content) => {
    if (readOnly) return;
    if (saveTimers.current[noteId]) clearTimeout(saveTimers.current[noteId]);
    saveTimers.current[noteId] = setTimeout(async () => {
      setSaving(true);
      try {
        await CharacterService.updateNote(sessionId, effectivePlayerId, noteId, content);
      } catch {
        toast({ title: 'Fehler', description: 'Autosave fehlgeschlagen.', variant: 'destructive' });
      } finally {
        setSaving(false);
      }
    }, 600);
  };

  const handleAddPage = async () => {
    if (readOnly) return;
    try {
      const newNote = await CharacterService.createNote(sessionId, effectivePlayerId);
      setNotes((prev) => [...prev, newNote]);
      setCurrentPage(notes.length);
    } catch {
      toast({ title: 'Fehler', description: 'Seite konnte nicht angelegt werden.', variant: 'destructive' });
    }
  };

  const handleDeleteCurrent = async () => {
    if (readOnly || notes.length === 0) return;
    const note = notes[currentPage];
    if (!note) return;
    const ok = window.confirm('Diese Seite wirklich löschen?');
    if (!ok) return;
    try {
      await CharacterService.deleteNote(sessionId, effectivePlayerId, note.id);
      const newNotes = notes.filter((n) => n.id !== note.id);
      setNotes(newNotes);
      const newIndex = Math.max(0, currentPage - 1);
      setCurrentPage(newIndex);
      if (newNotes.length === 0) {
        const first = await CharacterService.createNote(sessionId, effectivePlayerId);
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

  const viewerRegion = fileUrl ? (
    <div className="relative w-full max-w-[860px] mx-auto">
      <PdfOverlayViewer
        fileUrl={fileUrl}
        mapping={editMode ? mapping : []}
        values={fieldValues}
        onChange={(name, v) => setFieldValues((prev) => ({ ...prev, [name]: v }))}
        readOnly={readOnly || !editMode}
        maxWidth={860}
        renderMode={editMode ? 'full' : 'preview'}
      />
    </div>
  ) : (
    <div className="text-amber-700 text-sm">Kein Charakterbogen gefunden.</div>
  );

  const startEdit = async () => {
    if (readOnly || !fileUrl) return;
    if (!mapping || mapping.length === 0) {
      toast({ title: 'Hinweis', description: 'Kein Feld-Mapping vorhanden. Bitte Formular-Mapping importieren.', variant: 'destructive' });
      return;
    }
    setEditMode(true);
  };

  const cancelEdit = () => {
    setEditMode(false);
  };

  const savePdf = async () => {
    if (readOnly || !fileUrl) return;
    try {
      setSaving(true);
      const buf = await loadPdfArrayBuffer(fileUrl);
      const editedBlob = await writeOverlayToBlank(buf, mapping, fieldValues);
      const editedFile = new File([editedBlob], 'charakterbogen.pdf', { type: 'application/pdf' });
      await CharacterService.replaceSheet(sessionId, effectivePlayerId, editedFile);
      await loadMeta();
      setEditMode(false);
      toast({ title: 'Gespeichert', description: 'Charakterbogen aktualisiert.' });
    } catch (e) {
      toast({ title: 'Fehler', description: 'Speichern fehlgeschlagen.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* PDF Viewer with overlay */}
      <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
            <FileText className="w-5 h-5" /> Charakterbogen {readOnly && viewAsPlayerName ? `– ${viewAsPlayerName}` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {viewerRegion}
          {!readOnly && fileUrl && (
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              {!editMode ? (
                <Button onClick={startEdit} className="bg-amber-700 hover:bg-amber-800 text-white text-sm">
                  <Edit3 className="w-4 h-4 mr-1" /> Bearbeiten
                </Button>
              ) : (
                <>
                  <Button onClick={savePdf} disabled={saving} className="bg-green-700 hover:bg-green-800 text-white text-sm">
                    <Save className="w-4 h-4 mr-1" /> Speichern
                  </Button>
                  <Button onClick={cancelEdit} variant="outline" className="border-amber-400 text-amber-800 text-sm">
                    <X className="w-4 h-4 mr-1" /> Abbrechen
                  </Button>
                  <Button onClick={() => setShowManual(s => !s)} variant="outline" className="border-amber-400 text-amber-800 text-sm">
                    <List className="w-4 h-4 mr-1" /> {showManual ? 'Manuelle Eingabe ausblenden' : 'Manuelle Eingabe anzeigen'}
                  </Button>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Manual editor list (collapsible) */}
      {editMode && showManual && !readOnly && (
        <Card className="bg-amber-50/90 border-2 border-amber-400">
          <CardHeader>
            <CardTitle className="text-amber-900 text-base">Felder bearbeiten (Liste)</CardTitle>
          </CardHeader>
          <CardContent>
            {mapping.length === 0 ? (
              <div className="text-amber-700 text-sm">Kein Mapping geladen.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-auto pr-1">
                {mapping.map((m) => (
                  <div key={m.name} className="flex items-center gap-2">
                    {m.type === 'text' ? (
                      <div className="flex-1">
                        <label className="text-xs text-amber-800 mb-1 break-all block">{m.name}</label>
                        <input
                          type="text"
                          value={fieldValues[m.name] ?? ''}
                          onChange={(e) => setFieldValues((prev) => ({ ...prev, [m.name]: e.target.value }))}
                          className="w-full px-2 py-1 border border-amber-300 rounded bg-white text-stone-900"
                        />
                      </div>
                    ) : (
                      <>
                        <input
                          type="checkbox"
                          checked={!!fieldValues[m.name]}
                          onChange={(e) => setFieldValues((prev) => ({ ...prev, [m.name]: e.target.checked }))}
                        />
                        <span className="text-xs text-amber-800 break-all">{m.name} ({m.type})</span>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Notes section */}
      <div className="flex items-center justify-between bg-amber-900/20 border border-amber-700/30 rounded p-2">
        <div className="flex items-center gap-2">
          <Button onClick={() => setCurrentPage((p) => Math.max(0, p - 1))} disabled={currentPage <= 0} variant="outline" className="border-amber-400 text-amber-200 hover:bg-amber-900/20 h-8 px-2">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="text-amber-200 text-sm">Seite {notes.length === 0 ? 0 : currentPage + 1} / {notes.length}</div>
          <Button onClick={() => setCurrentPage((p) => Math.min(notes.length - 1, p + 1))} disabled={currentPage >= notes.length - 1} variant="outline" className="border-amber-400 text-amber-200 hover:bg-amber-900/20 h-8 px-2">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        {!readOnly && (
          <div className="flex items-center gap-2">
            <Button onClick={async () => { try { const newNote = await CharacterService.createNote(sessionId, effectivePlayerId); setNotes((prev) => [...prev, newNote]); setCurrentPage(notes.length); } catch { toast({ title: 'Fehler', description: 'Seite konnte nicht angelegt werden.', variant: 'destructive' }); } }} className="bg-amber-700 hover:bg-amber-800 text-white text-sm">
              <Plus className="w-4 h-4 mr-1" /> Seite hinzufügen
            </Button>
            <Button onClick={async () => { if (notes.length === 0) return; const note = notes[currentPage]; if (!note) return; const ok = window.confirm('Diese Seite wirklich löschen?'); if (!ok) return; try { await CharacterService.deleteNote(sessionId, effectivePlayerId, note.id); const newNotes = notes.filter((n) => n.id !== note.id); setNotes(newNotes); const newIndex = Math.max(0, currentPage - 1); setCurrentPage(newIndex); if (newNotes.length === 0) { const first = await CharacterService.createNote(sessionId, effectivePlayerId); setNotes([first]); setCurrentPage(0); } } catch { toast({ title: 'Fehler', description: 'Seite konnte nicht gelöscht werden.', variant: 'destructive' }); } }} disabled={notes.length === 0} variant="outline" className="border-red-400 text-red-300 hover:bg-red-900/20 h-8 px-3 text-xs">
              <Trash2 className="w-4 h-4 mr-1" /> Seite löschen
            </Button>
          </div>
        )}
      </div>

      {notes[currentPage] ? (
        <ParchmentPage value={notes[currentPage].content} onChange={(val) => { const id = notes[currentPage].id; setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, content: val } : n))); scheduleSave(notes[currentPage].id, val); }} readOnly={readOnly} />
      ) : (
        <div className="text-amber-300 text-sm">Keine Seiten vorhanden.</div>
      )}

      <div className="text-right text-xs text-amber-300 opacity-70">
        {readOnly ? 'Nur Leserechte' : (saving ? 'Speichere...' : 'Automatisch gespeichert')}
      </div>
    </div>
  );
};

export default CharacterSheet;