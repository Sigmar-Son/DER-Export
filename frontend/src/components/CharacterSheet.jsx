import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { FileText, Plus, Trash2, ChevronLeft, ChevronRight, Edit3, Save, X, BookOpen, Package, Lock, Unlock } from 'lucide-react';
import { CharacterService } from '../services/characterService';
import { SessionService } from '../services/sessionService';
import { sseManager } from '../services/diceService';
import { toast } from '../hooks/use-toast';
import OverlayOnlyViewer from './OverlayOnlyViewer';

// Fallback mapping URL (fillable PDF) – used only if no mapping present
const DEFAULT_MAPPING_URL = 'https://customer-assets.emergentagent.com/job_dereinering/artifacts/7hffjr8m_Charakterbogen%20%28ausf%C3%BCllbar%29.pdf';

const ParchmentPage = ({ value, onChange, onBlur, readOnly }) => (
  <div className="rounded-lg border border-amber-400 bg-amber-50 p-3">
    <textarea
      value={value}
      onChange={(e) => !readOnly && onChange(e.target.value)}
      onBlur={onBlur}
      readOnly={readOnly}
      className={`w-full h-64 resize-none bg-amber-50 border border-amber-300 rounded p-3 text-[18px] leading-7 font-bold text-stone-900 placeholder-stone-500 focus:outline-none ${readOnly ? 'opacity-80 cursor-not-allowed' : 'focus:ring-2 focus:ring-amber-400'}`}
      placeholder="Eigene Notizen..."
    />
  </div>
);

