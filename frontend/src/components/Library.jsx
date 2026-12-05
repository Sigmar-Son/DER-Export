import React, { useState } from 'react';
import { LibraryBig, BookOpen, Users, ScrollText, FolderOpen, Gem } from 'lucide-react';
import { LibraryWiki } from './LibraryWiki';
import { LibraryCharacters } from './LibraryCharacters';
import { LibraryFiles } from './LibraryFiles';
import { LibraryHeroSheet } from './LibraryHeroSheet';
import { LibraryItems } from './LibraryItems';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';

const cinzel = { fontFamily: 'Cinzel, serif' };

const CATEGORIES = [
  { key: 'wikipedia', label: 'Wikipedia', Icon: BookOpen },
  { key: 'charaktere', label: 'Charaktere', Icon: Users },
  { key: 'heldenbogen', label: 'Heldenbogen', Icon: ScrollText },
  { key: 'gegenstaende', label: 'Besondere Gegenstände', Icon: Gem },
  { key: 'dateien', label: 'Dateien', Icon: FolderOpen },
];

const CategoryTile = ({ cat, onOpen }) => (
  <button onClick={onOpen} data-testid={`library-category-${cat.key}`}
    className="group flex flex-col items-center justify-center gap-3 h-36 rounded border border-amber-700/50 bg-gradient-to-b from-red-950 to-[#2a0707] text-amber-200 hover:border-amber-400 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(217,119,6,0.25)] transition-[transform,border-color,box-shadow] duration-200"
    style={cinzel}>
    <cat.Icon className="w-8 h-8 text-amber-400 group-hover:text-amber-300 transition-colors" />
    <span className="text-sm tracking-wider text-center px-2">{cat.label}</span>
  </button>
);

const CategoryWindow = ({ cat, onClose, sessionId, players }) => (
  <Dialog open={!!cat} onOpenChange={(o) => !o && onClose()}>
    <DialogContent data-testid={cat ? `library-window-${cat.key}` : undefined}
      onEscapeKeyDown={(e) => { if (e.target?.dataset?.suggesting === 'true' || e.target?.dataset?.escapeLocal === 'true') e.preventDefault(); }}
      className={`${cat?.key === 'gegenstaende' ? 'max-w-6xl' : 'max-w-4xl'} min-h-[60vh] grid-rows-[auto_1fr] content-start bg-gradient-to-b from-[#2a0707] via-red-950 to-[#2a0707] border-2 border-amber-500 text-amber-100`}>
      {cat && (
        <>
          <DialogHeader className="pb-4 border-b border-amber-600/40">
            <DialogTitle className="flex items-center gap-3 text-2xl text-amber-200 tracking-[0.12em]" style={cinzel}>
              <cat.Icon className="w-6 h-6 text-amber-400" /> {cat.label}
            </DialogTitle>
            <DialogDescription className="text-amber-300/60">Bibliothek des Spielleiters</DialogDescription>
          </DialogHeader>
          {cat.key === 'wikipedia' && <LibraryWiki sessionId={sessionId} />}
          {cat.key === 'charaktere' && <LibraryCharacters sessionId={sessionId} />}
          {cat.key === 'dateien' && <LibraryFiles sessionId={sessionId} />}
          {cat.key === 'heldenbogen' && <LibraryHeroSheet sessionId={sessionId} />}
          {cat.key === 'gegenstaende' && <LibraryItems sessionId={sessionId} players={players} />}
          {!['wikipedia', 'charaktere', 'dateien', 'heldenbogen', 'gegenstaende'].includes(cat.key) && <p className="text-amber-200/40 italic text-sm text-center py-16">Noch keine Inhalte.</p>}
        </>
      )}
    </DialogContent>
  </Dialog>
);

export default function Library({ sessionData }) {
  const [openKey, setOpenKey] = useState(null);
  const openCat = CATEGORIES.find(c => c.key === openKey) || null;

  return (
    <div data-testid="library-tab" className="mt-4 rounded-md p-[3px] bg-gradient-to-br from-amber-300 via-amber-600 to-amber-300">
      <div className="rounded-[4px] bg-gradient-to-b from-[#2a0707] via-red-950 to-[#2a0707] border border-amber-700/60 p-6">
        <header className="mb-6 pb-4 border-b border-amber-600/40">
          <h2 className="flex items-center gap-3 text-3xl text-amber-200 font-bold tracking-[0.15em]" style={cinzel}>
            <LibraryBig className="w-7 h-7 text-amber-400" /> Bibliothek
          </h2>
          <p className="text-amber-300/60 text-sm mt-1">Nur für den Spielleiter sichtbar</p>
        </header>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4" data-testid="library-category-nav">
          {CATEGORIES.map(c => <CategoryTile key={c.key} cat={c} onOpen={() => setOpenKey(c.key)} />)}
        </div>
      </div>
      <CategoryWindow cat={openCat} onClose={() => setOpenKey(null)} sessionId={sessionData?.sessionId}
        players={(sessionData?.backendSession?.profiles || []).filter(p => p.role === 'player').map(p => p.ingameName)} />
    </div>
  );
}
