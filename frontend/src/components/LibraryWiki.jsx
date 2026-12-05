import React, { useEffect, useState } from 'react';
import { Plus, ArrowLeft, Pencil, Trash2, Save, X, Search } from 'lucide-react';
import { toast } from '../hooks/use-toast';

const API = process.env.REACT_APP_BACKEND_URL;
const cinzel = { fontFamily: 'Cinzel, serif' };
const sortByName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name, 'de'));

const btnGold = 'flex items-center gap-1 px-4 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-red-950 text-sm font-semibold transition-colors';
const btnOutline = 'flex items-center gap-1 px-3 py-1.5 rounded border border-amber-600/60 text-amber-300 hover:bg-red-900/60 text-sm transition-colors';

const WikiForm = ({ initial, onSave, onCancel }) => {
  const [name, setName] = useState(initial?.name || '');
  const [content, setContent] = useState(initial?.content || '');
  return (
    <div className="space-y-3" data-testid="library-wiki-form">
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={150} autoFocus placeholder="Name des Eintrags"
        data-testid="library-wiki-form-name"
        className="w-full bg-transparent border-0 border-b border-amber-500/60 text-amber-100 text-xl font-bold placeholder-amber-200/30 focus:outline-none focus:border-amber-300 py-1" style={cinzel} />
      <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Text des Eintrags..."
        data-testid="library-wiki-form-content"
        className="w-full h-[40vh] resize-y bg-amber-50 border border-amber-400 rounded p-4 text-[16px] leading-relaxed text-stone-900 placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-400" />
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className={btnOutline} data-testid="library-wiki-form-cancel"><X className="w-4 h-4" /> Abbrechen</button>
        <button onClick={() => onSave({ name, content })} disabled={!name.trim()} className={btnGold} data-testid="library-wiki-form-save">
          <Save className="w-4 h-4" /> Speichern
        </button>
      </div>
    </div>
  );
};

const WikiEntry = ({ entry, onBack, onEdit, onDelete }) => (
  <article data-testid="library-wiki-entry">
    <div className="flex items-center justify-between gap-3 mb-4">
      <button onClick={onBack} className={btnOutline} data-testid="library-wiki-back"><ArrowLeft className="w-4 h-4" /> Übersicht</button>
      <div className="flex gap-2">
        <button onClick={onEdit} className={btnOutline} data-testid="library-wiki-edit"><Pencil className="w-4 h-4" /> Bearbeiten</button>
        <button onClick={onDelete} className="flex items-center gap-1 px-3 py-1.5 rounded border border-red-500/70 text-red-200 hover:bg-red-900/60 text-sm transition-colors" data-testid="library-wiki-delete">
          <Trash2 className="w-4 h-4" /> Löschen
        </button>
      </div>
    </div>
    <h3 className="text-2xl text-amber-200 font-bold tracking-wide mb-3" style={cinzel} data-testid="library-wiki-entry-name">{entry.name}</h3>
    <div className="rounded border border-amber-400 bg-amber-50 p-5 text-[16px] leading-relaxed text-stone-900 whitespace-pre-wrap max-h-[50vh] overflow-y-auto" data-testid="library-wiki-entry-content">
      {entry.content || <span className="italic text-stone-400">Kein Text</span>}
    </div>
  </article>
);

const WikiList = ({ entries, onOpen, onAdd }) => {
  const [query, setQuery] = useState('');
  const visible = entries.filter(e => e.name.toLowerCase().includes(query.toLowerCase()));
  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <button onClick={onAdd} className={btnGold} data-testid="library-wiki-add-btn"><Plus className="w-4 h-4" /> Hinzufügen</button>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-amber-400/70" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Suchen..." data-testid="library-wiki-search"
            className="w-56 bg-red-950/70 border border-amber-700/60 rounded pl-8 pr-3 py-1.5 text-sm text-amber-50 placeholder-amber-200/30 focus:outline-none focus:ring-1 focus:ring-amber-400" />
        </div>
      </div>
      {visible.length > 0 && <ul className="divide-y divide-amber-800/40 border-y border-amber-800/40 max-h-[50vh] overflow-y-auto" data-testid="library-wiki-list">
        {visible.map(e => (
          <li key={e.id}>
            <button onClick={() => onOpen(e.id)} data-testid={`library-wiki-item-${e.id}`}
              className="w-full text-left px-3 py-2.5 text-amber-100 hover:bg-red-900/50 hover:text-amber-50 hover:pl-5 transition-[padding,background-color,color] duration-200" style={cinzel}>
              {e.name}
            </button>
          </li>
        ))}
      </ul>}
      {visible.length === 0 && (
        <p className="text-amber-200/40 italic text-sm text-center py-12" data-testid="library-wiki-empty">
          {query ? 'Keine Treffer.' : 'Noch keine Einträge.'}
        </p>
      )}
    </div>
  );
};

export const LibraryWiki = ({ sessionId }) => {
  const [entries, setEntries] = useState([]);
  const [view, setView] = useState({ mode: 'list' });

  useEffect(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/library/wiki`).then(r => r.json()).then(d => setEntries(sortByName(d.entries || []))).catch(() => setEntries([]));
  }, [sessionId]);

  const request = async (path, method, body) => {
    const r = await fetch(`${API}/api/sessions/${sessionId}/library/wiki${path}`, {
      method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
    });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  };

  const save = async (fields) => {
    try {
      const isNew = view.mode === 'new';
      const e = await request(isNew ? '' : `/${view.id}`, isNew ? 'POST' : 'PUT', fields);
      setEntries(prev => sortByName(isNew ? [...prev, e] : prev.map(x => x.id === e.id ? e : x)));
      setView({ mode: 'entry', id: e.id });
    } catch {
      toast({ title: 'Fehler', description: 'Eintrag konnte nicht gespeichert werden', variant: 'destructive' });
    }
  };

  const remove = async (entry) => {
    if (!window.confirm(`„${entry.name}“ wirklich löschen?`)) return;
    try {
      await request(`/${entry.id}`, 'DELETE');
      setEntries(prev => prev.filter(x => x.id !== entry.id));
      setView({ mode: 'list' });
    } catch {
      toast({ title: 'Fehler', description: 'Eintrag konnte nicht gelöscht werden', variant: 'destructive' });
    }
  };

  const current = entries.find(e => e.id === view.id);
  if (view.mode === 'new') return <WikiForm onSave={save} onCancel={() => setView({ mode: 'list' })} />;
  if (view.mode === 'edit' && current) return <WikiForm initial={current} onSave={save} onCancel={() => setView({ mode: 'entry', id: current.id })} />;
  if (view.mode === 'entry' && current) {
    return <WikiEntry entry={current} onBack={() => setView({ mode: 'list' })} onEdit={() => setView({ mode: 'edit', id: current.id })} onDelete={() => remove(current)} />;
  }
  return <WikiList entries={entries} onOpen={(id) => setView({ mode: 'entry', id })} onAdd={() => setView({ mode: 'new' })} />;
};
