import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, Trash2, X, Crown, Pencil, Check, BookOpen } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { sseManager } from '../services/diceService';

const API = process.env.REACT_APP_BACKEND_URL;
const fileUrl = (file) => `${API}${file.url}`;
const SOURCE_ICONS = { patron: Crown, rules: BookOpen };
const formatSize = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

const FileName = ({ file, onRename }) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(file.displayName);
  const commit = () => { setEditing(false); if (name.trim() && name.trim() !== file.displayName) onRename(name.trim()); else setName(file.displayName); };
  if (editing) {
    return (
      <div className="flex gap-1">
        <input value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={150} data-escape-local="true" data-testid={`library-file-rename-input-${file.id}`}
          onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { e.stopPropagation(); setName(file.displayName); setEditing(false); } }}
          onBlur={commit} className="flex-1 min-w-0 bg-red-950 border border-amber-500 rounded px-1 text-[11px] text-amber-50 focus:outline-none" />
        <button onMouseDown={(e) => e.preventDefault()} onClick={commit} className="text-amber-300" aria-label="Namen speichern"><Check className="w-3.5 h-3.5" /></button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <span className="flex-1 truncate text-amber-100 font-semibold" title={file.displayName} data-testid={`library-file-name-${file.id}`}>{file.displayName}</span>
      <button onClick={() => setEditing(true)} aria-label="Umbenennen" data-testid={`library-file-rename-${file.id}`}
        className="text-amber-300/70 hover:text-amber-100 transition-colors"><Pencil className="w-3 h-3" /></button>
    </div>
  );
};

const FileTile = ({ file, onOpen, onDelete, onRename }) => {
  const SourceIcon = SOURCE_ICONS[file.source];
  return (
    <figure data-testid={`library-file-${file.id}`}
      className="group relative rounded border border-amber-700/50 bg-red-950/60 overflow-hidden hover:border-amber-400 transition-colors">
      <button onClick={onOpen} className="block w-full aspect-[4/5] bg-stone-900" data-testid={`library-file-open-${file.id}`}>
        <img src={fileUrl(file)} alt={file.displayName} loading="lazy" className="w-full h-full object-cover" />
      </button>
      {SourceIcon && (
        <span title={file.source === 'patron' ? 'Gönner-Porträt' : `Regelwiki: ${file.context}`} className="absolute top-1.5 left-1.5 p-1 rounded-full bg-amber-500 text-red-950">
          <SourceIcon className="w-3 h-3" />
        </span>
      )}
      <button onClick={onDelete} aria-label="Datei löschen" data-testid={`library-file-delete-${file.id}`}
        className="absolute top-1.5 right-1.5 p-1 rounded bg-red-900/90 text-red-100 opacity-70 group-hover:opacity-100 transition-opacity">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
      <figcaption className="px-2 py-1.5 text-[11px]">
        <FileName file={file} onRename={onRename} />
        <span className="text-amber-300/50">{file.source === 'rules' ? `${file.context} · ` : ''}{formatSize(file.size)}</span>
      </figcaption>
    </figure>
  );
};

export const LibraryFiles = ({ sessionId }) => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(null);
  const inputRef = useRef(null);

  const load = useCallback(() => fetch(`${API}/api/sessions/${sessionId}/library/files`)
    .then(r => r.json()).then(d => setFiles(d.files || [])).catch(() => setFiles([])), [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    load();
    return sseManager.subscribe(sessionId, (evt) => { if (evt.type === 'patron_updated') load(); });
  }, [sessionId, load]);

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
      await load();
    } catch (err) {
      toast({ title: 'Upload fehlgeschlagen', description: err.message || 'Unbekannter Fehler', variant: 'destructive' });
    }
    setUploading(false);
  };

  const rename = async (file, displayName) => {
    const r = await fetch(`${API}/api/sessions/${sessionId}/library/files/${file.id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName }),
    }).catch(() => null);
    if (r?.ok) setFiles(prev => prev.map(f => (f.id === file.id ? { ...f, displayName } : f)));
    else toast({ title: 'Fehler', description: 'Datei konnte nicht umbenannt werden', variant: 'destructive' });
  };

  const remove = async (file) => {
    const warn = file.source === 'rules' ? `\nDie Seite wird auch aus dem Regelwerk „${file.context}“ entfernt.` : '';
    if (!window.confirm(`„${file.displayName}“ wirklich löschen?${warn}`)) return;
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
          <img src={fileUrl(preview)} alt={preview.displayName} className="max-h-[55vh] mx-auto rounded border border-amber-600/60" />
          <p className="text-center text-amber-200/70 text-sm mt-2">{preview.displayName}</p>
        </div>
      ) : files.length === 0 ? (
        <p className="text-amber-200/40 italic text-sm text-center py-16" data-testid="library-files-empty">Noch keine Dateien.</p>
      ) : (
        <div className="grid grid-cols-3 md:grid-cols-5 gap-3 max-h-[55vh] overflow-y-auto pr-1">
          {files.map(f => <FileTile key={f.id} file={f} onOpen={() => setPreview(f)} onDelete={() => remove(f)} onRename={(n) => rename(f, n)} />)}
        </div>
      )}
    </div>
  );
};
