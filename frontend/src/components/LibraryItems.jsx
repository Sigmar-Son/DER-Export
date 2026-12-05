import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Save, X } from 'lucide-react';
import { toast } from '../hooks/use-toast';

const API = process.env.REACT_APP_BACKEND_URL;
const cinzel = { fontFamily: 'Cinzel, serif' };
const EMPTY = { name: '', fundort: '', bezugsperson: '', eigenschaften: [], traeger: '' };
const COLUMNS = ['Gegenstand', 'Fundort', 'Bezugsperson', 'Besondere Eigenschaften', 'Aktueller Träger', ''];
const inputCls = 'w-full bg-red-950/70 border border-amber-600/50 rounded px-2 py-1 text-sm text-amber-50 placeholder-amber-200/30 focus:outline-none focus:ring-1 focus:ring-amber-400';
const sortByName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name, 'de'));

const PropertiesInput = ({ value, onChange }) => {
  const [input, setInput] = useState('');
  const add = () => { if (input.trim()) { onChange([...value, input.trim()]); setInput(''); } };
  return (
    <div>
      <div className="flex flex-wrap gap-1 mb-1">
        {value.map((p, i) => (
          <span key={`${p}-${i}`} className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-600/25 border border-amber-500/60 text-amber-100 text-xs">
            {p}
            <button onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Eigenschaft entfernen" data-testid={`item-form-prop-remove-${i}`}>
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-1">
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Eigenschaft + Enter" data-testid="item-form-prop-input"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} className={inputCls} />
        <button onClick={add} className="px-2 rounded bg-amber-600 hover:bg-amber-500 text-red-950" aria-label="Eigenschaft hinzufügen" data-testid="item-form-prop-add">
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const ItemFormRow = ({ initial, players, onSave, onCancel }) => {
  const [f, setF] = useState({ ...EMPTY, ...initial });
  const set = (k) => (e) => setF(p => ({ ...p, [k]: e.target.value }));
  return (
    <tr className="bg-red-900/30 align-top" data-testid="item-form">
      <td className="p-2"><input value={f.name} onChange={set('name')} placeholder="Name" autoFocus className={inputCls} data-testid="item-form-name" /></td>
      <td className="p-2"><input value={f.fundort} onChange={set('fundort')} placeholder="Fundort" className={inputCls} data-testid="item-form-fundort" /></td>
      <td className="p-2"><input value={f.bezugsperson} onChange={set('bezugsperson')} placeholder="Bezugsperson" className={inputCls} data-testid="item-form-bezugsperson" /></td>
      <td className="p-2 min-w-[220px]"><PropertiesInput value={f.eigenschaften} onChange={(v) => setF(p => ({ ...p, eigenschaften: v }))} /></td>
      <td className="p-2">
        <input value={f.traeger} onChange={set('traeger')} placeholder="Träger" list="item-traeger-options" className={inputCls} data-testid="item-form-traeger" />
        <datalist id="item-traeger-options">{players.map(p => <option key={p} value={p} />)}</datalist>
      </td>
      <td className="p-2 whitespace-nowrap">
        <button onClick={() => onSave(f)} disabled={!f.name.trim()} data-testid="item-form-save" aria-label="Speichern"
          className="p-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-red-950 mr-1"><Save className="w-4 h-4" /></button>
        <button onClick={onCancel} data-testid="item-form-cancel" aria-label="Abbrechen"
          className="p-1.5 rounded border border-amber-600/60 text-amber-300 hover:bg-red-900/60"><X className="w-4 h-4" /></button>
      </td>
    </tr>
  );
};

const ItemRow = ({ item, onEdit, onDelete }) => (
  <tr className="group border-t border-amber-800/40 hover:bg-red-900/30 transition-colors align-top" data-testid={`item-row-${item.id}`}>
    <td className="p-2 text-amber-100 font-bold" style={cinzel}>{item.name}</td>
    <td className="p-2 text-amber-50/85 text-sm">{item.fundort || '—'}</td>
    <td className="p-2 text-amber-50/85 text-sm">{item.bezugsperson || '—'}</td>
    <td className="p-2">
      <div className="flex flex-wrap gap-1">
        {item.eigenschaften.length ? item.eigenschaften.map((p, i) => (
          <span key={`${p}-${i}`} className="px-2 py-0.5 rounded-full bg-amber-600/20 border border-amber-500/50 text-amber-100 text-xs">{p}</span>
        )) : <span className="text-amber-50/40 text-sm">—</span>}
      </div>
    </td>
    <td className="p-2 text-amber-50/85 text-sm">{item.traeger || '—'}</td>
    <td className="p-2 whitespace-nowrap opacity-80 group-hover:opacity-100 transition-opacity">
      <button onClick={onEdit} className="p-1 text-amber-300 hover:text-amber-100" aria-label="Bearbeiten" data-testid={`item-edit-${item.id}`}><Pencil className="w-4 h-4" /></button>
      <button onClick={onDelete} className="p-1 text-red-300 hover:text-red-100" aria-label="Löschen" data-testid={`item-delete-${item.id}`}><Trash2 className="w-4 h-4" /></button>
    </td>
  </tr>
);

export const LibraryItems = ({ sessionId, players = [] }) => {
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/library/items`).then(r => r.json()).then(d => setItems(sortByName(d.items || []))).catch(() => setItems([]));
  }, [sessionId]);

  const request = async (path, method, body) => {
    const r = await fetch(`${API}/api/sessions/${sessionId}/library/items${path}`, {
      method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
    });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || 'Aktion fehlgeschlagen');
    return r.json();
  };

  const save = async (fields) => {
    try {
      const isNew = editing === 'new';
      const item = await request(isNew ? '' : `/${editing}`, isNew ? 'POST' : 'PUT', fields);
      setItems(prev => sortByName(isNew ? [...prev, item] : prev.map(i => (i.id === item.id ? item : i))));
      setEditing(null);
      if (isNew) toast({ title: 'Gegenstand angelegt', description: `Wikipedia-Eintrag „${item.name} (Besonderer Gegenstand)“ erstellt.` });
    } catch (e) {
      toast({ title: 'Fehler', description: e.message, variant: 'destructive' });
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`„${item.name}“ aus der Liste löschen? Der Wikipedia-Eintrag bleibt erhalten.`)) return;
    try {
      await request(`/${item.id}`, 'DELETE');
      setItems(prev => prev.filter(i => i.id !== item.id));
    } catch {
      toast({ title: 'Fehler', description: 'Gegenstand konnte nicht gelöscht werden', variant: 'destructive' });
    }
  };

  return (
    <div data-testid="library-items">
      <button onClick={() => setEditing('new')} disabled={editing === 'new'} data-testid="library-items-add-btn"
        className="mb-4 flex items-center gap-1 px-4 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-red-950 text-sm font-semibold transition-colors">
        <Plus className="w-4 h-4" /> Hinzufügen
      </button>
      <div className="max-h-[55vh] overflow-auto rounded border border-amber-700/50">
        <table className="w-full text-left" data-testid="library-items-table">
          <thead className="sticky top-0 bg-[#2a0707] z-10">
            <tr>{COLUMNS.map(c => <th key={c} className="p-2 text-amber-300 text-[11px] uppercase tracking-[0.15em] font-bold border-b border-amber-600/60" style={cinzel}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {editing === 'new' && <ItemFormRow players={players} onSave={save} onCancel={() => setEditing(null)} />}
            {items.map(item => (editing === item.id
              ? <ItemFormRow key={item.id} initial={item} players={players} onSave={save} onCancel={() => setEditing(null)} />
              : <ItemRow key={item.id} item={item} onEdit={() => setEditing(item.id)} onDelete={() => remove(item)} />))}
          </tbody>
        </table>
        {items.length === 0 && editing !== 'new' && (
          <p className="text-amber-200/40 italic text-sm text-center py-10" data-testid="library-items-empty">Noch keine Gegenstände.</p>
        )}
      </div>
    </div>
  );
};
