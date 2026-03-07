import React from 'react';
import { Pencil } from 'lucide-react';

export default function EnemyBadge({ data = {}, onSelect, onEdit, onSaveEdit, onCancelEdit, isDM = true, editing = false, deleteMode = false, isSelected = false, onToggleSelection, forceOpen = false }) {
  const {
    name = 'Unbekannt',
    klassifizierung = '',
    eigenschaften = '-',
    attributsstufe = '',
    ausdauer = '',
    macht = '',
    hassEntschlossenheit = '',
    parade = '',
    ruestung = '',
    kampffaehigkeiten = '',
    grausameFaehigkeiten = ''
  } = data;

  const [open, setOpen] = React.useState(forceOpen);
  React.useEffect(() => { if (editing) setOpen(true); }, [editing]);
  React.useEffect(() => { if (forceOpen) setOpen(true); }, [forceOpen]);
  
  // Klappt Badge ein, wenn Bearbeitung beendet wird
  React.useEffect(() => {
    if (!editing && !forceOpen) {
      setOpen(false);
    }
  }, [editing, forceOpen]);
  
  const toggle = (e) => { e.stopPropagation?.(); if (!forceOpen) setOpen((v) => !v); };

  const [form, setForm] = React.useState({
    name,
    klassifizierung,
    eigenschaften,
    attributsstufe,
    ausdauer,
    macht,
    hassEntschlossenheit,
    hassEntschlossenheitType: data.hassEntschlossenheitType || 'Entschlossenheit',
    parade,
    ruestung,
    kampffaehigkeiten,
    grausameFaehigkeiten,
  });
  // ensure local state stays in sync when parent updates
  React.useEffect(() => {
    setForm({
      name: data.name || '',
      klassifizierung: data.klassifizierung || '',
      eigenschaften: data.eigenschaften || '',
      attributsstufe: data.attributsstufe || '',
      ausdauer: data.ausdauer || '',
      macht: data.macht || '',
      hassEntschlossenheit: data.hassEntschlossenheit || '',
      hassEntschlossenheitType: data.hassEntschlossenheitType || 'Entschlossenheit',
      parade: data.parade || '',
      ruestung: data.ruestung || '',
      kampffaehigkeiten: data.kampffaehigkeiten || '',
      grausameFaehigkeiten: data.grausameFaehigkeiten || '',
    });
  }, [data]);

  React.useEffect(() => {
    setForm({ name, eigenschaften, attributsstufe, ausdauer, macht, hassEntschlossenheit, parade, ruestung, kampffaehigkeiten, grausameFaehigkeiten });
  }, [name, eigenschaften, attributsstufe, ausdauer, macht, hassEntschlossenheit, parade, ruestung, kampffaehigkeiten, grausameFaehigkeiten]);

  const toggleHassEntschlossenheit = () => {
    setForm((p) => {
      const nextType = p.hassEntschlossenheitType === 'Hass' ? 'Entschlossenheit' : 'Hass';
      return { ...p, hassEntschlossenheitType: nextType };
    });
  };

  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const StatView = ({ label, value, onLabelClick }) => (
    <div className="flex flex-col items-center text-[10px] gap-1">
      <button type="button" onClick={onLabelClick} className="text-amber-800 font-semibold uppercase tracking-wide hover:underline">
        {label}
      </button>
      <div className="relative" style={{ width: 36, height: 36 }}>
        <div className="absolute inset-0 rotate-45 border-2 border-amber-700 bg-amber-100 rounded-sm" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="text-amber-900 font-extrabold text-[14px] leading-none">{value}</div>
        </div>
      </div>
    </div>
  );

  const StatInput = ({ label, value, onChange, onLabelClick }) => (
    <div className="flex flex-col items-center text-[10px] gap-1">
      <button type="button" onClick={onLabelClick} className="text-amber-800 font-semibold uppercase tracking-wide hover:underline">
        {label}
      </button>
      <div className="relative" style={{ width: 36, height: 36 }}>
        <div className="absolute inset-0 rotate-45 border-2 border-amber-700 bg-amber-100 rounded-sm pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-10 text-center bg-transparent outline-none text-amber-900 font-extrabold text-[14px] leading-none"
          />
        </div>
      </div>
    </div>
  );

  const AttribDiamond = ({ value, editing, onChange }) => (
    <div className="ml-2" title="Attributsstufe">
      <div className="relative" style={{ width: 30, height: 30 }}>
        <div className="absolute inset-0 rotate-45 border-2 border-amber-700 bg-amber-100 rounded-sm" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          {editing ? (
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="w-8 text-center bg-transparent outline-none text-amber-900 font-extrabold text-[12px] leading-none"
              style={{ textAlign: 'center' }}
            />
          ) : (
            <div className="text-amber-900 font-extrabold text-[12px] leading-none">{value}</div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`group relative p-2 rounded-lg border-2 ${isSelected ? 'border-red-500 bg-red-50' : 'border-amber-400 bg-gradient-to-br from-amber-50/95 to-amber-100/90'} shadow hover:shadow-lg transition-all`}
      title="Gegner/NPC"
    >
      {/* Checkbox für Delete-Mode */}
      {deleteMode && isDM && (
        <div className="absolute top-2 left-2 z-10">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onToggleSelection}
            className="w-5 h-5 cursor-pointer"
          />
        </div>
      )}
      
      {/* Header */}
      <div className={`flex items-start justify-between mb-2 ${deleteMode ? 'ml-8' : ''}`}>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1">
            {editing ? (
              <>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  className="flex-1 text-sm font-extrabold text-amber-900 bg-transparent outline-none border-b border-amber-300"
                  placeholder="Name"
                  style={{ maxWidth: '50%' }}
                />
                <input
                  type="text"
                  value={form.klassifizierung || ''}
                  onChange={(e) => setField('klassifizierung', e.target.value)}
                  placeholder="[Klassifizierung]"
                  className="text-xs text-amber-600 bg-transparent outline-none border-b border-amber-200"
                  style={{ width: '120px' }}
                />
              </>
            ) : (
              <>
                <div 
                  className="text-amber-900 font-extrabold leading-tight text-sm cursor-pointer break-words"
                  onClick={toggle}
                  style={{ maxWidth: '70%' }}
                >
                  {form.name}
                </div>
                {form.klassifizierung && (
                  <span className="text-xs text-amber-600 break-words">
                    [{form.klassifizierung}]
                  </span>
                )}
              </>
            )}
          </div>
          {editing ? (
            <input
              type="text"
              value={form.eigenschaften}
              onChange={(e) => setField('eigenschaften', e.target.value)}
              className="mt-0.5 w-full text-[11px] text-amber-700 bg-transparent outline-none border-b border-amber-200"
              placeholder="Eigenschaften"
            />
          ) : (
            <div className="text-amber-700 text-xs mt-0.5 break-words cursor-pointer" onClick={toggle}>
              {form.eigenschaften}
            </div>
          )}
        </div>
        
        {/* Right side: Attributsstufe + Bearbeiten */}
        <div className="flex items-center gap-2 ml-2 flex-shrink-0">
          <AttribDiamond value={form.attributsstufe} editing={editing} onChange={(v) => setField('attributsstufe', v)} />
          {isDM && !editing && (
            <button
              type="button"
              onClick={() => onEdit && onEdit(data)}
              className="border-amber-400 text-amber-800 bg-amber-50 hover:bg-amber-100 text-[11px] px-2 py-1 rounded border flex items-center gap-1"
              data-testid={`badge-edit-${data.id || 'new'}`}
            >
              <Pencil className="w-3 h-3" /> Bearbeiten
            </button>
          )}
        </div>
      </div>

      {/* Edit mode action buttons */}
      {isDM && editing && (
        <div className="flex gap-2 mb-2 justify-end">
          <button
            type="button"
            onClick={() => onSaveEdit && onSaveEdit({ ...form })}
            className="border-emerald-500 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 text-[11px] px-2 py-1 rounded border"
          >
            Speichern
          </button>
          <button
            type="button"
            onClick={() => onCancelEdit && onCancelEdit()}
            className="border-gray-400 text-gray-700 bg-gray-50 hover:bg-gray-100 text-[11px] px-2 py-1 rounded border"
          >
            Abbrechen
          </button>
        </div>
      )}

      {open && (
        <div className="mt-2">
          {/* Middle attributes row (diamonds) */}
          <div className="grid grid-cols-5 gap-3 mb-2 justify-items-center">
            {editing ? (
              <>
                <StatInput label="Ausdauer" value={form.ausdauer} onChange={(v) => setField('ausdauer', v)} />
                <StatInput label="Macht" value={form.macht} onChange={(v) => setField('macht', v)} />
                <StatInput label={form.hassEntschlossenheitType === 'Hass' ? 'Hass' : 'Entschlossenheit'} value={form.hassEntschlossenheit} onChange={(v) => setField('hassEntschlossenheit', v)} onLabelClick={toggleHassEntschlossenheit} />
                <StatInput label="Parade" value={form.parade} onChange={(v) => setField('parade', v)} />
                <StatInput label="Rüstung" value={form.ruestung} onChange={(v) => setField('ruestung', v)} />
              </>
            ) : (
              <>
                <StatView label="Ausdauer" value={form.ausdauer} />
                <StatView label="Macht" value={form.macht} />
                <StatView label={form.hassEntschlossenheitType === 'Hass' ? 'Hass' : 'Entschlossenheit'} value={form.hassEntschlossenheit} onLabelClick={toggleHassEntschlossenheit} />
                <StatView label="Parade" value={form.parade} />
                <StatView label="Rüstung" value={form.ruestung} />
              </>
            )}
          </div>

          {/* Skills */}
          <div className="mb-2">
            <div className="text-amber-800 font-semibold text-xs mb-1">Kampffähigkeiten</div>
            {editing ? (
              <textarea
                value={form.kampffaehigkeiten}
                onChange={(e) => setField('kampffaehigkeiten', e.target.value)}
                className="w-full h-20 p-2 text-sm border border-amber-200 rounded bg-white"
                placeholder="z. B. Kurzschwert 3 (3/16), Bogen 2 (3/14, Durchstoßen)"
              />
            ) : (
              <div className="text-amber-900 text-sm whitespace-pre-wrap leading-snug">
                {form.kampffaehigkeiten || '—'}
              </div>
            )}
          </div>

          <div className="h-px w-full bg-amber-300 my-2" />

          {/* Cruel abilities */}
          <div>
            <div className="text-amber-800 font-semibold text-xs mb-1">Grausame Fähigkeiten</div>
            {editing ? (
              <textarea
                value={form.grausameFaehigkeiten}
                onChange={(e) => setField('grausameFaehigkeiten', e.target.value)}
                className="w-full h-20 p-2 text-sm border border-amber-200 rounded bg-white"
                placeholder="Freitext"
              />
            ) : (
              <div className="text-amber-900 text-sm whitespace-pre-wrap leading-snug min-h-[24px]">
                {form.grausameFaehigkeiten || '—'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hover indicator */}
      <div className="absolute inset-0 rounded-lg ring-0 group-hover:ring-2 ring-emerald-500/70 pointer-events-none transition" />
    </div>
  );
}
