import React, { useEffect, useRef, useState } from 'react';
import { Edit3, Save, X, Plus } from 'lucide-react';
import { sseManager } from '../services/diceService';
import { toast } from '../hooks/use-toast';
import { GENERAL_TAG, cultureKeyOf } from '../constants/cultures';

const API = process.env.REACT_APP_BACKEND_URL;

const CATEGORIES = [
  { key: 'merkmale', label: 'Einzigartige Merkmale' },
  { key: 'vorteile', label: 'Vorteile' },
  { key: 'belohnungen', label: 'Belohnungen' },
  { key: 'wunden', label: 'Wunden' },
  { key: 'makel', label: 'Makel' },
];

const EMPTY = { merkmale: [], vorteile: [], belohnungen: [], wunden: [], makel: [] };

const CornerOrnament = ({ className }) => (
  <svg viewBox="0 0 40 40" className={`absolute w-9 h-9 text-amber-400 pointer-events-none ${className}`} fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M2 38 V10 Q2 2 10 2 H38" />
    <path d="M7 38 V13 Q7 7 13 7 H38" strokeWidth="0.9" opacity="0.7" />
    <path d="M10 2 Q14 10 6 14" />
    <circle cx="13" cy="13" r="2.4" fill="currentColor" />
    <path d="M18 7 q3 -5 7 0" strokeWidth="1" />
    <path d="M7 18 q-5 3 0 7" strokeWidth="1" />
  </svg>
);

const Divider = () => (
  <div className="flex items-center gap-2 my-1 px-2" aria-hidden="true">
    <span className="flex-1 h-px bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />
    <span className="w-1.5 h-1.5 rotate-45 bg-amber-400" />
    <span className="flex-1 h-px bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />
  </div>
);

