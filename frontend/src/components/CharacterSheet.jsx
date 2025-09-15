import React, { useEffect, useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { FileText, Edit3, Save } from 'lucide-react';
import { CharacterService } from '../services/characterService';
import { toast } from '../hooks/use-toast';
import { editPdfFormFields } from '../services/pdfEditService';

const CharacterSheet = ({ sessionData }) => {
  const [fileUrl, setFileUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [fieldFontSize, setFieldFontSize] = useState(18);
  const inputRef = useRef(null);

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

  useEffect(() => {
    loadMeta();
  }, [sessionId, playerId]);

  const fetchCurrentPdf = async () => {
    const res = await fetch(fileUrl, { cache: 'no-store' });
    const arr = await res.arrayBuffer();
    return arr;
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      // 1) Hole aktuelle PDF als ArrayBuffer
      const currentPdf = await fetchCurrentPdf();
      // 2) Bearbeitung anwenden (hier: nur Schriftgröße global); FormEdits könnte später aus UI kommen
      const editedBlob = await editPdfFormFields(currentPdf, {}, { fieldFontSize });
      // 3) Blob -> File konvertieren für Upload
      const editedFile = new File([editedBlob], 'edited.pdf', { type: 'application/pdf' });
      // 4) Hochladen
      await CharacterService.replaceSheet(sessionId, playerId, editedFile);
      await loadMeta();
      setEditMode(false);
      toast({ title: 'Gespeichert', description: 'Änderungen übernommen, Lesemodus aktiv.' });
    } catch (e) {
      toast({ title: 'Fehler', description: 'Speichern fehlgeschlagen.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const onToggleEdit = async () => {
    if (!fileUrl) return;
    if (!editMode) {
      setEditMode(true);
      toast({ title: 'Bearbeitung aktiviert', description: 'Schriftgröße kann angepasst werden. Änderungen werden beim Speichern angewandt.' });
    } else {
      await handleSave();
    }
  };

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
            <FileText className="w-5 h-5" /> Charakterbogen
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!fileUrl ? (
            <div className="text-amber-700 text-sm">
              <p>Für dieses Profil wurde noch kein Charakterbogen angelegt.</p>
              <p className="mt-2">Bitte den Basis-Charakterbogen beim Spielleiter hinterlegen lassen.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative w-full max-w-[860px] mx-auto aspect-[1/1.4142] border border-amber-300 rounded overflow-hidden bg-white">
                {/* Read-only Overlay */}
                {!editMode && <div className="absolute inset-0 z-10 pointer-events-auto" />}
                <iframe title="Charakterbogen" src={fileUrl} className="w-full h-full block" />
                {editMode && (
                  <div className="absolute top-2 right-2 z-20 text-[11px] bg-amber-600 text-white px-2 py-0.5 rounded shadow">Bearbeitung aktiv</div>
                )}
              </div>

              {/* Controls */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-amber-700">
                  <span>Schriftgröße:</span>
                  <input
                    type="number"
                    min="8"
                    max="28"
                    value={fieldFontSize}
                    onChange={(e) => setFieldFontSize(parseInt(e.target.value) || 18)}
                    disabled={!editMode}
                    className="w-20 px-2 py-1 border border-amber-300 rounded bg-amber-50 text-amber-900 disabled:opacity-50"
                  />
                  <span className="opacity-70">(wirkt bei Speichern)</span>
                </div>
                <Button onClick={onToggleEdit} disabled={loading} className={`flex items-center gap-2 ${editMode ? 'bg-green-700 hover:bg-green-800' : 'bg-amber-700 hover:bg-amber-800'} text-white`}>
                  {editMode ? (<><Save className="w-4 h-4" /> Speichern</>) : (<><Edit3 className="w-4 h-4" /> Bearbeiten</>)}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CharacterSheet;