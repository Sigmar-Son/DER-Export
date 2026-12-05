import React, { useEffect, useMemo, useState } from 'react';
import { Library as LibraryIcon, Plus, Search, Pencil, Trash2, Save, X } from 'lucide-react';
import { toast } from '../hooks/use-toast';

const API = process.env.REACT_APP_BACKEND_URL;

const CATEGORIES = [
  { key: 'merkmale', label: 'Einzigartige Merkmale' },
  { key: 'vorteile', label: 'Vorteile' },
  { key: 'belohnungen', label: 'Belohnungen' },
  { key: 'wunden', label: 'Wunden' },
  { key: 'makel', label: 'Makel' },
];

const cinzel = { fontFamily: 'Cinzel, serif' };

const EntryForm = ({ initial, onSave, onCancel }) => {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  return (
    <div data-testid="library-entry-form" className="rounded border border-amber-500/70 bg-red-950/80 p-4 space-y-3">
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus placeholder="Name des Eintrags"
        data-testid="library-form-name"
        className="w-full bg-transparent border-0 border-b border-amber-500/60 text-amber-100 text-lg font-bold placeholder-amber-200/30 focus:outline-none focus:border-amber-300 py-1" style={cinzel} />
      <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={4} placeholder="Beschreibung..."
        data-testid="library-form-description"
        className="w-full resize-y bg-red-950/60 border border-amber-700/50 rounded p-2 text-sm text-amber-50 placeholder-amber-200/30 focus:outline-none focus:ring-1 focus:ring-amber-400" />
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} data-testid="library-form-cancel"
          className="px-3 py-1.5 rounded border border-amber-700/60 text-amber-300 hover:bg-red-900/60 text-sm transition-colors"><X className="w-4 h-4" /></button>
        <button onClick={() => name.trim() && onSave({ name, description })} disabled={!name.trim()} data-testid="library-form-save"
          className="flex items-center gap-1 px-4 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-red-950 text-sm font-semibold transition-colors">
          <Save className="w-4 h-4" /> Speichern
        </button>
      </div>
    </div>
  );
};

const EntryCard = ({ entry, onEdit, onDelete }) => (
  <article data-testid={`library-entry-${entry.id}`}
    className="group relative rounded border border-amber-700/50 bg-gradient-to-br from-red-950 to-[#2a0707] p-4 hover:border-amber-400 transition-colors">
    <div className="flex items-start justify-between gap-3">
      <h4 className="text-amber-200 font-bold tracking-wide" style={cinzel}>{entry.name}</h4>
      <div className="flex gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
        <button onClick={onEdit} aria-label="Bearbeiten" data-testid={`library-edit-${entry.id}`} className="p-1 text-amber-300 hover:text-amber-100"><Pencil className="w-4 h-4" /></button>
        <button onClick={onDelete} aria-label="Löschen" data-testid={`library-delete-${entry.id}`} className="p-1 text-red-300 hover:text-red-100"><Trash2 className="w-4 h-4" /></button>
      </div>
    </div>
    {entry.description
      ? <p className="mt-2 text-sm text-amber-50/85 whitespace-pre-wrap leading-relaxed">{entry.description}</p>
      : <p className="mt-2 text-xs italic text-amber-200/30">Keine Beschreibung</p>}
  </article>
);

const CategoryNav = ({ active, counts, onSelect }) => (
  <nav className="w-60 shrink-0 space-y-1" data-testid="library-category-nav">
    {CATEGORIES.map(c => (
      <button key={c.key} onClick={() => onSelect(c.key)} data-testid={`library-category-${c.key}`}
        className={`w-full flex items-center justify-between px-3 py-2.5 rounded text-left text-sm transition-colors border ${
          active === c.key ? 'bg-amber-600/20 border-amber-400 text-amber-100' : 'border-transparent text-amber-300/80 hover:bg-red-900/40 hover:text-amber-200'}`}
        style={cinzel}>
        <span>{c.label}</span>
        <span className="text-xs text-amber-400/80 tabular-nums">{counts[c.key] || 0}</span>
      </button>
    ))}
  </nav>
);

