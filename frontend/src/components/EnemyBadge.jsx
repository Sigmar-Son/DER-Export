import React from 'react';

// Badge for enemy/NPC as specified
// Layout:
// - Top: Left block with Name (bold) and Eigenschaften (small). Right top: Attributsstufe badge
// - Middle row: key attributes (Ausdauer, Macht, Hass/Entschlossenheit, Parade, Rüstung)
// - Below: Kampffähigkeiten (multi-line)
// - Divider
// - Grausame Fähigkeiten (free text)
export default function EnemyBadge({ data = {}, onSelect }) {
  const {
    name = 'Unbekannt',
    eigenschaften = '-',
    attributsstufe = '-',
    ausdauer = '-',
    macht = '-',
    hassEntschlossenheit = '-',
    parade = '-',
    ruestung = '-',
    kampffaehigkeiten = '',
    grausameFaehigkeiten = ''
  } = data;

  const StatView = ({ label, value }) => (
    <div className="flex flex-col items-center text-[11px] gap-1">
      <div className="text-red-700 font-semibold uppercase tracking-wide">{label}</div>
      <div className="relative" style={{ width: 44, height: 44 }}>
        <div className="absolute inset-0 rotate-45 border-2 border-red-500 bg-white/90 rounded-sm" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="text-red-800 font-extrabold text-[16px] leading-none">{value}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div
      onClick={() => onSelect && onSelect(data)}
      className="group relative p-3 rounded-lg border-2 border-amber-400 bg-gradient-to-br from-amber-50/95 to-amber-100/90 shadow hover:shadow-lg hover:scale-[1.01] transition-all cursor-pointer"
      title="Gegner/NPC auswählen"
    >
      {/* Top section */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="text-amber-900 font-extrabold leading-tight text-base">{name}</div>
          <div className="text-amber-700 text-xs mt-0.5">{eigenschaften}</div>
        </div>
        <div className="ml-3 flex-shrink-0">
          <div className="px-2 py-1 rounded-md bg-amber-200 text-amber-900 text-xs font-bold border border-amber-500">
            Attributsstufe: {attributsstufe}
          </div>
        </div>
      </div>

      {/* Middle attributes row */}
      <div className="grid grid-cols-5 gap-2 text-[11px] mb-2">
        <div className="bg-white/70 border border-amber-300 rounded px-2 py-1">
          <div className="text-amber-700 font-semibold">Ausdauer</div>
          <div className="text-amber-900 font-bold text-sm">{ausdauer}</div>
        </div>
        <div className="bg-white/70 border border-amber-300 rounded px-2 py-1">
          <div className="text-amber-700 font-semibold">Macht</div>
          <div className="text-amber-900 font-bold text-sm">{macht}</div>
        </div>
        <div className="bg-white/70 border border-amber-300 rounded px-2 py-1">
          <div className="text-amber-700 font-semibold">Hass/Entschlossenheit</div>
          <div className="text-amber-900 font-bold text-sm">{hassEntschlossenheit}</div>
        </div>
        <div className="bg-white/70 border border-amber-300 rounded px-2 py-1">
          <div className="text-amber-700 font-semibold">Parade</div>
          <div className="text-amber-900 font-bold text-sm">{parade}</div>
        </div>
        <div className="bg-white/70 border border-amber-300 rounded px-2 py-1">
          <div className="text-amber-700 font-semibold">Rüstung</div>
          <div className="text-amber-900 font-bold text-sm">{ruestung}</div>
        </div>
      </div>

      {/* Skills */}
      <div className="mb-2">
        <div className="text-amber-800 font-semibold text-xs mb-1">Kampffähigkeiten</div>
        <div className="text-amber-900 text-sm whitespace-pre-wrap leading-snug">
          {kampffaehigkeiten || '—'}
        </div>
      </div>

      <div className="h-px w-full bg-amber-300 my-2" />

      {/* Cruel abilities */}
      <div>
        <div className="text-amber-800 font-semibold text-xs mb-1">Grausame Fähigkeiten</div>
        <div className="text-amber-900 text-sm whitespace-pre-wrap leading-snug min-h-[28px]">
          {grausameFaehigkeiten || '—'}
        </div>
      </div>

      {/* Hover indicator */}
      <div className="absolute inset-0 rounded-lg ring-0 group-hover:ring-2 ring-emerald-500/70 pointer-events-none transition" />
    </div>
  );
}