const TraitSection = ({ cat, entries, editing, options, onAdd, onRemove }) => {
  const [input, setInput] = useState('');
  const { key, label } = cat;
  const available = options.filter(o => !entries.includes(o));
  const submit = () => { if (input) { onAdd(key, input); setInput(''); } };
  return (
    <section data-testid={`traits-section-${key}`} className="px-3 py-2">
      <h4 className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-[0.15em] mb-1.5" style={{ fontFamily: 'Cinzel, serif' }}>
        {label}
      </h4>
      <ul className="space-y-1">
        {entries.length === 0 && !editing && <li className="text-red-200/40 italic text-xs pl-5">Keine Einträge</li>}
        {entries.map((e, i) => (
          <li key={`${key}-${i}-${e}`} data-testid={`traits-entry-${key}-${i}`}
            className="group flex items-center gap-2 text-amber-50 text-sm pl-5 relative before:content-[''] before:absolute before:left-1.5 before:w-1.5 before:h-1.5 before:rotate-45 before:bg-red-500">
            <span className="flex-1 break-words">{e}</span>
            {editing && (
              <button onClick={() => onRemove(key, i)} className="text-red-300 hover:text-red-100 transition-colors" data-testid={`traits-remove-${key}-${i}`} aria-label="Eintrag entfernen">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {editing && (available.length > 0 ? (
        <div className="flex gap-1 mt-1.5 pl-5">
          <select value={input} onChange={(e) => setInput(e.target.value)} data-testid={`traits-input-${key}`}
            className="flex-1 min-w-0 bg-red-950/70 border border-amber-600/50 rounded px-2 py-1 text-sm text-amber-50 focus:outline-none focus:ring-1 focus:ring-amber-400">
            <option value="">— aus der Bibliothek wählen —</option>
            {available.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
          <button onClick={submit} disabled={!input} data-testid={`traits-add-${key}`} aria-label="Eintrag hinzufügen"
            className="px-2 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-red-950 transition-colors">
            <Plus className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <p className="pl-5 mt-1 text-[11px] italic text-red-200/50" data-testid={`traits-no-options-${key}`}>
          {options.length ? 'Alle verfügbaren Einträge gewählt.' : 'Keine passenden Einträge in der Bibliothek › Heldenbogen.'}
        </p>
      ))}
    </section>
  );
};

export const CharacterTraits = ({ sessionId, profileId, canEdit, culture }) => {
  const [library, setLibrary] = useState([]);
  const [traits, setTraits] = useState(EMPTY);
  const [draft, setDraft] = useState(EMPTY);
  const [editing, setEditing] = useState(false);
  const [heroName, setHeroName] = useState('');
  const savedName = useRef('');

  useEffect(() => {
    setEditing(false);
    if (!sessionId || !profileId) return;
    fetch(`${API}/api/sessions/${sessionId}/traits/${profileId}`)
      .then(r => r.json())
      .then(d => { setTraits({ ...EMPTY, ...d.traits }); setHeroName(d.heroName || ''); savedName.current = d.heroName || ''; })
      .catch(() => setTraits(EMPTY));
  }, [sessionId, profileId]);

  useEffect(() => {
    if (!sessionId) return;
    return sseManager.subscribe(sessionId, (evt) => {
      if (evt.data?.profileId !== profileId) return;
      if (evt.type === 'traits_updated') setTraits({ ...EMPTY, ...evt.data.traits });
      if (evt.type === 'hero_name_updated') { setHeroName(evt.data.heroName); savedName.current = evt.data.heroName; }
    });
  }, [sessionId, profileId]);

  const saveName = () => {
    if (!canEdit || heroName.trim() === savedName.current) return;
    savedName.current = heroName.trim();
    fetch(`${API}/api/sessions/${sessionId}/traits/${profileId}/name`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ heroName }),
    }).then(r => { if (!r.ok) throw new Error(); })
      .catch(() => toast({ title: 'Fehler', description: 'Name konnte nicht gespeichert werden', variant: 'destructive' }));
  };

  const startEdit = () => {
    setDraft(traits);
    setEditing(true);
    fetch(`${API}/api/sessions/${sessionId}/library/wiki?kind=hero`).then(r => r.json())
      .then(d => setLibrary(d.entries || [])).catch(() => setLibrary([]));
  };

  const cultureKey = cultureKeyOf(culture);
  const optionsFor = (cat) => library
    .filter(e => e.category === cat && (cat !== 'vorteile' || !e.culture || e.culture === GENERAL_TAG || e.culture === cultureKey))
    .map(e => e.name)
    .sort((a, b) => a.localeCompare(b, 'de'));
  const add = (k, v) => setDraft(d => ({ ...d, [k]: [...d[k], v] }));
  const remove = (k, i) => setDraft(d => ({ ...d, [k]: d[k].filter((_, j) => j !== i) }));
  const save = async () => {
    try {
      const r = await fetch(`${API}/api/sessions/${sessionId}/traits/${profileId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ traits: draft }),
      });
      if (!r.ok) throw new Error(r.status);
      setTraits((await r.json()).traits);
      setEditing(false);
    } catch {
      toast({ title: 'Fehler', description: 'Einträge konnten nicht gespeichert werden', variant: 'destructive' });
    }
  };

  const shown = editing ? draft : traits;

  return (
    <aside data-testid="character-traits" className="relative w-full lg:w-80 shrink-0 self-stretch rounded-md p-[3px] bg-gradient-to-br from-amber-300 via-amber-600 to-amber-300 shadow-[0_0_24px_rgba(180,83,9,0.35)]">
      <div className="relative h-full flex flex-col rounded-[4px] bg-gradient-to-b from-red-950 via-[#3a0a0a] to-red-950 border border-amber-700/60 ring-1 ring-inset ring-amber-500/30 py-6">
        <CornerOrnament className="top-1 left-1" />
        <CornerOrnament className="top-1 right-1 rotate-90" />
        <CornerOrnament className="bottom-1 right-1 rotate-180" />
        <CornerOrnament className="bottom-1 left-1 -rotate-90" />
        <div className="px-4 mb-1">
          <input value={heroName} onChange={(e) => setHeroName(e.target.value)} onBlur={saveName}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            readOnly={!canEdit} maxLength={80} placeholder="Name des Helden" data-testid="traits-hero-name-input"
            className="w-full bg-transparent border-0 border-b border-amber-500/70 text-center text-amber-200 text-lg font-bold tracking-wider placeholder-amber-200/30 focus:outline-none focus:border-amber-300 py-1"
            style={{ fontFamily: 'Cinzel, serif' }} />
        </div>
        <Divider />
        <div className="flex-1">
          {CATEGORIES.map((c, i) => (
            <React.Fragment key={c.key}>
              {i > 0 && <Divider />}
              <TraitSection cat={c} entries={shown[c.key]} editing={editing} options={editing ? optionsFor(c.key) : []} onAdd={add} onRemove={remove} />
            </React.Fragment>
          ))}
        </div>
        {canEdit && profileId && (
          <div className="flex justify-center gap-2 mt-3 px-4">
            {editing ? (
              <>
                <button onClick={save} data-testid="traits-save-btn"
                  className="flex items-center gap-1 px-4 py-1.5 rounded border border-amber-400 bg-amber-600 hover:bg-amber-500 text-red-950 text-sm font-semibold transition-colors">
                  <Save className="w-4 h-4" /> Speichern
                </button>
                <button onClick={() => setEditing(false)} data-testid="traits-cancel-btn"
                  className="px-3 py-1.5 rounded border border-amber-600/60 text-amber-300 hover:bg-red-900/60 text-sm transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button onClick={startEdit} data-testid="traits-edit-btn"
                className="flex items-center gap-1 px-5 py-1.5 rounded border border-amber-500 text-amber-200 bg-red-900/60 hover:bg-red-800 text-sm font-semibold tracking-wide transition-colors">
                <Edit3 className="w-4 h-4" /> Bearbeiten
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