export default function Library({ sessionData }) {
  const sessionId = sessionData?.sessionId;
  const [entries, setEntries] = useState([]);
  const [category, setCategory] = useState('merkmale');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/library`).then(r => r.json()).then(d => setEntries(d.entries || [])).catch(() => setEntries([]));
  }, [sessionId]);

  const counts = useMemo(() => entries.reduce((a, e) => ({ ...a, [e.category]: (a[e.category] || 0) + 1 }), {}), [entries]);
  const visible = entries
    .filter(e => e.category === category && (e.name + ' ' + e.description).toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  const request = async (url, method, body) => {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  };

  const save = async (fields) => {
    try {
      if (editingId === 'new') {
        const e = await request(`${API}/api/sessions/${sessionId}/library`, 'POST', { ...fields, category });
        setEntries(prev => [...prev, e]);
      } else {
        const e = await request(`${API}/api/sessions/${sessionId}/library/${editingId}`, 'PUT', { ...fields, category });
        setEntries(prev => prev.map(x => x.id === e.id ? e : x));
      }
      setEditingId(null);
    } catch {
      toast({ title: 'Fehler', description: 'Eintrag konnte nicht gespeichert werden', variant: 'destructive' });
    }
  };

  const remove = async (entry) => {
    if (!window.confirm(`„${entry.name}“ wirklich löschen?`)) return;
    try {
      await request(`${API}/api/sessions/${sessionId}/library/${entry.id}`, 'DELETE');
      setEntries(prev => prev.filter(x => x.id !== entry.id));
    } catch {
      toast({ title: 'Fehler', description: 'Eintrag konnte nicht gelöscht werden', variant: 'destructive' });
    }
  };

  const catLabel = CATEGORIES.find(c => c.key === category).label;

  return (
    <div data-testid="library-tab" className="relative mt-4 rounded-md p-[3px] bg-gradient-to-br from-amber-300 via-amber-600 to-amber-300">
      <div className="rounded-[4px] bg-gradient-to-b from-[#2a0707] via-red-950 to-[#2a0707] border border-amber-700/60 p-6">
        <header className="flex items-end justify-between gap-4 mb-6 pb-4 border-b border-amber-600/40">
          <div>
            <h2 className="flex items-center gap-3 text-3xl text-amber-200 font-bold tracking-[0.15em]" style={cinzel}>
              <LibraryIcon className="w-7 h-7 text-amber-400" /> Bibliothek
            </h2>
            <p className="text-amber-300/60 text-sm mt-1">Katalog des Spielleiters — nur für dich sichtbar</p>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-amber-400/70" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Suchen..." data-testid="library-search"
              className="w-64 bg-red-950/70 border border-amber-700/60 rounded pl-8 pr-3 py-2 text-sm text-amber-50 placeholder-amber-200/30 focus:outline-none focus:ring-1 focus:ring-amber-400" />
          </div>
        </header>
        <div className="flex gap-6">
          <CategoryNav active={category} counts={counts} onSelect={(k) => { setCategory(k); setEditingId(null); }} />
          <section className="flex-1 min-w-0 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-amber-300 uppercase tracking-[0.2em] text-sm font-bold" style={cinzel} data-testid="library-category-title">{catLabel}</h3>
              <button onClick={() => setEditingId('new')} disabled={editingId === 'new'} data-testid="library-new-entry-btn"
                className="flex items-center gap-1 px-4 py-1.5 rounded border border-amber-500 bg-red-900/60 hover:bg-red-800 disabled:opacity-40 text-amber-200 text-sm font-semibold transition-colors">
                <Plus className="w-4 h-4" /> Neuer Eintrag
              </button>
            </div>
            {editingId === 'new' && <EntryForm onSave={save} onCancel={() => setEditingId(null)} />}
            {visible.map(e => editingId === e.id
              ? <EntryForm key={e.id} initial={e} onSave={save} onCancel={() => setEditingId(null)} />
              : <EntryCard key={e.id} entry={e} onEdit={() => setEditingId(e.id)} onDelete={() => remove(e)} />)}
            {visible.length === 0 && editingId !== 'new' && (
              <p className="text-amber-200/40 italic text-sm py-8 text-center" data-testid="library-empty">
                {query ? 'Keine Treffer.' : 'Noch keine Einträge in dieser Kategorie.'}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
