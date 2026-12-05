import React, { useState } from 'react';
import { LibraryWiki } from './LibraryWiki';

export const HERO_CATEGORIES = [
  { key: 'merkmale', label: 'Einzigartige Merkmale' },
  { key: 'vorteile', label: 'Vorteile' },
  { key: 'belohnungen', label: 'Belohnungen' },
  { key: 'wunden', label: 'Wunden' },
  { key: 'makel', label: 'Makel' },
];

export const LibraryHeroSheet = ({ sessionId }) => {
  const [tab, setTab] = useState('merkmale');
  return (
    <div data-testid="library-herosheet">
      <div className="flex flex-wrap gap-1 mb-4 border-b border-amber-700/40" data-testid="library-herosheet-tabs">
        {HERO_CATEGORIES.map(({ key, label }) => (
          <button key={key} onClick={() => setTab(key)} data-testid={`library-herosheet-tab-${key}`}
            className={`px-3 py-2 -mb-px text-sm border-b-2 transition-colors ${
              tab === key ? 'border-amber-400 text-amber-100' : 'border-transparent text-amber-300/70 hover:text-amber-200'}`}
            style={{ fontFamily: 'Cinzel, serif' }}>
            {label}
          </button>
        ))}
      </div>
      <LibraryWiki key={tab} sessionId={sessionId} kind="hero" category={tab} withCulture={tab === 'vorteile'} />
    </div>
  );
};
