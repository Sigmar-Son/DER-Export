import React, { useEffect, useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { FileText, Edit3, Save } from 'lucide-react';
import { CharacterService } from '../services/characterService';
import { toast } from '../hooks/use-toast';

const CharacterSheet = ({ sessionData }) => {
  const [fileUrl, setFileUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [awaitingUpload, setAwaitingUpload] = useState(false);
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

  const handleUpload = async (file) => {
    if (!file || !sessionId || !playerId) return;
    setLoading(true);
    try {
      await CharacterService.replaceSheet(sessionId, playerId, file);
      await loadMeta();
      toast({ title: 'Gespeichert', description: 'Charakterbogen wurde aktualisiert.' });
    } catch (e) {
      toast({ title: 'Fehler', description: 'Speichern fehlgeschlagen.', variant: 'destructive' });
    } finally {
      setLoading(false);
      setEditMode(false);
      setAwaitingUpload(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setAwaitingUpload(false);
      return;
    }
    handleUpload(file);
  };

  const onToggleEdit = () => {
    if (!fileUrl) return;
    if (!editMode) {
      setEditMode(true);
      toast({ title: 'Bearbeitung aktiviert', description: 'Fülle die Felder im PDF. Klicke anschließend erneut auf Speichern, wähle die heruntergeladene Datei und lade sie hoch.' });
    } else {
      // Save: trigger file dialog to upload the edited PDF exported from viewer
      setAwaitingUpload(true);
      inputRef.current?.click();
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
              {/* A4 Portrait ratio ~ 1 : 1.4142 for tight frame fit */}
              <div className={`relative w-full max-w-[860px] mx-auto aspect-[1/1.4142] border border-amber-300 rounded overflow-hidden bg-white`}> 
                {/* Overlay to disable editing in read mode */}
                {!editMode && (
                  <div className="absolute inset-0 z-10 pointer-events-auto" />
                )}
                {/* PDF inline viewer */}
                <iframe 
                  title="Charakterbogen" 
                  src={fileUrl} 
                  className="w-full h-full block"
                />
                {/* Edit mode badge */}
                {editMode && (
                  <div className="absolute top-2 right-2 z-20 text-[11px] bg-amber-600 text-white px-2 py-0.5 rounded shadow">Bearbeitung aktiv</div>
                )}
              </div>

              <div className="flex items-center justify-between">
                <div className="text-xs text-amber-700">
                  {editMode ? 'Bitte die bearbeitete PDF lokal speichern und hier hochladen.' : 'Lesemodus aktiviert.'}
                </div>
                <Button onClick={onToggleEdit} disabled={loading} className={`flex items-center gap-2 ${editMode ? 'bg-green-700 hover:bg-green-800' : 'bg-amber-700 hover:bg-amber-800'} text-white`}>
                  {editMode ? (<><Save className="w-4 h-4" /> Speichern</>) : (<><Edit3 className="w-4 h-4" /> Bearbeiten</>)}
                </Button>
              </div>

              {/* Hidden file input used on save */}
              <input ref={inputRef} type="file" accept="application/pdf" onChange={onFileChange} className="hidden" />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CharacterSheet;