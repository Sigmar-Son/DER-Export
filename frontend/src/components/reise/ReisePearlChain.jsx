import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * PearlChain - Elvish pearl necklace with Ruby gem day tracker
 * Displays days as golden pearls with a ruby gem marking the current day
 */

// Verfügbare Reaktions-Symbole
const REACTION_SYMBOLS = [
  { id: 'exclamation', symbol: '❗', title: 'Wichtig' },
  { id: 'tower', symbol: '🏰', title: 'Turm' },
  { id: 'treasure', symbol: '💰', title: 'Schatz' },
  { id: 'swords', symbol: '⚔️', title: 'Kampf' },
];

// Rubin-Edelstein Komponente (Diamantform mit goldener Fassung)
const RubyGem = () => (
  <div className="relative flex items-center justify-center" style={{ width: '32px', height: '32px' }}>
    {/* Goldene Fassung */}
    <svg 
      width="32" 
      height="32" 
      viewBox="0 0 32 32" 
      className="absolute"
      style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' }}
    >
      <path 
        d="M16 2 L28 16 L16 30 L4 16 Z" 
        fill="none"
        stroke="url(#goldGradient)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path 
        d="M16 5 L25 16 L16 27 L7 16 Z" 
        fill="none"
        stroke="url(#goldGradient)"
        strokeWidth="1"
        strokeLinejoin="round"
        opacity="0.6"
      />
      <defs>
        <linearGradient id="goldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="30%" stopColor="#fbbf24" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="70%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
    </svg>
    
    {/* Der Rubin-Edelstein */}
    <svg 
      width="22" 
      height="22" 
      viewBox="0 0 22 22" 
      style={{ 
        filter: 'drop-shadow(0 0 8px rgba(239,68,68,0.7)) drop-shadow(0 0 16px rgba(252,165,165,0.5))',
      }}
    >
      <defs>
        <linearGradient id="rubyGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fecaca" />
          <stop offset="15%" stopColor="#fca5a5" />
          <stop offset="30%" stopColor="#f87171" />
          <stop offset="50%" stopColor="#ef4444" />
          <stop offset="70%" stopColor="#dc2626" />
          <stop offset="85%" stopColor="#b91c1c" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
        <linearGradient id="rubyShine" x1="0%" y1="0%" x2="50%" y2="50%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.9)" />
          <stop offset="40%" stopColor="rgba(255,200,200,0.4)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <path d="M11 1 L20 11 L11 21 L2 11 Z" fill="url(#rubyGradient)" />
      <path d="M11 1 L6 6 L2 11 L11 1 Z" fill="url(#rubyShine)" />
      <path d="M11 1 L11 11" stroke="rgba(185,28,28,0.4)" strokeWidth="0.5" />
      <path d="M2 11 L11 11" stroke="rgba(185,28,28,0.3)" strokeWidth="0.5" />
      <path d="M11 11 L20 11" stroke="rgba(254,202,202,0.3)" strokeWidth="0.5" />
      <path d="M11 11 L11 21" stroke="rgba(127,29,29,0.4)" strokeWidth="0.5" />
    </svg>
  </div>
);

const Connector = ({ faint }) => (
  <div className="flex items-center flex-shrink-0">
    <div className={`h-px w-5 ${faint ? 'bg-amber-300/30' : 'bg-amber-500/60'}`} />
    <div
      className={`w-[5px] h-[5px] rotate-45 border ${faint ? 'border-amber-300/30 bg-transparent' : 'border-amber-600/60 bg-amber-300/50'}`}
      style={{ boxShadow: faint ? 'none' : 'inset 0 0 2px rgba(217,119,6,0.4)' }}
    />
    <div className={`h-px w-5 ${faint ? 'bg-amber-300/30' : 'bg-amber-500/60'}`} />
  </div>
);

const PearlChain = ({ days, currentDayId, onSelectDay, onAddDay, isDM, selectedTagebuchDayId, onSelectTagebuchDay, reactions, onAddReaction }) => {
  const currentIndex = currentDayId ? days.findIndex(d => d.id === currentDayId) : -1;
  const [showReactionPicker, setShowReactionPicker] = useState(null);
  
  const handlePrev = () => {
    if (currentIndex > 0) {
      onSelectDay(days[currentIndex - 1].id);
    } else if (currentIndex === 0) {
      onSelectDay(null);
    }
  };
  
  const handleNext = () => {
    if (currentIndex === -1 && days.length > 0) {
      onSelectDay(days[0].id);
    } else if (currentIndex < days.length - 1) {
      onSelectDay(days[currentIndex + 1].id);
    }
  };

  const handlePearlClick = (dayId) => {
    onSelectTagebuchDay(dayId);
    setShowReactionPicker(showReactionPicker === dayId ? null : dayId);
  };

  const handleReactionSelect = (dayId, reactionId) => {
    onAddReaction(dayId, reactionId);
    setShowReactionPicker(null);
  };

  const pearlStyle = {
    background: 'radial-gradient(ellipse at 30% 26%, #fef9ec 0%, #fde68a 38%, #f59e0b 68%, #b45309 92%, #78350f 100%)',
    boxShadow: 'inset -1px -2px 3px rgba(0,0,0,0.28), inset 1px 1px 2px rgba(255,255,255,0.75), 0 2px 4px rgba(0,0,0,0.18)',
    width: '14px',
    height: '14px',
  };

  const ITEM_WIDTH = 22;
  const CONNECTOR_WIDTH = 45;
  const ADD_BTN_WIDTH = 14;

  return (
    <div className="flex flex-col items-center py-5 select-none">
      {/* Zeile 1: Nummerierung (nur ungerade Tage) */}
      <div className="flex items-center justify-center px-4 mb-1" style={{ height: '16px' }}>
        <div style={{ width: '32px' }} className="flex-shrink-0" />
        
        {currentDayId === null && days.length > 0 && (
          <>
            <div style={{ width: `${ITEM_WIDTH}px` }} className="flex-shrink-0" />
            <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />
          </>
        )}
        
        {days.map((day, i) => (
          <React.Fragment key={`num-${day.id}`}>
            {i > 0 && <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />}
            <div style={{ width: `${ITEM_WIDTH}px` }} className="flex-shrink-0 flex items-center justify-center">
              {day.number % 2 === 1 ? (
                <span className="text-[10px] text-amber-500 font-medium">{day.number}</span>
              ) : null}
            </div>
          </React.Fragment>
        ))}
        
        {isDM && (
          <>
            {days.length > 0 && <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />}
            <div style={{ width: `${ADD_BTN_WIDTH}px` }} className="flex-shrink-0" />
          </>
        )}
        
        <div style={{ width: '32px' }} className="flex-shrink-0" />
      </div>

      {/* Zeile 2: Perlenkette */}
      <div className="flex items-center justify-center overflow-visible px-4">
        <div className="flex items-center">
          <span className="text-amber-600/70 flex-shrink-0 mr-1" style={{ fontSize: '12px' }}>◈</span>
          <div className="h-px w-4 bg-gradient-to-r from-transparent to-amber-500/60 flex-shrink-0" />
        </div>

        {currentDayId === null && days.length > 0 && (
          <>
            <div style={{ width: `${ITEM_WIDTH}px` }} className="flex items-center justify-center">
              <RubyGem />
            </div>
            <Connector />
          </>
        )}

        {days.map((day, i) => (
          <React.Fragment key={day.id}>
            {i > 0 && <Connector />}
            <div style={{ width: `${ITEM_WIDTH}px` }} className="flex-shrink-0 flex items-center justify-center">
              {currentDayId === day.id ? (
                <button
                  onClick={() => handlePearlClick(day.id)}
                  className={`focus:outline-none transition-transform hover:scale-110 ${
                    selectedTagebuchDayId === day.id ? 'ring-2 ring-amber-400 ring-offset-2 rounded-full' : ''
                  }`}
                  title={`Tag ${day.number} - Klicken für Tagebuch`}
                >
                  <RubyGem />
                </button>
              ) : (
                <button 
                  onClick={() => handlePearlClick(day.id)}
                  className={`rounded-full transition-all hover:scale-125 focus:outline-none ${
                    selectedTagebuchDayId === day.id ? 'ring-2 ring-amber-400 ring-offset-1' : ''
                  }`}
                  style={pearlStyle}
                  title={`Tag ${day.number} - Klicken für Tagebuch`}
                  data-testid={`pearl-day-${day.id}`}
                />
              )}
            </div>
          </React.Fragment>
        ))}

        {isDM && (
          <>
            {days.length > 0 && <Connector faint />}
            <button
              onClick={onAddDay}
              className="flex-shrink-0 rounded-full transition-all duration-300 focus:outline-none hover:scale-110"
              title="Tag hinzufügen"
              style={{
                width: '14px', height: '14px',
                background: 'transparent',
                border: '1.5px dashed rgba(180,83,9,0.5)',
              }}
              data-testid="pearl-add-day"
            />
          </>
        )}

        <div className="flex items-center">
          <div className="h-px w-4 bg-gradient-to-l from-transparent to-amber-500/60 flex-shrink-0" />
          <span className="text-amber-600/70 flex-shrink-0 ml-1" style={{ fontSize: '12px' }}>◈</span>
        </div>
      </div>

      {/* Zeile 3: Symbole/Reaktionen */}
      <div className="flex items-center justify-center px-4 mt-1 relative" style={{ minHeight: '20px' }}>
        <div style={{ width: '32px' }} className="flex-shrink-0" />
        
        {currentDayId === null && days.length > 0 && (
          <>
            <div style={{ width: `${ITEM_WIDTH}px` }} className="flex-shrink-0" />
            <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />
          </>
        )}
        
        {days.map((day, i) => (
          <React.Fragment key={`sym-${day.id}`}>
            {i > 0 && <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />}
            <div style={{ width: `${ITEM_WIDTH}px` }} className="flex-shrink-0 flex flex-col items-center justify-start relative">
              {showReactionPicker === day.id && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 flex gap-1 bg-white/95 border border-amber-200 rounded-lg p-1.5 shadow-lg z-20">
                  {REACTION_SYMBOLS.map(r => (
                    <button
                      key={r.id}
                      onClick={(e) => { e.stopPropagation(); handleReactionSelect(day.id, r.id); }}
                      className="w-7 h-7 flex items-center justify-center hover:bg-amber-100 rounded text-base"
                      title={r.title}
                    >
                      {r.symbol}
                    </button>
                  ))}
                </div>
              )}
              
              {reactions?.[day.id]?.length > 0 && (
                <div className="flex flex-col items-center">
                  {reactions[day.id].map((rId, idx) => {
                    const symbol = REACTION_SYMBOLS.find(r => r.id === rId)?.symbol;
                    return symbol ? (
                      <span key={idx} className="text-xs leading-tight">{symbol}</span>
                    ) : null;
                  })}
                </div>
              )}
            </div>
          </React.Fragment>
        ))}
        
        {isDM && (
          <>
            {days.length > 0 && <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />}
            <div style={{ width: `${ADD_BTN_WIDTH}px` }} className="flex-shrink-0" />
          </>
        )}
        
        <div style={{ width: '32px' }} className="flex-shrink-0" />
      </div>

      {/* Navigation (nur für DM) */}
      {isDM && days.length > 0 && (
        <div className="flex items-center gap-4 mt-4">
          <button
            onClick={handlePrev}
            disabled={currentIndex <= -1}
            className={`p-1 rounded transition-all ${
              currentIndex > -1 
                ? 'text-amber-600 hover:text-amber-800 hover:bg-amber-100' 
                : 'text-amber-300 cursor-not-allowed'
            }`}
            title="Vorheriger Tag"
            data-testid="pearl-nav-prev"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          
          <span className="text-sm font-medium text-amber-700 min-w-[60px] text-center">
            {currentIndex === -1 ? 'Start' : `Tag ${days[currentIndex]?.number || 1}`}
          </span>
          
          <button
            onClick={handleNext}
            disabled={currentIndex >= days.length - 1}
            className={`p-1 rounded transition-all ${
              currentIndex < days.length - 1 
                ? 'text-amber-600 hover:text-amber-800 hover:bg-amber-100' 
                : 'text-amber-300 cursor-not-allowed'
            }`}
            title="Nächster Tag"
            data-testid="pearl-nav-next"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
      
      {/* Tagesanzeige für Spieler */}
      {!isDM && days.length > 0 && currentDayId && (
        <div className="mt-3 text-sm text-amber-600">
          Tag {days[currentIndex]?.number || 1}
        </div>
      )}
    </div>
  );
};

export default PearlChain;
