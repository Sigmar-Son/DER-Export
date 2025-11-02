import React from 'react';
import { Button } from './ui/button';

const DiamondStat = ({ label, value, onChange, editable = true }) => {
  return (
    <div className="flex flex-col items-center text-[11px] gap-1">
      <div className="text-red-700 font-semibold uppercase tracking-wide">{label}</div>
      <div className="relative" style={{ width: 38, height: 38 }}>
        {/* Visual diamond shape */}
        <div className="absolute inset-0 rotate-45 border-2 border-amber-700 bg-amber-100 rounded-sm pointer-events-none" />
        {/* Unrotated overlay input centered */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {editable ? (
            <input
              type="text"
              value={value}
              onChange={(e) => onChange && onChange(e.target.value)}
              className="w-10 text-center bg-transparent outline-none text-red-800 font-extrabold text-[15px] leading-none"
            />
          ) : (
            <div className="text-red-800 font-extrabold text-[15px] leading-none">{value}</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default function EnemyBadgeEditor({ initial = {}, onSave, onCancel }) {
  const [form, setForm] = React.useState({
    name: '',
    klassifizierung: '',
    eigenschaften: '',
    attributsstufe: '',
    ausdauer: '',
    macht: '',
    hassEntschlossenheit: '',
    parade: '',
    ruestung: '',
    kampffaehigkeiten: '',
    grausameFaehigkeiten: '',
    ...initial,
  });

  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <div className="p-4 rounded-lg border-2 border-red-300 bg-white shadow-sm">
      {/* Top row */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 pr-3">
          <div className="flex items-baseline gap-1 mb-1">
            <input
              type="text"
              value={form.name}
              onChange={(e) => setField('name', e.target.value)}
              placeholder="Name"
              className="flex-1 text-lg font-extrabold text-red-900 bg-transparent outline-none border-b border-red-300"
            />
            <input
              type="text"
              value={form.klassifizierung || ''}
              onChange={(e) => setField('klassifizierung', e.target.value)}
              placeholder="[Klassifizierung]"
              className="w-32 text-xs text-red-600 bg-transparent outline-none border-b border-red-200"
            />
          </div>
          <input
            type="text"
            value={form.eigenschaften}
            onChange={(e) => setField('eigenschaften', e.target.value)}
            placeholder="Eigenschaften"
            className="w-full text-xs text-red-700 bg-transparent outline-none border-b border-red-200"
          />
        </div>
        <div className="flex-shrink-0">
          <div className="text-red-700 font-bold text-xs text-right mb-1 uppercase">Attributsstufe</div>
          <DiamondStat label="" value={form.attributsstufe} onChange={(v) => setField('attributsstufe', v)} />
        </div>
      </div>

      {/* Middle stats row */}
      <div className="grid grid-cols-5 gap-4 mb-3 justify-items-center">
        <DiamondStat label="Ausdauer" value={form.ausdauer} onChange={(v) => setField('ausdauer', v)} />
        <DiamondStat label="Macht" value={form.macht} onChange={(v) => setField('macht', v)} />
        <DiamondStat label="Entschlossen" value={form.hassEntschlossenheit} onChange={(v) => setField('hassEntschlossenheit', v)} />
        <DiamondStat label="Parade" value={form.parade} onChange={(v) => setField('parade', v)} />
        <DiamondStat label="Rüstung" value={form.ruestung} onChange={(v) => setField('ruestung', v)} />
      </div>

      {/* Kampffähigkeiten */}
      <div className="mb-3">
        <div className="text-red-700 font-bold uppercase text-xs mb-1">Kampffähigkeiten</div>
        <textarea
          value={form.kampffaehigkeiten}
          onChange={(e) => setField('kampffaehigkeiten', e.target.value)}
          className="w-full h-24 p-2 text-sm border border-red-200 rounded bg-white"
          placeholder="z. B. Kurzschwert 3 (3/16), Bogen 2 (3/14, Durchstoßen)"
        />
      </div>

      <div className="w-full h-px bg-red-300 my-3" />

      {/* Grausame Fähigkeiten */}
      <div className="mb-4">
        <div className="text-red-700 font-bold uppercase text-xs mb-1">Grausame Fähigkeiten</div>
        <textarea
          value={form.grausameFaehigkeiten}
          onChange={(e) => setField('grausameFaehigkeiten', e.target.value)}
          className="w-full h-24 p-2 text-sm border border-red-200 rounded bg-white"
          placeholder="Freitext"
        />
      </div>

      <div className="flex gap-2 justify-end">
        <Button onClick={() => onCancel && onCancel()} variant="outline" className="border-red-300 text-red-700">Abbrechen</Button>
        <Button onClick={() => onSave && onSave(form)} className="bg-red-700 hover:bg-red-800 text-white">Speichern</Button>
      </div>
    </div>
  );
}
