import React, { useEffect, useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { FileText, Upload } from 'lucide-react';
import { CharacterService } from '../services/characterService';

const CharacterSheet = ({ sessionData }) => {
  const [fileUrl, setFileUrl] = useState(null);
  const [loading, setLoading] = useState(false);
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
      // no sheet yet
      setFileUrl(null);
    }
  };

  useEffect(() => {
    loadMeta();
  }, [sessionId, playerId]);

  const handleReplace = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !sessionId || !playerId) return;
    setLoading(true);
    try {
      await CharacterService.replaceSheet(sessionId, playerId, file);
      await loadMeta();
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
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
              <p className="mt-2">Bitte einen PDF-Charakterbogen hochladen.</p>
              <div className="mt-4">
                <input ref={inputRef} type="file" accept="application/pdf" onChange={handleReplace} />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="aspect-[1/1.3] w-full bg-amber-50 border border-amber-300 rounded overflow-hidden">
                <iframe title="Charakterbogen" src={fileUrl} className="w-full h-full" />
              </div>
              <div className="text-right">
                <label className="inline-flex items-center gap-2 cursor-pointer bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 rounded text-sm">
                  <Upload className="w-4 h-4" />
                  <span>Ersetzen / Speichern</span>
                  <input ref={inputRef} type="file" accept="application/pdf" onChange={handleReplace} className="hidden" />
                </label>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CharacterSheet;