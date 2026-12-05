import React, { useEffect, useRef, useState } from 'react';
import { Plus, ArrowLeft, Pencil, Trash2, Save, X, Search, Eye, EyeOff } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { CULTURES, GENERAL_TAG, cultureTagLabel } from '../constants/cultures';

const API = process.env.REACT_APP_BACKEND_URL;
const cinzel = { fontFamily: 'Cinzel, serif' };
const sortByName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name, 'de'));
const findByName = (entries, name) => entries.find(e => e.name.toLowerCase() === name.trim().toLowerCase());

const LINK_RE = /_\[([^[\]/]+)\/\[([^\]]+)\]\]?/g;
const OPEN_LINK_RE = /_\[[^[\]/]*\/\[([^\]]*)$/;

const linksTo = (text, name) => [...(text || '').matchAll(LINK_RE)].some(m => m[2].trim().toLowerCase() === name.toLowerCase());
const findBacklinks = (entries, entry) => entries
  .filter(e => e.id !== entry.id)
  .map(e => ({ entry: e, dm: linksTo(e.content, entry.name), pub: linksTo(e.publicContent, entry.name) }))
  .filter(b => b.dm || b.pub);

const Backlinks = ({ entries, entry, onOpen }) => {
  const links = findBacklinks(entries, entry);
  return (
    <section className="mt-5 pt-4 border-t border-amber-700/40" data-testid="library-wiki-backlinks">
      <h4 className="text-amber-300 text-xs font-bold uppercase tracking-[0.2em] mb-2" style={{ fontFamily: 'Cinzel, serif' }}>
        Verlinkt von ({links.length})
      </h4>
      {links.length === 0 ? (
        <p className="text-amber-200/40 italic text-sm">Kein anderer Eintrag verweist hierher.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {links.map(({ entry: e, dm, pub }) => (
            <li key={e.id}>
              <button onClick={() => onOpen(e.id)} data-testid={`library-wiki-backlink-${e.id}`}
                className="flex items-center gap-2 px-3 py-1 rounded-full border border-amber-600/60 bg-red-950/60 text-amber-100 text-sm hover:border-amber-300 hover:bg-red-900 transition-colors">
                {e.name}
                {dm && <span title="in der Spielleiter-Version" className="w-2 h-2 rounded-full bg-red-500" />}
                {pub && <span title="in der öffentlichen Version" className="w-2 h-2 rounded-full bg-amber-400" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const VARIANTS = {
  dm: { field: 'content', label: 'Spielleiter-Version', Icon: EyeOff, box: 'bg-amber-50 border-red-700', badge: 'bg-red-900 text-red-100 border-red-500' },
  public: { field: 'publicContent', label: 'Öffentliche Version', Icon: Eye, box: 'bg-amber-50 border-amber-400', badge: 'bg-amber-500 text-red-950 border-amber-300' },
};

const btnGold = 'flex items-center gap-1 px-4 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-red-950 text-sm font-semibold transition-colors';
const btnOutline = 'flex items-center gap-1 px-3 py-1.5 rounded border border-amber-600/60 text-amber-300 hover:bg-red-900/60 text-sm transition-colors';

const VariantToggle = ({ variant, onToggle }) => {
  const v = VARIANTS[variant];
  return (
    <button onClick={onToggle} data-testid="library-wiki-variant-toggle" title="Zwischen Spielleiter- und öffentlicher Version wechseln"
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-sm font-semibold transition-colors ${v.badge}`}>
      <v.Icon className="w-4 h-4" /> {v.label}
    </button>
  );
};

const WikiLinkText = ({ text, entries, onOpen }) => {
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(LINK_RE)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const target = findByName(entries, m[2]);
    parts.push(target ? (
      <button key={m.index} onClick={() => onOpen(target.id)} data-testid={`library-wiki-link-${target.id}`}
        className="text-red-800 font-semibold underline decoration-amber-500 decoration-2 underline-offset-2 hover:text-red-600 transition-colors">
        {m[1]}
      </button>
    ) : (
      <span key={m.index} title={`Eintrag „${m[2]}“ nicht gefunden`} data-testid="library-wiki-broken-link"
        className="text-stone-500 underline decoration-dashed decoration-red-400 cursor-not-allowed">{m[1]}</span>
    ));
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
};

const LinkTextarea = ({ value, onChange, entries, className }) => {
  const ref = useRef(null);
  const [query, setQuery] = useState(null);
  const [active, setActive] = useState(0);
  const matches = query === null ? [] : entries.filter(e => e.name.toLowerCase().includes(query.toLowerCase())).slice(0, 8);

  const detect = (el) => {
    const m = el.value.slice(0, el.selectionStart).match(OPEN_LINK_RE);
    setQuery(m ? m[1] : null);
    setActive(0);
  };
  const choose = (entry) => {
    const el = ref.current;
    const before = el.value.slice(0, el.selectionStart).replace(/[^[]*$/, '');
    const rest = el.value.slice(el.selectionStart).replace(/^[^\]\s]*\]?/, '');
    const next = `${before}${entry.name}]${rest}`;
    onChange(next);
    setQuery(null);
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = before.length + entry.name.length + 1; });
  };
  const onKeyDown = (e) => {
    if (!matches.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => (a + 1) % matches.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => (a - 1 + matches.length) % matches.length); }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(matches[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setQuery(null); }
  };

  return (
    <div className="relative">
      <textarea ref={ref} value={value} className={className} data-testid="library-wiki-form-content" data-suggesting={matches.length > 0}
        placeholder="Text des Eintrags... Verlinkung: _[Anzeigetext/[Artikel]"
        onChange={(e) => { onChange(e.target.value); detect(e.target); }}
        onKeyDown={onKeyDown} onClick={(e) => detect(e.target)} onBlur={() => setTimeout(() => setQuery(null), 150)} />
      {matches.length > 0 && (
        <ul data-testid="library-wiki-link-suggestions"
          className="absolute left-4 right-4 bottom-4 z-10 max-h-56 overflow-y-auto rounded border border-amber-500 bg-red-950 shadow-xl">
          {matches.map((e, i) => (
            <li key={e.id}>
              <button onMouseDown={(ev) => { ev.preventDefault(); choose(e); }} data-testid={`library-wiki-suggestion-${e.id}`}
                className={`w-full text-left px-3 py-2 text-sm transition-colors ${i === active ? 'bg-amber-600 text-red-950' : 'text-amber-100 hover:bg-red-900'}`}
                style={cinzel}>{e.name}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const WikiForm = ({ initial, entries, variant, onToggle, onSave, onCancel, withAbility, withCulture }) => {
  const [ability, setAbility] = useState(initial?.ability || '');
  const [culture, setCulture] = useState(initial?.culture || GENERAL_TAG);
  const [name, setName] = useState(initial?.name || '');
  const [texts, setTexts] = useState({ content: initial?.content || '', publicContent: initial?.publicContent || '' });
  const field = VARIANTS[variant].field;
  return (
    <div className="space-y-3" data-testid="library-wiki-form">
      <div className="flex items-end gap-3">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={150} autoFocus placeholder="Name des Eintrags"
          data-testid="library-wiki-form-name"
          className="flex-1 bg-transparent border-0 border-b border-amber-500/60 text-amber-100 text-xl font-bold placeholder-amber-200/30 focus:outline-none focus:border-amber-300 py-1" style={cinzel} />
        <VariantToggle variant={variant} onToggle={onToggle} />
      </div>
      {withCulture && (
        <div className="flex items-center gap-3">
          <label className="text-amber-300 text-xs font-bold uppercase tracking-[0.2em]" style={cinzel}>Kultureller Hintergrund</label>
          <select value={culture} onChange={(e) => setCulture(e.target.value)} data-testid="library-wiki-form-culture"
            className="bg-red-950/70 border border-amber-600/60 rounded px-2 py-1.5 text-sm text-amber-50 focus:outline-none focus:ring-1 focus:ring-amber-400">
            <option value={GENERAL_TAG}>Allgemein (alle Kulturen)</option>
            {CULTURES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </div>
      )}
      {withAbility && (
        <div>
          <label className="block text-amber-300 text-xs font-bold uppercase tracking-[0.2em] mb-1" style={cinzel}>Besondere Fähigkeit</label>
          <textarea value={ability} onChange={(e) => setAbility(e.target.value)} rows={2} maxLength={5000} data-testid="library-wiki-form-ability"
            placeholder="Fähigkeit des Gönners (erscheint im Tooltip des Porträts)"
            className="w-full resize-y bg-red-950/70 border border-amber-600/60 rounded p-2 text-sm text-amber-50 placeholder-amber-200/30 focus:outline-none focus:ring-1 focus:ring-amber-400" />
        </div>
      )}
      <LinkTextarea key={field} value={texts[field]} onChange={(v) => setTexts(t => ({ ...t, [field]: v }))}
        entries={entries.filter(e => e.id !== initial?.id)}
        className={`w-full ${withAbility ? 'h-[30vh]' : 'h-[40vh]'} resize-y border-2 rounded p-4 text-[16px] leading-relaxed text-stone-900 placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-400 ${VARIANTS[variant].box}`} />
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className={btnOutline} data-testid="library-wiki-form-cancel"><X className="w-4 h-4" /> Abbrechen</button>
        <button onClick={() => onSave({ name, ...texts, ...(withAbility ? { ability } : {}), ...(withCulture ? { culture } : {}) })} disabled={!name.trim()} className={btnGold} data-testid="library-wiki-form-save">
          <Save className="w-4 h-4" /> Speichern
        </button>
      </div>
    </div>
  );
};

const WikiEntry = ({ entry, entries, variant, onToggle, onOpen, onBack, onEdit, onDelete, withAbility, withCulture }) => {
  const text = entry[VARIANTS[variant].field] || '';
  return (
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
      <div className="flex items-end justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 flex-wrap">
          <h3 className="text-2xl text-amber-200 font-bold tracking-wide" style={cinzel} data-testid="library-wiki-entry-name">{entry.name}</h3>
          {withCulture && <CultureTag tag={entry.culture} />}
        </div>
        <VariantToggle variant={variant} onToggle={onToggle} />
      </div>
      {withAbility && (
        <div className="mb-3 rounded border border-amber-500/70 bg-gradient-to-r from-[#3a2208] to-red-950 px-4 py-2" data-testid="library-wiki-entry-ability">
          <div className="text-amber-300 text-[10px] font-bold uppercase tracking-[0.2em]" style={cinzel}>Besondere Fähigkeit</div>
          <div className="text-amber-100 text-sm whitespace-pre-wrap">{entry.ability || <span className="italic text-amber-200/40">Keine</span>}</div>
        </div>
      )}
      <div className={`rounded border-2 p-5 text-[16px] leading-relaxed text-stone-900 whitespace-pre-wrap max-h-[50vh] overflow-y-auto ${VARIANTS[variant].box}`}
        data-testid="library-wiki-entry-content">
        {text ? <WikiLinkText text={text} entries={entries} onOpen={onOpen} /> : <span className="italic text-stone-400">Kein Text</span>}
      </div>
      <Backlinks entries={entries} entry={entry} onOpen={onOpen} />
    </article>
  );
};

const CultureTag = ({ tag }) => (
  <span data-testid="library-wiki-culture-tag"
    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
      !tag || tag === GENERAL_TAG ? 'border-amber-500/60 text-amber-300' : 'border-red-400/70 bg-red-900/60 text-red-100'}`}>
    {cultureTagLabel(tag)}
  </span>
);

const WikiList = ({ entries, onOpen, onAdd, withCulture }) => {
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
              <span className="flex items-center justify-between gap-2">{e.name}{withCulture && <CultureTag tag={e.culture} />}</span>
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

export const LibraryWiki = ({ sessionId, kind = 'wiki', category, withCulture = false }) => {
  const withAbility = kind === 'patron';
  const [entries, setEntries] = useState([]);
  const [view, setView] = useState({ mode: 'list' });
  const [variant, setVariant] = useState('dm');
  const toggleVariant = () => setVariant(v => (v === 'dm' ? 'public' : 'dm'));

  const load = () => fetch(`${API}/api/sessions/${sessionId}/library/wiki?kind=${kind}`)
    .then(r => r.json()).then(d => setEntries(sortByName(d.entries || []))).catch(() => setEntries([]));

  useEffect(() => { if (sessionId) load(); }, [sessionId]);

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
      const e = await request(isNew ? '' : `/${view.id}`, isNew ? 'POST' : 'PUT', isNew ? { ...fields, kind, ...(category ? { category } : {}) } : fields);
      const renamed = !isNew && current && current.name !== e.name;
      setEntries(prev => sortByName(isNew ? [...prev, e] : prev.map(x => x.id === e.id ? e : x)));
      setView({ mode: 'entry', id: e.id });
      if (renamed) load();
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

  const open = (id) => setView({ mode: 'entry', id });
  const current = entries.find(e => e.id === view.id);
  const variantProps = { variant, onToggle: toggleVariant, entries, withAbility, withCulture };

  if (view.mode === 'new') return <WikiForm {...variantProps} onSave={save} onCancel={() => setView({ mode: 'list' })} />;
  if (view.mode === 'edit' && current) return <WikiForm key={current.id} {...variantProps} initial={current} onSave={save} onCancel={() => open(current.id)} />;
  if (view.mode === 'entry' && current) {
    return <WikiEntry {...variantProps} entry={current} onOpen={open} onBack={() => setView({ mode: 'list' })}
      onEdit={() => setView({ mode: 'edit', id: current.id })} onDelete={() => remove(current)} />;
  }
  return <WikiList entries={category ? entries.filter(e => e.category === category) : entries} withCulture={withCulture} onOpen={open} onAdd={() => setView({ mode: 'new' })} />;
};