const CharacterSheet = ({ sessionData, readOnly = false, viewAsPlayerId, viewAsPlayerName, onTabSave }) => {
  const [notes, setNotes] = useState([]);
  const noteTimers = useRef({});
  const pendingNoteContent = useRef({});

  const [currentPage, setCurrentPage] = useState(0);
  const [editMode, setEditMode] = useState(false);
  const [mapping, setMapping] = useState([]);
  const [overlayValues, setOverlayValues] = useState({});
  const [mappingLoaded, setMappingLoaded] = useState(false);

  // Auto-save function für Tab-Wechsel
  const autoSave = async () => {
    if (!readOnly && Object.keys(overlayValues).length > 0) {
      try {
        await CharacterService.saveOverlayData(sessionId, userId, overlayValues);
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
  }, [onTabSave, overlayValues, readOnly]);

  const sessionId = sessionData?.sessionId;
  const isDM = sessionData?.role === 'dm';
  
  // Für DM: viewAsPlayerId verwenden, für Player: eigene ID aus sessionData
  const effectivePlayerId = isDM ? viewAsPlayerId : sessionData?.playerId;
  const userId = effectivePlayerId;

  // Speichert eine einzelne Notiz persistent
  const saveNote = async (noteId, content) => {
    if (readOnly || !sessionId || !effectivePlayerId || !noteId) return;
    try {
      await CharacterService.updateNote(sessionId, effectivePlayerId, noteId, content ?? '');
    } catch (e) {
      console.warn('Note save failed:', e);
    }
  };

  // Entfernt - nicht mehr benötigt für vereinfachte DM-Logic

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
      } catch {
        // Ignore fallback import errors
      }
    } catch {
      setMapping([]);
    } finally {
      setMappingLoaded(true);
    }
  };

  const loadNotes = async () => {
    if (!sessionId || !effectivePlayerId) return;
    try {
      const data = await CharacterService.getNotes(sessionId, effectivePlayerId);
      if (!isDM && data.length === 0) {
        // Nur für Player automatisch erste Note erstellen
        const first = await CharacterService.createNote(sessionId, effectivePlayerId);
        setNotes([first]);
      } else {
        setNotes(data);
      }
    } catch {
      setNotes([]);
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

  useEffect(() => {
    // Reset state
    setNotes([]);
    setCurrentPage(0);
    setEditMode(false);
    setOverlayValues({});
    setMappingLoaded(false);
    
    // Load mapping
    tryEnsureMapping();
    
    // Load overlay data for the selected player (works for both DM and Player)
    if (sessionId && effectivePlayerId) {
      loadOverlay();
      loadNotes();
    }
  }, [sessionId, effectivePlayerId, viewAsPlayerId]);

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

  // DM sollte Player-Name anzeigen, Player zeigt "Charakterbogen"
  const displayTitle = isDM && viewAsPlayerName ? `Charakterbogen (${viewAsPlayerName})` : 'Charakterbogen';
  const showEditButton = !isDM && !readOnly;

  const viewerRegion = (
    <div className="w-full max-w-full overflow-hidden">
      {!mappingLoaded ? (
        <div className="text-center text-amber-700 text-sm py-4">
          Lade Charakterbogen...
        </div>
      ) : (
      mapping && mapping.length > 0 && effectivePlayerId ? (
        <div className="w-full overflow-x-auto overflow-y-auto max-h-[780px] border border-amber-200 rounded bg-white/50"> {/* 600 * 1.3 = 780 */}
          <div className="min-w-[780px]"> {/* Mindestbreite für Lesbarkeit - 30% größer: 600 * 1.3 = 780 */}
            <OverlayOnlyViewer
              mapping={mapping}
              values={overlayValues}
              onChange={scheduleOverlaySave}
              readOnly={isDM || readOnly || !editMode}
              baseWidth={Math.min(1040, window.innerWidth * 0.78)} // 30% größer: 800 * 1.3 = 1040, 0.6 * 1.3 = 0.78
              userId={effectivePlayerId}
            />
          </div>
        </div>
      ) : (
        <div className="text-center text-amber-700 text-sm py-4">
          {!effectivePlayerId ? 'Kein Spieler ausgewählt' : 'Kein Mapping verfügbar. Bitte Formular-Mapping importieren.'}
        </div>
      )
      )}
    </div>
  );

  const toggleEdit = async () => {
    // DM kann nicht editieren
    if (isDM || readOnly) return;
    if (!editMode && (!mapping || mapping.length === 0)) {
      toast({ title: 'Hinweis', description: 'Kein Feld-Mapping vorhanden. Bitte Formular-Mapping importieren.', variant: 'destructive' });
      return;
    }
    setEditMode(!editMode);
  };

  // Debounced autosave for notes on change and on unmount/tab switch via onTabSave
  useEffect(() => {
    if (!onTabSave) return;
    const saveNotes = async () => {
      if (readOnly || !sessionId || !effectivePlayerId) return;
      for (const note of notes) {
        if (!note?.id) continue;
        try {
          await CharacterService.updateNote(sessionId, effectivePlayerId, note.id, note.content ?? '');
        } catch (e) {
          // silent
        }
      }
    };
    onTabSave(saveNotes);
    return () => {
      onTabSave(null);
    };
  }, [onTabSave, notes, sessionId, effectivePlayerId, readOnly]);

  return (
    <div className="space-y-6">
      {/* Overlay-only viewer */}
      <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            {displayTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-2">
          {viewerRegion}
          {showEditButton && (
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

      {/* Notes + Inventory side by side */}
      <div className="flex gap-4">
        {/* Left: Notes */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between bg-amber-900/20 border border-amber-700/30 rounded p-2">
            <div className="flex items-center gap-2">
              <Button onClick={() => { 
                const note = notes[currentPage]; 
                if (note) saveNote(note.id, note.content); 
                setCurrentPage((p) => Math.max(0, p - 1)); 
              }} disabled={currentPage <= 0} variant="outline" className="border-amber-400 text-amber-200 hover:bg-amber-900/20 h-8 px-2">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <div className="text-amber-200 text-sm">Seite {notes.length === 0 ? 0 : currentPage + 1} / {notes.length}</div>
              <Button onClick={() => { 
                const note = notes[currentPage]; 
                if (note) saveNote(note.id, note.content); 
                setCurrentPage((p) => Math.min(notes.length - 1, p + 1)); 
              }} disabled={currentPage >= notes.length - 1} variant="outline" className="border-amber-400 text-amber-200 hover:bg-amber-900/20 h-8 px-2">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
            {!readOnly && (
              <div className="flex items-center gap-2">
                <Button onClick={async () => { 
                  const note = notes[currentPage]; 
                  if (note) saveNote(note.id, note.content);
                  try { 
                    const newNote = await CharacterService.createNote(sessionId, effectivePlayerId); 
                    setNotes((prev) => [...prev, newNote]); 
                    setCurrentPage(notes.length); 
                  } catch { 
                    toast({ title: 'Fehler', description: 'Seite konnte nicht angelegt werden.', variant: 'destructive' }); 
                  } 
                }} className="bg-amber-700 hover:bg-amber-800 text-white text-sm">
                  <Plus className="w-4 h-4 mr-1" /> Seite
                </Button>
                <Button onClick={async () => { if (notes.length === 0) return; const note = notes[currentPage]; if (!note) return; const ok = window.confirm('Diese Seite wirklich löschen?'); if (!ok) return; try { await CharacterService.deleteNote(sessionId, effectivePlayerId, note.id); const newNotes = notes.filter((n) => n.id !== note.id); setNotes(newNotes); const newIndex = Math.max(0, currentPage - 1); setCurrentPage(newIndex); if (newNotes.length === 0) { const first = await CharacterService.createNote(sessionId, effectivePlayerId); setNotes([first]); setCurrentPage(0); } } catch { toast({ title: 'Fehler', description: 'Seite konnte nicht gelöscht werden.', variant: 'destructive' }); } }} disabled={notes.length === 0} variant="outline" className="border-red-400 text-red-300 hover:bg-red-900/20 h-8 px-2 text-xs">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>

          {notes[currentPage] ? (
            <ParchmentPage 
              value={notes[currentPage].content} 
              onChange={(val) => { 
                const id = notes[currentPage].id; 
                setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, content: val } : n))); 
              }} 
              onBlur={() => {
                const note = notes[currentPage];
                if (note) saveNote(note.id, note.content);
              }}
              readOnly={readOnly} 
            />
          ) : (
            <div className="text-amber-300 text-sm mt-2">Keine Seiten vorhanden.</div>
          )}
        </div>

        {/* Right: Shared Inventory */}
        <div className="flex-1 min-w-0">
          <SharedInventory
            sessionId={sessionId}
            isDM={readOnly && viewAsPlayerId ? true : false}
            currentPlayerId={effectivePlayerId}
            allProfiles={sessionData?.backendSession?.profiles?.filter(p => p.role === 'player') || []}
          />
        </div>
      </div>

    </div>
  );
};

/* ═══════════════════════════════════
   Shared Inventory — alle Spieler lesen + schreiben
   ═══════════════════════════════════ */
const API = process.env.REACT_APP_BACKEND_URL;

const INV_LINES_PER_PAGE = 8;

const SharedInventory = ({ sessionId, isDM, currentPlayerId, allProfiles }) => {
  const [content, setContent] = useState('');
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [lockedFor, setLockedFor] = useState([]);
  const [invPage, setInvPage] = useState(0);

  useEffect(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/inventory`)
      .then(r => r.json())
      .then(data => {
        setContent(data.content || '');
        setLockedFor(data.lockedFor || []);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    const unsub = sseManager.subscribe(sessionId, (evt) => {
      if (evt.type === 'inventory_updated' && evt.data) {
        setContent(evt.data.content || '');
      }
      if (evt.type === 'inventory_lock_changed' && evt.data) {
        setLockedFor(evt.data.lockedFor || []);
      }
    });
    return unsub;
  }, [sessionId, editing]);

  const isLocked = !isDM && currentPlayerId && lockedFor.includes(currentPlayerId);
  const isViewingLockedPlayer = isDM && currentPlayerId && lockedFor.includes(currentPlayerId);

  const lines = content ? content.split('\n') : [];
  const lastFull = lines.length > 0 && lines.length % INV_LINES_PER_PAGE === 0;
  const totalPages = Math.max(1, Math.ceil(lines.length / INV_LINES_PER_PAGE) + (lastFull ? 1 : 0));
  const safePage = Math.min(invPage, totalPages - 1);
  const pageLines = lines.slice(safePage * INV_LINES_PER_PAGE, (safePage + 1) * INV_LINES_PER_PAGE);

  const handleEdit = () => { setDraft(pageLines.join('\n')); setEditing(true); };
  const handleSave = () => {
    const start = safePage * INV_LINES_PER_PAGE;
    const before = lines.slice(0, start);
    while (before.length < start) before.push('');
    const after = lines.slice(start + INV_LINES_PER_PAGE);
    const newContent = [...before, ...draft.split('\n'), ...after].join('\n').replace(/\n+$/, '');
    setEditing(false);
    setContent(newContent);
    fetch(`${API}/api/sessions/${sessionId}/inventory`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: newContent }),
    }).catch(() => toast({ title: 'Fehler', description: 'Inventar konnte nicht gespeichert werden', variant: 'destructive' }));
  };
  const handleCancel = () => { setEditing(false); };

  const handleLock = () => {
    const choice = window.confirm(
      `Inventar sperren:\n\nOK = Nur diesen Charakter sperren\nAbbrechen = Alle Charaktere sperren`
    );
    const ids = choice
      ? [currentPlayerId]
      : allProfiles.map(p => p.id);
    fetch(`${API}/api/sessions/${sessionId}/inventory/lock`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileIds: ids }),
    }).catch(() => {});
  };

  const handleUnlock = () => {
    const choice = window.confirm(
      `Sperre aufheben:\n\nOK = Nur diesen Charakter entsperren\nAbbrechen = Alle Sperren aufheben`
    );
    if (choice) {
      fetch(`${API}/api/sessions/${sessionId}/inventory/unlock`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileIds: [currentPlayerId] }),
      }).catch(() => {});
    } else {
      fetch(`${API}/api/sessions/${sessionId}/inventory/unlock`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unlockAll: true }),
      }).catch(() => {});
    }
  };

  if (!loaded) return null;

  return (
    <div data-testid="shared-inventory" className={isLocked ? 'opacity-50' : ''}>
      <div className="flex items-center justify-between bg-amber-900/20 border border-amber-700/30 rounded p-2">
        <div className="flex items-center gap-2">
          <Button onClick={() => setInvPage(Math.max(0, safePage - 1))} disabled={editing || safePage <= 0} variant="outline"
            className="border-amber-400 text-amber-200 hover:bg-amber-900/20 h-8 px-2" data-testid="inventory-prev-page">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-1.5 text-amber-200 text-sm" data-testid="inventory-page-indicator">
            <Package className="w-4 h-4" />
            Inventar {safePage + 1} / {totalPages}
            {isLocked && <Lock className="w-3 h-3 text-red-400" />}
          </div>
          <Button onClick={() => setInvPage(Math.min(totalPages - 1, safePage + 1))} disabled={editing || safePage >= totalPages - 1} variant="outline"
            className="border-amber-400 text-amber-200 hover:bg-amber-900/20 h-8 px-2" data-testid="inventory-next-page">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex gap-1.5">
          {isDM && currentPlayerId && (
            isViewingLockedPlayer ? (
              <Button onClick={handleUnlock} variant="outline" className="border-green-500 text-green-300 hover:bg-green-900/20 text-xs h-8 px-2"
                data-testid="inventory-unlock-btn">
                <Unlock className="w-3.5 h-3.5 mr-1" /> Entsperren
              </Button>
            ) : (
              <Button onClick={handleLock} variant="outline" className="border-red-500 text-red-300 hover:bg-red-900/20 text-xs h-8 px-2"
                data-testid="inventory-lock-btn">
                <Lock className="w-3.5 h-3.5 mr-1" /> Sperren
              </Button>
            )
          )}
          {editing ? (
            <>
              <Button onClick={handleSave} className="bg-green-700 hover:bg-green-800 text-white text-xs h-8 px-2.5" data-testid="inventory-save-btn">
                <Save className="w-3.5 h-3.5 mr-1" /> Speichern
              </Button>
              <Button onClick={handleCancel} variant="outline" className="border-amber-500 text-amber-300 hover:bg-amber-900/20 text-xs h-8 px-2.5" data-testid="inventory-cancel-btn">
                <X className="w-3.5 h-3.5" />
              </Button>
            </>
          ) : (
            <Button onClick={handleEdit} disabled={isLocked} variant="outline"
              className="border-amber-500 text-amber-300 hover:bg-amber-900/20 text-xs h-8 px-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
              data-testid="inventory-edit-btn">
              <Edit3 className="w-3.5 h-3.5 mr-1" /> Bearbeiten
            </Button>
          )}
        </div>
      </div>
      <div className="rounded-lg border border-amber-400 bg-amber-50 p-3">
        {editing ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full h-64 bg-amber-50 border border-amber-300 rounded p-3 text-[18px] leading-7 font-bold text-stone-900 placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
            placeholder={`Gemeinsames Inventar der Gruppe... (max. ${INV_LINES_PER_PAGE} Zeilen pro Seite, Überlauf wandert auf die nächste Seite)`}
            autoFocus
            data-testid="inventory-textarea"
          />
        ) : (
          <div className="w-full h-64 overflow-hidden border border-amber-300 rounded p-3 text-[18px] leading-7 font-bold text-stone-900"
            data-testid="inventory-content">
            {pageLines.length > 0
              ? pageLines.map((l, i) => <div key={`${safePage}-${i}`} className="truncate min-h-[1.75rem]">{l}</div>)
              : <span className="text-stone-400 italic font-normal">Noch keine Einträge</span>}
          </div>
        )}
      </div>
    </div>
  );
};

// Debounced autosave for notes on change and on unmount/tab switch via onTabSave
  useEffect(() => {
    if (!onTabSave) return;
    const saveNotes = async () => {
      if (readOnly || !sessionId || !effectivePlayerId) return;
      for (const note of notes) {
        if (!note?.id) continue;
        try {
          await CharacterService.updateNote(sessionId, effectivePlayerId, note.id, note.content ?? '');
        } catch (e) {
          // silent
        }
      }
    };
    onTabSave(saveNotes);
    return () => {
      onTabSave(null);
    };
  }, [onTabSave, notes, sessionId, effectivePlayerId, readOnly]);

  return (
    <div className="space-y-6">
      {/* Overlay-only viewer */}
      <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            {displayTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-2">
          {viewerRegion}
          {showEditButton && (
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

      {/* Notes + Inventory side by side */}
      <div className="flex gap-4">
        {/* Left: Notes */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between bg-amber-900/20 border border-amber-700/30 rounded p-2">
            <div className="flex items-center gap-2">
              <Button onClick={() => { 
                const note = notes[currentPage]; 
                if (note) saveNote(note.id, note.content); 
                setCurrentPage((p) => Math.max(0, p - 1)); 
              }} disabled={currentPage <= 0} variant="outline" className="border-amber-400 text-amber-200 hover:bg-amber-900/20 h-8 px-2">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <div className="text-amber-200 text-sm">Seite {notes.length === 0 ? 0 : currentPage + 1} / {notes.length}</div>
              <Button onClick={() => { 
                const note = notes[currentPage]; 
                if (note) saveNote(note.id, note.content); 
                setCurrentPage((p) => Math.min(notes.length - 1, p + 1)); 
              }} disabled={currentPage >= notes.length - 1} variant="outline" className="border-amber-400 text-amber-200 hover:bg-amber-900/20 h-8 px-2">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
            {!readOnly && (
              <div className="flex items-center gap-2">
                <Button onClick={async () => { 
                  const note = notes[currentPage]; 
                  if (note) saveNote(note.id, note.content);
                  try { 
                    const newNote = await CharacterService.createNote(sessionId, effectivePlayerId); 
                    setNotes((prev) => [...prev, newNote]); 
                    setCurrentPage(notes.length); 
                  } catch { 
                    toast({ title: 'Fehler', description: 'Seite konnte nicht angelegt werden.', variant: 'destructive' }); 
                  } 
                }} className="bg-amber-700 hover:bg-amber-800 text-white text-sm">
                  <Plus className="w-4 h-4 mr-1" /> Seite
                </Button>
                <Button onClick={async () => { if (notes.length === 0) return; const note = notes[currentPage]; if (!note) return; const ok = window.confirm('Diese Seite wirklich löschen?'); if (!ok) return; try { await CharacterService.deleteNote(sessionId, effectivePlayerId, note.id); const newNotes = notes.filter((n) => n.id !== note.id); setNotes(newNotes); const newIndex = Math.max(0, currentPage - 1); setCurrentPage(newIndex); if (newNotes.length === 0) { const first = await CharacterService.createNote(sessionId, effectivePlayerId); setNotes([first]); setCurrentPage(0); } } catch { toast({ title: 'Fehler', description: 'Seite konnte nicht gelöscht werden.', variant: 'destructive' }); } }} disabled={notes.length === 0} variant="outline" className="border-red-400 text-red-300 hover:bg-red-900/20 h-8 px-2 text-xs">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>

          {notes[currentPage] ? (
            <ParchmentPage 
              value={notes[currentPage].content} 
              onChange={(val) => { 
                const id = notes[currentPage].id; 
                setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, content: val } : n))); 
              }} 
              onBlur={() => {
                const note = notes[currentPage];
                if (note) saveNote(note.id, note.content);
              }}
              readOnly={readOnly} 
            />
          ) : (
            <div className="text-amber-300 text-sm mt-2">Keine Seiten vorhanden.</div>
          )}
        </div>

        {/* Right: Shared Inventory */}
        <div className="flex-1 min-w-0">
          <SharedInventory
            sessionId={sessionId}
            isDM={readOnly && viewAsPlayerId ? true : false}
            currentPlayerId={effectivePlayerId}
            allProfiles={sessionData?.backendSession?.profiles?.filter(p => p.role === 'player') || []}
          />
        </div>
      </div>

    </div>
  );
};

/* ═══════════════════════════════════
   Shared Inventory — alle Spieler lesen + schreiben
   ═══════════════════════════════════ */
const API = process.env.REACT_APP_BACKEND_URL;

const INV_LINES_PER_PAGE = 8;

const SharedInventory = ({ sessionId, isDM, currentPlayerId, allProfiles }) => {
  const [content, setContent] = useState('');
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [lockedFor, setLockedFor] = useState([]);
  const [invPage, setInvPage] = useState(0);

  useEffect(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/inventory`)
      .then(r => r.json())
      .then(data => {
        setContent(data.content || '');
        setLockedFor(data.lockedFor || []);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    const unsub = sseManager.subscribe(sessionId, (evt) => {
      if (evt.type === 'inventory_updated' && evt.data) {
        setContent(evt.data.content || '');
      }
      if (evt.type === 'inventory_lock_changed' && evt.data) {
        setLockedFor(evt.data.lockedFor || []);
      }
    });
    return unsub;
  }, [sessionId, editing]);

  const isLocked = !isDM && currentPlayerId && lockedFor.includes(currentPlayerId);
  const isViewingLockedPlayer = isDM && currentPlayerId && lockedFor.includes(currentPlayerId);

  const lines = content ? content.split('\n') : [];
  const lastFull = lines.length > 0 && lines.length % INV_LINES_PER_PAGE === 0;
  const totalPages = Math.max(1, Math.ceil(lines.length / INV_LINES_PER_PAGE) + (lastFull ? 1 : 0));
  const safePage = Math.min(invPage, totalPages - 1);
  const pageLines = lines.slice(safePage * INV_LINES_PER_PAGE, (safePage + 1) * INV_LINES_PER_PAGE);

  const handleEdit = () => { setDraft(pageLines.join('\n')); setEditing(true); };
  const handleSave = () => {
    const start = safePage * INV_LINES_PER_PAGE;
    const before = lines.slice(0, start);
    while (before.length < start) before.push('');
    const after = lines.slice(start + INV_LINES_PER_PAGE);
    const newContent = [...before, ...draft.split('\n'), ...after].join('\n').replace(/\n+$/, '');
    setEditing(false);
    setContent(newContent);
    fetch(`${API}/api/sessions/${sessionId}/inventory`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: newContent }),
    }).catch(() => toast({ title: 'Fehler', description: 'Inventar konnte nicht gespeichert werden', variant: 'destructive' }));
  };
  const handleCancel = () => { setEditing(false); };

  const handleLock = () => {
    const choice = window.confirm(
      `Inventar sperren:\n\nOK = Nur diesen Charakter sperren\nAbbrechen = Alle Charaktere sperren`
    );
    const ids = choice
      ? [currentPlayerId]
      : allProfiles.map(p => p.id);
    fetch(`${API}/api/sessions/${sessionId}/inventory/lock`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileIds: ids }),
    }).catch(() => {});
  };

  const handleUnlock = () => {
    const choice = window.confirm(
      `Sperre aufheben:\n\nOK = Nur diesen Charakter entsperren\nAbbrechen = Alle Sperren aufheben`
    );
    if (choice) {
      fetch(`${API}/api/sessions/${sessionId}/inventory/unlock`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileIds: [currentPlayerId] }),
      }).catch(() => {});
    } else {
      fetch(`${API}/api/sessions/${sessionId}/inventory/unlock`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unlockAll: true }),
      }).catch(() => {});
    }
  };

  if (!loaded) return null;

  return (
    <div data-testid="shared-inventory" className={isLocked ? 'opacity-50' : ''}>
      <div className="flex items-center justify-between bg-amber-900/20 border border-amber-700/30 rounded-t p-2">
        <div className="flex items-center gap-2 text-amber-200 text-sm font-semibold">
          <Package className="w-4 h-4" />
          Inventar
          {isLocked && <Lock className="w-3 h-3 text-red-400" />}
        </div>
        <div className="flex gap-1.5">
          {isDM && currentPlayerId && (
            isViewingLockedPlayer ? (
              <Button onClick={handleUnlock} variant="outline" className="border-green-500 text-green-300 hover:bg-green-900/20 text-xs h-7 px-2"
                data-testid="inventory-unlock-btn">
                <Unlock className="w-3.5 h-3.5 mr-1" /> Entsperren
              </Button>
            ) : (
              <Button onClick={handleLock} variant="outline" className="border-red-500 text-red-300 hover:bg-red-900/20 text-xs h-7 px-2"
                data-testid="inventory-lock-btn">
                <Lock className="w-3.5 h-3.5 mr-1" /> Sperren
              </Button>
            )
          )}
          {editing ? (
            <>
              <Button onClick={handleSave} className="bg-green-700 hover:bg-green-800 text-white text-xs h-7 px-2.5">
                <Save className="w-3.5 h-3.5 mr-1" /> Speichern
              </Button>
              <Button onClick={handleCancel} variant="outline" className="border-amber-500 text-amber-300 hover:bg-amber-900/20 text-xs h-7 px-2.5">
                <X className="w-3.5 h-3.5" />
              </Button>
            </>
          ) : (
            <Button onClick={handleEdit} disabled={isLocked} variant="outline"
              className="border-amber-500 text-amber-300 hover:bg-amber-900/20 text-xs h-7 px-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
              data-testid="inventory-edit-btn">
              <Edit3 className="w-3.5 h-3.5 mr-1" /> Bearbeiten
            </Button>
          )}
        </div>
      </div>
      <div className="rounded-b-lg border border-t-0 border-amber-400 bg-amber-50 p-3">
        {editing ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full h-48 bg-amber-50 border border-amber-300 rounded p-3 text-[16px] text-stone-900 placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-y"
            placeholder="Gemeinsames Inventar der Gruppe..."
            autoFocus
            data-testid="inventory-textarea"
          />
        ) : (
          <div className="min-h-[80px] text-[16px] text-stone-900 whitespace-pre-wrap p-1"
            data-testid="inventory-content">
            {content || <span className="text-stone-400 italic">Noch keine Einträge</span>}
          </div>
        )}
      </div>
    </div>
  );
};

// Debounced autosave for notes on change and on unmount/tab switch via onTabSave
// This is handled in the useEffect hook above

export default CharacterSheet;