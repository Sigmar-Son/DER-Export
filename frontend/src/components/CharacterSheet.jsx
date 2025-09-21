import React, { useEffect, useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { FileText, Plus, Trash2, ChevronLeft, ChevronRight, Edit3, Save, X } from 'lucide-react';
import { CharacterService } from '../services/characterService';
import { SessionService } from '../services/sessionService';
import { toast } from '../hooks/use-toast';
import OverlayOnlyViewer from './OverlayOnlyViewer';

// Fallback mapping URL (fillable PDF) – used only if no mapping present
const DEFAULT_MAPPING_URL = 'https://customer-assets.emergentagent.com/job_dereinering/artifacts/7hffjr8m_Charakterbogen%20%28ausf%C3%BCllbar%29.pdf';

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
  const [notes, setNotes] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [mapping, setMapping] = useState([]);
  const [overlayValues, setOverlayValues] = useState({});
  const [resolvedPlayerId, setResolvedPlayerId] = useState(null);
  const [mappingLoaded, setMappingLoaded] = useState(false);

  const sessionId = sessionData?.sessionId;
  const basePlayerId = sessionData?.playerId;
  const effectivePlayerId = readOnly ? viewAsPlayerId : (basePlayerId || resolvedPlayerId);
  const userId = effectivePlayerId; // UserID für das Overlay

  const resolvePlayerIdByName = async () => {
    if (!sessionId || !sessionData?.playerName || basePlayerId) return;
    try {
      const profiles = await SessionService.getSessionProfiles(sessionId);
      const match = profiles.find(p => p.role === 'player' && p.ingameName === sessionData.playerName);
      if (match) setResolvedPlayerId(match.id);
    } catch {}
  };

  const tryEnsureMapping = async () => {
    try {
      const m = await CharacterService.getMapping();
      if (m.mapping && m.mapping.length > 0) {
        setMapping(m.mapping);
        setMappingLoaded(true);
        return;
      }
      // Attempt fallback import once
      try {
        await CharacterService.importMapping(DEFAULT_MAPPING_URL);
        const m2 = await CharacterService.getMapping();
        setMapping(m2.mapping || []);
      } catch {}
    } catch {
      setMapping([]);
    } finally {
      setMappingLoaded(true);
    }
  };

  const loadOverlay = async () => {
    if (!sessionId || !effectivePlayerId) return;
    try {
      const doc = await CharacterService.getOverlay(sessionId, effectivePlayerId);
      setOverlayValues(doc.values || {});
    } catch (e) {
      setOverlayValues({});
    }
  };

  useEffect(() => { resolvePlayerIdByName(); }, [sessionId, sessionData?.playerName, basePlayerId]);

  useEffect(() => {
    setNotes([]);
    setCurrentPage(0);
    setEditMode(false);
    setOverlayValues({});
    setMappingLoaded(false);
    tryEnsureMapping();
    if (effectivePlayerId) {
      loadOverlay();
      (async () => {
        try {
          const data = await CharacterService.getNotes(sessionId, effectivePlayerId);
          if (!readOnly) {
            if (data.length === 0) {
              const first = await CharacterService.createNote(sessionId, effectivePlayerId);
              setNotes([first]);
            } else { setNotes(data); }
          } else { setNotes(data); }
        } catch { setNotes([]); }
      })();
    }
  }, [sessionId, effectivePlayerId, readOnly]);

  // Autosave overlay values (debounced)
  const overlayTimers = useRef({});
  const scheduleOverlaySave = (name, value) => {
    if (readOnly) return;
    const next = { ...overlayValues, [name]: value };
    setOverlayValues(next);
    if (overlayTimers.current[name]) clearTimeout(overlayTimers.current[name]);
    overlayTimers.current[name] = setTimeout(async () => {
      try {
        await CharacterService.updateOverlay(sessionId, effectivePlayerId, next);
      } catch {
        toast({ title: 'Fehler', description: 'Overlay-Speichern fehlgeschlagen.', variant: 'destructive' });
      }
    }, 400);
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

  const viewerRegion = (
    <div className="relative w-full max-w-[860px] mx-auto">
      {mappingLoaded ? (
        mapping && mapping.length > 0 ? (
          <OverlayOnlyViewer
            mapping={mapping}
            values={overlayValues}
            onChange={scheduleOverlaySave}
            readOnly={readOnly || !editMode}
            baseWidth={860}
            userId={userId}
          />
        ) : (
          <div className="text-center text-amber-700 text-sm py-4">Kein Mapping verfügbar. Bitte Spielleiter: Formular-Mapping importieren.</div>
        )
      ) : (
        <div className="text-center text-amber-700 text-sm py-4">Lade Charakterbogen...</div>
      )}
    </div>
  );

  const toggleEdit = async () => {
    if (readOnly) return;
    if (!editMode && (!mapping || mapping.length === 0)) {
      toast({ title: 'Hinweis', description: 'Kein Feld-Mapping vorhanden. Bitte Formular-Mapping importieren.', variant: 'destructive' });
      return;
    }
    setEditMode(!editMode);
  };

  return (
    <div className="space-y-6">
      {/* Overlay-only viewer */}
      <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
            <FileText className="w-5 h-5" /> Charakterbogen {readOnly && viewAsPlayerName ? `– ${viewAsPlayerName}` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {viewerRegion}
          {!readOnly && (
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <Button 
                onClick={toggleEdit} 
                disabled={!mappingLoaded || (mapping && mapping.length === 0)} 
                className={editMode ? "bg-green-700 hover:bg-green-800 text-white text-sm" : "bg-amber-700 hover:bg-amber-800 text-white text-sm"}
              >
                {editMode ? (
                  <>
                    <Save className="w-4 h-4 mr-1" /> Fertig
                  </>
                ) : (
                  <>
                    <Edit3 className="w-4 h-4 mr-1" /> Bearbeiten
                  </>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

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
        <ParchmentPage value={notes[currentPage].content} onChange={(val) => { const id = notes[currentPage].id; setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, content: val } : n))); }} readOnly={readOnly} />
      ) : (
        <div className="text-amber-300 text-sm">Keine Seiten vorhanden.</div>
      )}

      <div className="text-right text-xs text-amber-300 opacity-70">
        {readOnly ? 'Nur Leserechte' : 'Automatisch gespeichert'}
      </div>
    </div>
  );
};

export default CharacterSheet;