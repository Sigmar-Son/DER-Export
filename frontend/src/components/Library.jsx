import React, { useState } from 'react';
import { LibraryBig, BookOpen, Users, ScrollText, FolderOpen } from 'lucide-react';

const cinzel = { fontFamily: 'Cinzel, serif' };

const CATEGORIES = [
  { key: 'wikipedia', label: 'Wikipedia', Icon: BookOpen },
  { key: 'charaktere', label: 'Charaktere', Icon: Users },
  { key: 'heldenbogen', label: 'Heldenbogen', Icon: ScrollText },
  { key: 'dateien', label: 'Dateien', Icon: FolderOpen },
];

const CategoryNav = ({ active, onSelect }) => (
  <nav className="w-60 shrink-0 space-y-1" data-testid="library-category-nav">
    {CATEGORIES.map(({ key, label, Icon }) => (
      <button key={key} onClick={() => onSelect(key)} data-testid={`library-category-${key}`}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded text-left text-sm border transition-colors ${
          active === key ? 'bg-amber-600/20 border-amber-400 text-amber-100' : 'border-transparent text-amber-300/80 hover:bg-red-900/40 hover:text-amber-200'}`}
        style={cinzel}>
        <Icon className="w-4 h-4 text-amber-400" /> {label}
      </button>
    ))}
  </nav>
);

export default function Library() {
  const [category, setCategory] = useState('wikipedia');
  const { label, Icon } = CATEGORIES.find(c => c.key === category);

  return (
    <div data-testid="library-tab" className="mt-4 rounded-md p-[3px] bg-gradient-to-br from-amber-300 via-amber-600 to-amber-300">
      <div className="rounded-[4px] bg-gradient-to-b from-[#2a0707] via-red-950 to-[#2a0707] border border-amber-700/60 p-6">
        <header className="mb-6 pb-4 border-b border-amber-600/40">
          <h2 className="flex items-center gap-3 text-3xl text-amber-200 font-bold tracking-[0.15em]" style={cinzel}>
            <LibraryBig className="w-7 h-7 text-amber-400" /> Bibliothek
          </h2>
          <p className="text-amber-300/60 text-sm mt-1">Nur für den Spielleiter sichtbar</p>
        </header>
        <div className="flex gap-6">
          <CategoryNav active={category} onSelect={setCategory} />
          <section className="flex-1 min-w-0 min-h-[320px] rounded border border-amber-700/40 bg-red-950/40 p-6" data-testid={`library-panel-${category}`}>
            <h3 className="flex items-center gap-2 text-amber-300 uppercase tracking-[0.2em] text-sm font-bold mb-4" style={cinzel}>
              <Icon className="w-4 h-4" /> {label}
            </h3>
            <p className="text-amber-200/40 italic text-sm text-center py-16">Noch keine Inhalte.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
