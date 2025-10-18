import React from 'react';

// Badge for enemy/NPC as specified
// Layout:
// - Top: Left block with Name (bold) and Eigenschaften (small). Right top: Attributsstufe badge
// - Middle row: key attributes (Ausdauer, Macht, Hass/Entschlossenheit, Parade, Rüstung)
// - Below: Kampffähigkeiten (multi-line)
// - Divider
// - Grausame Fähigkeiten (free text)
export default function EnemyBadge({ data = {}, onSelect, onEdit, isDM = true }) {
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
      <div className="relative" style={{ width: 38, height: 38 }}>
        <div className="absolute inset-0 rotate-45 border-2 border-amber-700 bg-amber-100 rounded-sm" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="text-red-800 font-extrabold text-[15px] leading-none">{value}</div>
        </div>
      </div>
    </div>
  );

  const [open, setOpen] = React.useState(false);
  const toggle = (e) => { e.stopPropagation?.(); setOpen((v) => !v); };

  return (
    <div
      onClick={() => onSelect && onSelect(data)}
      className="group relative p-3 rounded-lg border-2 border-amber-400 bg-gradient-to-br from-amber-50/95 to-amber-100/90 shadow hover:shadow-lg transition-all"
      title="Gegner/NPC"
    >
      {/* Collapsed header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="text-amber-900 font-extrabold leading-tight text-base">{name}</div>
          <div className="text-amber-700 text-xs mt-0.5">{eigenschaften}</div>
        </div>
        <div className="flex items-center gap-2">
          {isDM && (
            <button
              onClick={(e) => { e.stopPropagation(); onEdit && onEdit(data); }}
              className="text-xs px-2 py-1 rounded border border-amber-400 text-amber-800 bg-amber-50 hover:bg-amber-100"
              title="Bearbeiten"
            >
              Bearbeiten
            </button>
          )}
          <button
            onClick={toggle}
            className="text-xs px-2 py-1 rounded border border-amber-400 text-amber-800 bg-amber-50 hover:bg-amber-100"
          >
            {open ? 'Einklappen' : 'Aufklappen'}
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-2">
          {/* Row with Attributsstufe aligned above Rüstung (5th column) */}
          <div className="grid grid-cols-5 mb-2 items-start">
            <div className="col-span-4"></div>
            <div className="flex justify-center">
              <div className="px-2 py-1 rounded-md bg-amber-100 text-amber-900 text-xs font-bold border border-amber-500">
                Attributsstufe: {attributsstufe}
              </div>
            </div>
          </div>

          {/* Middle attributes row (diamonds) */}
          <div className="grid grid-cols-5 gap-4 mb-2 justify-items-center">
            <StatView label="Ausdauer" value={ausdauer} />
            <StatView label="Macht" value={macht} />
            <StatView label="Entschlossen" value={hassEntschlossenheit} />
            <StatView label="Parade" value={parade} />
            <StatView label="Rüstung" value={ruestung} />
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
        </div>
      )}

      {/* Hover indicator */}
      <div className="absolute inset-0 rounded-lg ring-0 group-hover:ring-2 ring-emerald-500/70 pointer-events-none transition" />
    </div>
  );
}
