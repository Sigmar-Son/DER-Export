import React, { useEffect, useRef, useState } from 'react';
import { Upload, Trash2, X, Crown } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { sseManager } from '../services/diceService';

const API = process.env.REACT_APP_BACKEND_URL;
const fileUrl = (sessionId, id) => `${API}/api/sessions/${sessionId}/library/files/${id}/content`;
const formatSize = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

const FileTile = ({ file, sessionId, onOpen, onDelete }) => (
  <figure data-testid={`library-file-${file.id}`}
    className="group relative rounded border border-amber-700/50 bg-red-950/60 overflow-hidden hover:border-amber-400 transition-colors">
    <button onClick={onOpen} className="block w-full aspect-[4/5] bg-stone-900" data-testid={`library-file-open-${file.id}`}>
      <img src={fileUrl(sessionId, file.id)} alt={file.originalFilename} loading="lazy" className="w-full h-full object-cover" />
    </button>
    {file.source === 'patron' && (
      <span title="Gönner-Porträt" className="absolute top-1.5 left-1.5 p-1 rounded-full bg-amber-500 text-red-950"><Crown className="w-3 h-3" /></span>
    )}
    <button onClick={onDelete} aria-label="Datei löschen" data-testid={`library-file-delete-${file.id}`}
      className="absolute top-1.5 right-1.5 p-1 rounded bg-red-900/90 text-red-100 opacity-0 group-hover:opacity-100 transition-opacity">
      <Trash2 className="w-3.5 h-3.5" />
    </button>
    <figcaption className="px-2 py-1.5 text-[11px] text-amber-100/80 truncate" title={file.originalFilename}>
      {file.originalFilename} <span className="text-amber-300/50">· {formatSize(file.size)}</span>
    </figcaption>
  </figure>
);

export const LibraryFiles = ({ sessionId }) => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!sessionId) return;
    const load = () => fetch(`${API}/api/sessions/${sessionId}/library/files`).then(r => r.json()).then(d => setFiles(d.files || [])).catch(() => setFiles([]));
    load();
    return sseManager.subscribe(sessionId, (evt) => { if (evt.type === 'patron_updated') load(); });
  }, [sessionId]);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const r = await fetch(`${API}/api/sessions/${sessionId}/library/files`, { method: 'POST', body });
      if (!r.ok) throw new Error((await r.json()).detail);
      const rec = await r.json();
      setFiles(prev => [rec, ...prev]);
    } catch (err) {
      toast({ title: 'Upload fehlgeschlagen', description: err.message || 'Unbekannter Fehler', variant: 'destructive' });
    }
    setUploading(false);
  };

  const remove = async (file) => {
    if (!window.confirm(`„${file.originalFilename}“ wirklich löschen?`)) return;
    const r = await fetch(`${API}/api/sessions/${sessionId}/library/files/${file.id}`, { method: 'DELETE' });
    if (r.ok) setFiles(prev => prev.filter(f => f.id !== file.id));
    else toast({ title: 'Fehler', description: 'Datei konnte nicht gelöscht werden', variant: 'destructive' });
  };

  return (
    <div data-testid="library-files">
      <div className="flex items-center justify-between mb-4">
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={upload} className="hidden" data-testid="library-files-input" />
        <button onClick={() => inputRef.current?.click()} disabled={uploading} data-testid="library-files-upload-btn"
          className="flex items-center gap-1 px-4 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-red-950 text-sm font-semibold transition-colors">
          <Upload className="w-4 h-4" /> {uploading ? 'Lädt hoch...' : 'Hochladen'}
        </button>
        <span className="text-amber-300/50 text-xs">Bilder bis 15 MB</span>
      </div>
      {preview ? (
        <div className="relative" data-testid="library-file-preview">
          <button onClick={() => setPreview(null)} className="absolute top-2 right-2 p-1.5 rounded bg-red-950/90 text-amber-200 hover:text-white" data-testid="library-file-preview-close">
            <X className="w-4 h-4" />
          </button>
          <img src={fileUrl(sessionId, preview.id)} alt={preview.originalFilename} className="max-h-[55vh] mx-auto rounded border border-amber-600/60" />
          <p className="text-center text-amber-200/70 text-sm mt-2">{preview.originalFilename}</p>
        </div>
      ) : files.length === 0 ? (
        <p className="text-amber-200/40 italic text-sm text-center py-16" data-testid="library-files-empty">Noch keine Dateien.</p>
      ) : (
        <div className="grid grid-cols-3 md:grid-cols-5 gap-3 max-h-[55vh] overflow-y-auto pr-1">
          {files.map(f => <FileTile key={f.id} file={f} sessionId={sessionId} onOpen={() => setPreview(f)} onDelete={() => remove(f)} />)}
        </div>
      )}
    </div>
  );
};
