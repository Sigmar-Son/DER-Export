import React from 'react';

/**
 * ArenaEnemyDetail - Editierbares Gegner-Detail für Arena
 * Identisches Layout wie EnemyBadge (ausgeklappt), aber mit editierbaren Feldern
 */
const ArenaEnemyDetail = ({ enemy, onUpdate, onClose }) => {
  const [form, setForm] = React.useState({ ...enemy });

  React.useEffect(() => {
    setForm({ ...enemy });
  }, [enemy]);

  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const toggleHassEntschlossenheit = () => {
    setForm((p) => {
      const nextType = p.hassEntschlossenheitType === 'Hass' ? 'Entschlossenheit' : 'Hass';
      return { ...p, hassEntschlossenheitType: nextType };
    });
  };

  const handleBlur = () => {
    if (JSON.stringify(form) !== JSON.stringify(enemy)) {
      onUpdate(form);
    }
  };

  // Rauten-Kachel mit editierbarem Input
  const StatInput = ({ label, fieldKey, onLabelClick }) => (
    <div className="flex flex-col items-center text-[10px] gap-1">
      <button type="button" onClick={onLabelClick} className="text-amber-800 font-semibold uppercase tracking-wide hover:underline">
        {label}
      </button>
      <div className="relative" style={{ width: 36, height: 36 }}>
        <div className="absolute inset-0 rotate-45 border-2 border-amber-700 bg-amber-100 rounded-sm pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <input
            type="text"
            value={form[fieldKey] || ''}
            onChange={(e) => setField(fieldKey, e.target.value)}
            onBlur={handleBlur}
            className="w-10 text-center bg-transparent outline-none text-amber-900 font-extrabold text-[14px] leading-none"
          />
        </div>
      </div>
    </div>
  );

  // Kleine Raute für Attributsstufe
  const AttribDiamond = () => (
    <div className="ml-2" title="Attributsstufe">
      <div className="relative" style={{ width: 30, height: 30 }}>
        <div className="absolute inset-0 rotate-45 border-2 border-amber-700 bg-amber-100 rounded-sm pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          <input
            type="text"
            value={form.attributsstufe || ''}
            onChange={(e) => setField('attributsstufe', e.target.value)}
            onBlur={handleBlur}
            className="w-8 text-center bg-transparent outline-none text-amber-900 font-extrabold text-[12px] leading-none"
            style={{ textAlign: 'center' }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-2 rounded-lg border-2 border-amber-400 bg-gradient-to-br from-amber-50/95 to-amber-100/90 shadow relative">
      {/* Close Button */}
      <button
        onClick={onClose}
        className="absolute top-2 right-2 text-gray-500 hover:text-gray-700 font-bold text-xl z-10"
        title="Schließen"
      >
        ×
      </button>

      {/* Header: Name + [Klassifizierung] + Attributsstufe-Raute (inline) */}
      <div className="flex items-start justify-between mb-2 pr-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1 flex-wrap">
            <input
              type="text"
              value={form.name || ''}
              onChange={(e) => setField('name', e.target.value)}
              onBlur={handleBlur}
              className="text-sm font-extrabold text-amber-900 bg-transparent outline-none border-b border-amber-300 focus:border-amber-500"
              style={{ maxWidth: '50%' }}
              placeholder="Name"
            />
            <input
              type="text"
              value={form.klassifizierung || ''}
              onChange={(e) => setField('klassifizierung', e.target.value)}
              onBlur={handleBlur}
              placeholder="[Klassifizierung]"
              className="text-xs text-amber-600 bg-transparent outline-none border-b border-amber-200 focus:border-amber-400"
              style={{ width: '130px' }}
            />
            <div className="transform translate-y-[4px]">
              <AttribDiamond />
            </div>
          </div>
          {/* Eigenschaften unter dem Namen */}
          <input
            type="text"
            value={form.eigenschaften || ''}
            onChange={(e) => setField('eigenschaften', e.target.value)}
            onBlur={handleBlur}
            className="mt-0.5 w-full text-[11px] text-amber-700 bg-transparent outline-none border-b border-amber-200 focus:border-amber-400"
            placeholder="Eigenschaften"
          />
        </div>
      </div>

      {/* Stats-Reihe: 5 Rauten */}
      <div className="grid grid-cols-5 gap-3 mb-2 justify-items-center">
        <StatInput label="Ausdauer" fieldKey="ausdauer" />
        <StatInput label="Macht" fieldKey="macht" />
        <StatInput
          label={form.hassEntschlossenheitType === 'Hass' ? 'Hass' : 'Entschlossenheit'}
          fieldKey="hassEntschlossenheit"
          onLabelClick={toggleHassEntschlossenheit}
        />
        <StatInput label="Parade" fieldKey="parade" />
        <StatInput label="Rüstung" fieldKey="ruestung" />
      </div>

      {/* Kampffähigkeiten */}
      <div className="mb-2">
        <div className="text-amber-800 font-semibold text-xs mb-1">Kampffähigkeiten</div>
        <textarea
          value={form.kampffaehigkeiten || ''}
          onChange={(e) => setField('kampffaehigkeiten', e.target.value)}
          onBlur={handleBlur}
          className="w-full h-20 p-2 text-sm border border-amber-200 rounded bg-white resize-none outline-none focus:ring-1 focus:ring-amber-400"
          placeholder="z. B. Kurzschwert 3 (3/16), Bogen 2 (3/14, Durchstoßen)"
        />
      </div>

      <div className="h-px w-full bg-amber-300 my-2" />

      {/* Grausame Fähigkeiten */}
      <div>
        <div className="text-amber-800 font-semibold text-xs mb-1">Grausame Fähigkeiten</div>
        <textarea
          value={form.grausameFaehigkeiten || ''}
          onChange={(e) => setField('grausameFaehigkeiten', e.target.value)}
          onBlur={handleBlur}
          className="w-full h-20 p-2 text-sm border border-amber-200 rounded bg-white resize-none outline-none focus:ring-1 focus:ring-amber-400"
          placeholder="Freitext"
        />
      </div>

      <div className="text-[9px] text-amber-600 italic mt-2">
        Änderungen wirken sich nur auf diesen Kampf aus, nicht auf die Bibliotheks-Vorlage.
      </div>
    </div>
  );
};

export default ArenaEnemyDetail;
