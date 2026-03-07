import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Crown, Target, Eye, Compass, Footprints, Plus, Minus, Scroll, BookOpen } from 'lucide-react';
import { DiceService } from '../services/diceService';
import { toast } from '../hooks/use-toast';

const API = process.env.REACT_APP_BACKEND_URL;

/* ─────────────────────────────────────────────
   Perlenkette – Elvish pearl necklace mit Rubin-Edelstein
───────────────────────────────────────────── */
const PearlChain = ({ days, currentDayId, onSelectDay, onAddDay, isDM, selectedTagebuchDayId, onSelectTagebuchDay, reactions, onAddReaction }) => {
  
  // Finde Index des aktuellen Tags (Cursor)
  const currentIndex = currentDayId ? days.findIndex(d => d.id === currentDayId) : -1;
  
  // Verfügbare Reaktions-Symbole
  const REACTION_SYMBOLS = [
    { id: 'exclamation', symbol: '❗', title: 'Wichtig' },
    { id: 'tower', symbol: '🏰', title: 'Turm' },
    { id: 'treasure', symbol: '💰', title: 'Schatz' },
    { id: 'swords', symbol: '⚔️', title: 'Kampf' },
  ];
  
  const [showReactionPicker, setShowReactionPicker] = useState(null); // dayId oder null
  
  const handlePrev = () => {
    if (currentIndex > 0) {
      onSelectDay(days[currentIndex - 1].id);
    } else if (currentIndex === 0) {
      // Cursor auf 0 setzen (vor Tag 1)
      onSelectDay(null);
    }
  };
  
  const handleNext = () => {
    if (currentIndex === -1 && days.length > 0) {
      // Von Position 0 zu Tag 1
      onSelectDay(days[0].id);
    } else if (currentIndex < days.length - 1) {
      onSelectDay(days[currentIndex + 1].id);
    }
  };

  // Perle anklicken für Tagebuch (für alle User)
  const handlePearlClick = (dayId) => {
    onSelectTagebuchDay(dayId);
    setShowReactionPicker(showReactionPicker === dayId ? null : dayId);
  };

  const handleReactionSelect = (dayId, reactionId) => {
    onAddReaction(dayId, reactionId);
    setShowReactionPicker(null);
  };

  // Goldene Perle Style
  const pearlStyle = {
    background: 'radial-gradient(ellipse at 30% 26%, #fef9ec 0%, #fde68a 38%, #f59e0b 68%, #b45309 92%, #78350f 100%)',
    boxShadow: 'inset -1px -2px 3px rgba(0,0,0,0.28), inset 1px 1px 2px rgba(255,255,255,0.75), 0 2px 4px rgba(0,0,0,0.18)',
    width: '14px',
    height: '14px',
  };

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
        {/* Äußere goldene Fassung */}
        <path 
          d="M16 2 L28 16 L16 30 L4 16 Z" 
          fill="none"
          stroke="url(#goldGradient)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Innere goldene Linie */}
        <path 
          d="M16 5 L25 16 L16 27 L7 16 Z" 
          fill="none"
          stroke="url(#goldGradient)"
          strokeWidth="1"
          strokeLinejoin="round"
          opacity="0.6"
        />
        {/* Gold Gradient Definition */}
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
          {/* Strahlender Rubin Gradient */}
          <linearGradient id="rubyGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fecaca" />
            <stop offset="15%" stopColor="#fca5a5" />
            <stop offset="30%" stopColor="#f87171" />
            <stop offset="50%" stopColor="#ef4444" />
            <stop offset="70%" stopColor="#dc2626" />
            <stop offset="85%" stopColor="#b91c1c" />
            <stop offset="100%" stopColor="#991b1b" />
          </linearGradient>
          {/* Glanz-Highlight */}
          <linearGradient id="rubyShine" x1="0%" y1="0%" x2="50%" y2="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.9)" />
            <stop offset="40%" stopColor="rgba(255,200,200,0.4)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>
        
        {/* Hauptkörper des Rubins (Diamantform) */}
        <path 
          d="M11 1 L20 11 L11 21 L2 11 Z" 
          fill="url(#rubyGradient)"
        />
        
        {/* Glanz/Highlight oben links */}
        <path 
          d="M11 1 L6 6 L2 11 L11 1 Z" 
          fill="url(#rubyShine)"
        />
        
        {/* Facetten-Linien für 3D-Effekt */}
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

  // Breiten für konsistentes Layout - alle Perlen gleiche Breite für Alignment
  const PEARL_WIDTH = 12;
  const RUBY_WIDTH = 22;
  const CONNECTOR_WIDTH = 45; // w-5 (20px) + diamond (5px) + w-5 (20px)
  const ADD_BTN_WIDTH = 14;
  // Für Alignment: immer RUBY_WIDTH verwenden, damit Nummern/Symbole zentriert bleiben
  const ITEM_WIDTH = RUBY_WIDTH;

  return (
    <div className="flex flex-col items-center py-5 select-none">
      {/* Zeile 1: Nummerierung (nur ungerade Tage) */}
      <div className="flex items-center justify-center px-4 mb-1" style={{ height: '16px' }}>
        {/* Platzhalter für linken Abschluss: ◈ (12px + mr-1) + w-4 (16px) */}
        <div style={{ width: '32px' }} className="flex-shrink-0" />
        
        {/* Platzhalter für Rubin am Start */}
        {currentDayId === null && days.length > 0 && (
          <>
            <div style={{ width: `${ITEM_WIDTH}px` }} className="flex-shrink-0" />
            <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />
          </>
        )}
        
        {days.map((day, i) => (
          <React.Fragment key={`num-${day.id}`}>
            {i > 0 && <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />}
            <div 
              style={{ width: `${ITEM_WIDTH}px` }} 
              className="flex-shrink-0 flex items-center justify-center"
            >
              {day.number % 2 === 1 ? (
                <span className="text-[10px] text-amber-500 font-medium">{day.number}</span>
              ) : null}
            </div>
          </React.Fragment>
        ))}
        
        {/* Platzhalter für Add-Button */}
        {isDM && (
          <>
            {days.length > 0 && <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />}
            <div style={{ width: `${ADD_BTN_WIDTH}px` }} className="flex-shrink-0" />
          </>
        )}
        
        {/* Platzhalter für rechten Abschluss */}
        <div style={{ width: '32px' }} className="flex-shrink-0" />
      </div>

      {/* Zeile 2: Perlenkette */}
      <div className="flex items-center justify-center overflow-visible px-4">
        {/* Linker Abschluss */}
        <div className="flex items-center">
          <span className="text-amber-600/70 flex-shrink-0 mr-1" style={{ fontSize: '12px' }}>◈</span>
          <div className="h-px w-4 bg-gradient-to-r from-transparent to-amber-500/60 flex-shrink-0" />
        </div>

        {/* Rubin am Start (wenn currentDayId null ist) */}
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
                /* Rubin-Edelstein für aktiven Tag (Cursor) */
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
                /* Goldene Perle für andere Tage - klickbar für Tagebuch */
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

        {/* Neue Perle – nur DM */}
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

        {/* Rechter Abschluss */}
        <div className="flex items-center">
          <div className="h-px w-4 bg-gradient-to-l from-transparent to-amber-500/60 flex-shrink-0" />
          <span className="text-amber-600/70 flex-shrink-0 ml-1" style={{ fontSize: '12px' }}>◈</span>
        </div>
      </div>

      {/* Zeile 3: Symbole/Reaktionen */}
      <div className="flex items-center justify-center px-4 mt-1 relative" style={{ minHeight: '20px' }}>
        {/* Platzhalter für linken Abschluss */}
        <div style={{ width: '32px' }} className="flex-shrink-0" />
        
        {/* Platzhalter für Rubin am Start */}
        {currentDayId === null && days.length > 0 && (
          <>
            <div style={{ width: `${ITEM_WIDTH}px` }} className="flex-shrink-0" />
            <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />
          </>
        )}
        
        {days.map((day, i) => (
          <React.Fragment key={`sym-${day.id}`}>
            {i > 0 && <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />}
            <div 
              style={{ width: `${ITEM_WIDTH}px` }} 
              className="flex-shrink-0 flex flex-col items-center justify-start relative"
            >
              {/* Reaktions-Picker (nur wenn ausgewählt) */}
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
              
              {/* Reaktionen */}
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
        
        {/* Platzhalter für Add-Button */}
        {isDM && (
          <>
            {days.length > 0 && <div style={{ width: `${CONNECTOR_WIDTH}px` }} className="flex-shrink-0" />}
            <div style={{ width: `${ADD_BTN_WIDTH}px` }} className="flex-shrink-0" />
          </>
        )}
        
        {/* Platzhalter für rechten Abschluss */}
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

/* ─────────────────────────────────────────────
   Reise-Rollen Komponente
───────────────────────────────────────────── */
const REISE_ROLES = [
  { 
    id: 'anfuehrer', 
    name: 'Anführer', 
    Icon: Crown,
    color: 'text-yellow-600',
    description: 'Trifft Entscheidungen über Reiseweg, Rasten und Vorräte'
  },
  { 
    id: 'jaeger', 
    name: 'Jäger', 
    Icon: Target,
    color: 'text-green-600',
    description: 'Findet Nahrung in der Wildnis'
  },
  { 
    id: 'spaeher', 
    name: 'Späher', 
    Icon: Eye,
    color: 'text-blue-600',
    description: 'Hält Wache'
  },
  { 
    id: 'kundschafter', 
    name: 'Kundschafter', 
    Icon: Compass,
    color: 'text-purple-600',
    description: 'Schlägt das Lager auf, findet neue Wege'
  },
];

const ReiseRollen = ({ roles, onAssignRole, currentPlayerId, currentPlayerName, isDM, sessionData }) => {
  // Nur Spieler-Profile (keine DMs)
  const profiles = sessionData?.backendSession?.profiles || [];
  const playerProfiles = profiles.filter(p => p.role === 'player');
  
  // Finde das aktuelle Spielerprofil basierend auf dem Namen (zuverlässiger als ID)
  const currentPlayerProfile = !isDM 
    ? playerProfiles.find(p => p.ingameName === currentPlayerName)
    : null;
  const effectivePlayerId = currentPlayerProfile?.id || currentPlayerId;
  
  const getPlayerName = (odooUserId) => {
    if (!odooUserId) return null;
    const odooIdStr = String(odooUserId);
    const profile = playerProfiles.find(p => String(p.id) === odooIdStr);
    return profile?.ingameName || profile?.name || null;
  };

  // Rollen-Datenstruktur: { roleId: [odooUserId1, odooUserId2, ...] }
  const getAssignedPlayers = (roleId) => {
    const assigned = roles?.[roleId];
    if (!assigned) return [];
    // Unterstütze beide Formate: Array oder einzelner Wert (Rückwärtskompatibilität)
    const ids = Array.isArray(assigned) ? assigned.map(String) : [String(assigned)];
    // Filtere nur gültige Spieler (nicht DM)
    return ids.filter(id => getPlayerName(id) !== null);
  };

  const currentPlayerIdStr = effectivePlayerId ? String(effectivePlayerId) : '';

  const handleRoleClick = (roleId) => {
    if (isDM || !currentPlayerIdStr) return; // DM oder kein gültiger Spieler
    
    const assignedPlayers = getAssignedPlayers(roleId);
    const isAssignedToMe = assignedPlayers.includes(currentPlayerIdStr);
    
    if (isAssignedToMe) {
      // Spieler abmelden
      const newAssigned = assignedPlayers.filter(id => id !== currentPlayerIdStr);
      onAssignRole(roleId, newAssigned.length > 0 ? newAssigned : null);
    } else {
      // Spieler anmelden (mehrere erlaubt)
      onAssignRole(roleId, [...assignedPlayers, currentPlayerIdStr]);
    }
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {REISE_ROLES.map(role => {
        const assignedPlayers = getAssignedPlayers(role.id);
        const isAssignedToMe = !isDM && assignedPlayers.includes(currentPlayerIdStr);
        const hasAssignments = assignedPlayers.length > 0;
        
        return (
          <button
            key={role.id}
            onClick={() => handleRoleClick(role.id)}
            disabled={isDM || !currentPlayerIdStr}
            className={`
              relative p-3 rounded-lg border-2 transition-all duration-200 text-left
              ${isAssignedToMe 
                ? 'border-amber-500 bg-amber-100 shadow-md' 
                : hasAssignments 
                  ? 'border-amber-300 bg-amber-50/70 hover:border-amber-400'
                  : 'border-amber-200 bg-white/60 hover:border-amber-400 hover:bg-amber-50'
              }
              ${isDM || !currentPlayerIdStr ? 'cursor-default' : 'cursor-pointer'}
            `}
            title={role.description}
            data-testid={`role-${role.id}`}
          >
            {/* Icon */}
            <role.Icon className={`w-6 h-6 mb-1 ${role.color}`} />
            
            {/* Rollenname */}
            <div className="font-semibold text-amber-900 text-sm">{role.name}</div>
            
            {/* Zugewiesene Spieler */}
            {hasAssignments ? (
              <div className="text-xs mt-1 space-y-0.5">
                {assignedPlayers.map((odooUserId, i) => {
                  const playerName = getPlayerName(odooUserId);
                  const isMe = odooUserId === currentPlayerIdStr;
                  return (
                    <div key={i} className={`${isMe ? 'text-amber-700 font-medium' : 'text-amber-600'}`}>
                      {playerName}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-amber-400 mt-1 italic">Frei</div>
            )}
            
            {/* Eigene Zuweisung Indikator */}
            {isAssignedToMe && (
              <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500" />
            )}
          </button>
        );
      })}
    </div>
  );
};

/* ─────────────────────────────────────────────
   Reisende-Badges mit Erschöpfung
───────────────────────────────────────────── */
const ReisendeBadges = ({ roles, exhaustion, onChangeExhaustion, isDM, sessionData }) => {
  const profiles = sessionData?.backendSession?.profiles || [];
  
  // Nur Spieler-Profile (keine DMs)
  const playerProfiles = profiles.filter(p => p.role === 'player');
  
  const getPlayerName = (odooUserId) => {
    if (!odooUserId) return null;
    const odooIdStr = String(odooUserId);
    const profile = playerProfiles.find(p => String(p.id) === odooIdStr);
    return profile?.ingameName || profile?.name || null;
  };

  // Sammle alle Spieler mit einer Rolle (unterstützt Arrays)
  const travelers = [];
  for (const [roleId, assigned] of Object.entries(roles || {})) {
    if (!assigned) continue;
    const playerIds = Array.isArray(assigned) ? assigned.map(String) : [String(assigned)];
    const role = REISE_ROLES.find(r => r.id === roleId);
    
    for (const odooUserId of playerIds) {
      // Nur echte Spieler anzeigen (nicht DM)
      const playerName = getPlayerName(odooUserId);
      if (!playerName) continue; // Überspringe wenn kein Spieler-Profil gefunden
      
      // Prüfe ob Spieler schon in der Liste (kann mehrere Rollen haben)
      const existing = travelers.find(t => t.odooUserId === odooUserId);
      if (existing) {
        existing.roles.push(role);
      } else {
        travelers.push({
          odooUserId,
          playerName,
          roles: [role],
          exhaustionLevel: exhaustion?.[odooUserId] || 0,
        });
      }
    }
  }

  if (travelers.length === 0) {
    return (
      <div className="text-center py-4 text-amber-400 text-sm italic">
        Noch keine Reisenden in der Gemeinschaft
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {travelers.map(({ odooUserId, playerName, roles: playerRoles, exhaustionLevel }) => (
        <div
          key={odooUserId}
          className="flex items-center gap-3 px-4 py-1"
          data-testid={`traveler-badge-${odooUserId}`}
        >
          {/* Spielername mit fixer Breite für Ausrichtung */}
          <span className="font-medium text-amber-900 text-sm w-32 truncate">{playerName}</span>
          
          {/* Erschöpfungs-Anzeige */}
          <div className="flex items-center gap-1">
            {/* Minus Button (nur DM) */}
            {isDM && exhaustionLevel > 0 && (
              <button
                onClick={() => onChangeExhaustion(odooUserId, exhaustionLevel - 1)}
                className="w-5 h-5 rounded-full bg-amber-100 hover:bg-amber-200 flex items-center justify-center text-amber-600 transition-colors"
                title="Erschöpfung verringern"
              >
                <Minus className="w-3 h-3" />
              </button>
            )}
            
            {/* Fußabdrücke mit dynamischem Farbspektrum */}
            <div className="flex items-center gap-0.5" title={`Erschöpfung: ${exhaustionLevel}`}>
              {exhaustionLevel === 0 ? (
                <span className="text-xs text-amber-300 italic">Erholt</span>
              ) : (
                Array.from({ length: Math.min(exhaustionLevel, 15) }).map((_, i) => {
                  // Dynamisches Farbspektrum mit Übergängen innerhalb der Gruppen
                  // 1-4: Gelb (hell → dunkel), 5-7: Orange, 8-10: Rot, 11-13: Rot-Lila, 14-15: Lila
                  const getFootprintStyle = (index) => {
                    if (index < 4) {
                      // Gelb: #fbbf24 → #f59e0b → #d97706 → #b45309
                      const yellowShades = ['#fcd34d', '#fbbf24', '#f59e0b', '#d97706'];
                      return { color: yellowShades[index] };
                    } else if (index < 7) {
                      // Orange: #ea580c → #c2410c → #9a3412
                      const orangeShades = ['#fb923c', '#f97316', '#ea580c'];
                      return { color: orangeShades[index - 4] };
                    } else if (index < 10) {
                      // Rot: #dc2626 → #b91c1c → #991b1b
                      const redShades = ['#ef4444', '#dc2626', '#b91c1c'];
                      return { color: redShades[index - 7] };
                    } else if (index < 13) {
                      // Rot zu Lila: #881337 → #7e22ce → #6b21a8
                      const transitionShades = ['#9f1239', '#86198f', '#7e22ce'];
                      return { color: transitionShades[index - 10] };
                    } else {
                      // Dunkles Lila: #6b21a8 → #581c87 → #4c1d95
                      const purpleShades = ['#6b21a8', '#581c87', '#4c1d95'];
                      return { color: purpleShades[index - 13] || '#4c1d95' };
                    }
                  };
                  
                  return (
                    <Footprints 
                      key={i} 
                      className="w-4 h-4"
                      style={getFootprintStyle(i)}
                    />
                  );
                })
              )}
              {exhaustionLevel > 15 && (
                <span className="text-xs font-bold ml-1" style={{ color: '#4c1d95' }}>+{exhaustionLevel - 15}</span>
              )}
            </div>
            
            {/* Plus Button (nur DM) */}
            {isDM && (
              <button
                onClick={() => onChangeExhaustion(odooUserId, exhaustionLevel + 1)}
                className="w-5 h-5 rounded-full bg-amber-100 hover:bg-amber-200 flex items-center justify-center text-amber-600 transition-colors"
                title="Erschöpfung erhöhen"
              >
                <Plus className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

/* ─────────────────────────────────────────────
   Ereignisse-Komponente (mit Würfelsystem)
───────────────────────────────────────────── */
const GELAENDE_OPTIONEN = [
  { id: 'grenzland', name: 'Grenzland', type: 'bevorzugt' },
  { id: 'wildesland', name: 'Das Wilde Land', type: 'normal' },
  { id: 'dunklesland', name: 'Das Dunkle Land', type: 'benachteiligt' },
];

const Ereignisse = ({ ereignisse, onAddEreignis, onCompleteEreignis, isDM, currentDay }) => {
  // W6 State
  const [lastRoll, setLastRoll] = useState(null);
  const [isRolling, setIsRolling] = useState(false);

  // W12 State
  const [lastRollW12, setLastRollW12] = useState(null);
  const [secondRollW12, setSecondRollW12] = useState(null); // Zweiter Wurf für bevorzugt/benachteiligt
  const [lastRollType, setLastRollType] = useState('normal'); // Speichert den Wurf-Typ
  const [isRollingW12, setIsRollingW12] = useState(false);
  const [selectedGelaende, setSelectedGelaende] = useState('wildesland');
  
  // Ereignis-Box Sichtbarkeit
  const [showEreignisBox, setShowEreignisBox] = useState(false);

  // Ergebnistabelle W6: Welche Rolle muss handeln
  const getRollenErgebnis = (roll) => {
    if (roll <= 2) return { rolle: 'Kundschafter', aktion: 'Erkunden' };
    if (roll <= 4) return { rolle: 'Späher', aktion: 'Wahrnehmung' };
    return { rolle: 'Jäger', aktion: 'Jagen' };
  };

  // Ergebnistabelle W12 (0-11): Reiseereignis
  const getReiseEreignis = (roll) => {
    if (roll === 0) return 'Schreckliches Unglück';
    if (roll === 1) return 'Verzweifelung';
    if (roll <= 3) return 'Schlechte Entscheidung';
    if (roll <= 7) return 'Missgeschick';
    if (roll <= 9) return 'Abkürzung';
    if (roll === 10) return 'Zufallsbegegnung';
    return 'Erfreulicher Anblick';
  };

  // Beschreibungstexte für W12-Ergebnisse
  const getReiseBeschreibung = (roll) => {
    if (roll === 0) return {
      text: 'Etwas ist derart schlecht gelaufen, dass die Gemeinschaft sich müde dahinschleppt und das Ziel des Ereignisses Gefahr läuft, schweren Schaden zu erleiden. Die Jäger wurden verletzt, als die Beute sich als zu gefährlich herausstellte, die Kundschafter erlitten Schaden durch die bittere Kälte, ein Späher fiel beim Wachehalten aus einem Baum, und dergleichen.',
      zitat: '„Nur langsam kamen sie voran und mussten sich bald sehr anstrengen. Stellenweise war der Schnee brusthoch, und oft schien Boromir eher zu schwimmen oder mit seinen langen Armen zu graben als zu gehen."'
    };
    if (roll === 1) return {
      text: 'Die Gemeinschaft hatte das Unglück, in etwas schrecklich Quälendes hineinzugeraten, in eine Begebenheit, die höchstwahrscheinlich mit der Ausbreitung des Schattens zusammenhängt. Beispiele für solche Erfahrungen sind: Die Gemeinschaft geriet in ein verdorbenes Gebiet, entdeckte die grauenhaften Überreste von anderen Wanderern, die von Orks ermordet wurden, spürte die eisige Gegenwart eines bösen Geistes, musste einen Zug mächtiger Diener des Feindes mit ansehen, und dergleichen.',
      zitat: '„Die Sonne, ein blasses und wässriges Gelb, schimmerte durch den Nebelschleier gerade über den Westwall der Senke, in der sie lagen; im Norden, Süden und Osten war der Nebel jenseits dieses Waldes dicht, kalt und weiß. Die Luft war still, schwer und frostig."'
    }; // Verzweifelung
    if (roll <= 3) return {
      text: 'Das misslungene Ereignis brachte dem Ziel viel Leid oder Enttäuschung ein. Vielleicht konnte der Kundschafter den rechten Weg nicht finden und verlor Schlaf darüber, einen guten Pfad zu finden, der Jäger sorgte sich um knappe Vorräte, der Späher fürchtete ständig, die Gemeinschaft in Gefahr zu bringen, und dergleichen.',
      zitat: '„Ihr überlasst die Wahl einem schlechten Entscheider", sagte Aragorn. „Seit wir die Argonath passiert haben, waren meine Entscheidungen falsch."'
    }; // Schlechte Entscheidung
    if (roll <= 7) return {
      text: 'Irgendeine Widrigkeit hat dafür gesorgt, dass die Gemeinschaft langsamer wird oder sogar gänzlich anhalten muss, so dass das Ziel stärker unter den Folgen der Erschöpfung leidet. Dies kann alles Mögliche sein, angefangen von der falschen Reiseausrüstung oder mangelnden Vorräten, weswegen man fischen oder jagen muss, bis dahin, dass man einen längeren und schwierigeren Reiseweg einschlagen muss.',
      zitat: '„Ein Seil!", murmelte er. „Kein Seil! Und erst gestern Abend hast du dir gesagt: ‚Sam, wie ist es mit einem Stück Seil? Du wirst es brauchen, wenn du keins hast.\' Ja, ich werde es brauchen. Jetzt kann ich keins mehr beschaffen."'
    }; // Missgeschick
    if (roll <= 9) return {
      text: 'Gelingt dem Ziel der Wurf, so kommt die Gemeinschaft schneller voran. Beispielsweise entdeckte der Späher einen kürzeren Pfad, der Kundschafter hat den Weg schnell und effizient erkundet, oder eine ergiebige Jagd hat die Gemeinschaft nicht zum Anhalten gezwungen.',
      zitat: '„Wir könnten ein Viertel der Entfernung sparen, wenn wir von hier, wo wir stehen, schnurgerade zur Fähre laufen."'
    }; // Abkürzung
    if (roll === 10) return {
      text: 'Die Helden begegnen jemandem, der ihnen unter den gegebenen Umständen von Nutzen ist. Es könnte nicht mehr sein als eine glückliche Begegnung mit anderen Reisenden, oder freundliche Bewohner des bereisten Gebietes könnten die Gemeinschaft mit Nahrung, Wasser oder besonders guten Wegbeschreibungen versorgen. Doch kann der Spielleiter auch die Gelegenheit ergreifen und eine bedeutungsvollere Begebenheit erschaffen, in der ein wichtiger Charakter eine Rolle spielt, wie beispielsweise ein Gönner.',
      zitat: '„Aber das ist verhütet worden – weil ich an einem Frühlingsabend Thorin Eichenschild in Bree traf. Eine Zufallsbegegnung, wie wir in Mittelerde sagen."'
    }; // Zufallsbegegnung
    return {
      text: 'Der Spielleiter beschreibt, wie die Gemeinschaft Zeuge einer außergewöhnlichen Begebenheit wurde, die in Verbindung zu dem unterschwelligen Zauber von Mittelerde und ihren Bewohnern steht und diejenigen wieder ermutigen kann, die sie beobachten. Beispiele solcher Anblicke sind: Zeuge eines Vorbeizugs einer Gemeinschaft aus Wandernden Elben werden; einen Zusammenschluss aus Großen Adlern weit oben am Himmel fliegen sehen; die Gegenwart eines gutartigen Geistes auf einer Lichtung oder an einem Wasserfall spüren; zufällig einem der Weisen und Mächtigen begegnen und dergleichen.',
      zitat: '„Komm mit mir Frodo!", rief der Zwerg. „Du sollst nicht weitergehen, ohne Kheled-zâram gesehen zu haben."'
    }; // Erfreulicher Anblick
  };

  const rollW6 = () => {
    if (!isDM) return;
    setIsRolling(true);
    
    let count = 0;
    const interval = setInterval(() => {
      setLastRoll(Math.floor(Math.random() * 6) + 1);
      count++;
      if (count >= 8) {
        clearInterval(interval);
        const finalResult = Math.floor(Math.random() * 6) + 1;
        setLastRoll(finalResult);
        setIsRolling(false);
        
        onAddEreignis({
          id: Date.now().toString(),
          type: 'w6',
          result: finalResult,
          createdAt: new Date().toISOString()
        });
      }
    }, 80);
  };

  const rollW12 = () => {
    if (!isDM) return;
    setIsRollingW12(true);
    setSecondRollW12(null); // Reset zweiter Wurf
    
    const gelaende = GELAENDE_OPTIONEN.find(g => g.id === selectedGelaende);
    const rollType = gelaende?.type || 'normal';
    setLastRollType(rollType);
    
    let count = 0;
    const interval = setInterval(() => {
      setLastRollW12(Math.floor(Math.random() * 12)); // 0-11
      count++;
      if (count >= 8) {
        clearInterval(interval);
        
        let finalResult;
        let otherRoll = null;
        
        if (rollType === 'bevorzugt') {
          // Bevorzugt: 2 Würfe, nimm den höheren
          const roll1 = Math.floor(Math.random() * 12);
          const roll2 = Math.floor(Math.random() * 12);
          finalResult = Math.max(roll1, roll2);
          otherRoll = Math.min(roll1, roll2);
        } else if (rollType === 'benachteiligt') {
          // Benachteiligt: 2 Würfe, nimm den niedrigeren
          const roll1 = Math.floor(Math.random() * 12);
          const roll2 = Math.floor(Math.random() * 12);
          finalResult = Math.min(roll1, roll2);
          otherRoll = Math.max(roll1, roll2);
        } else {
          // Normal: 1 Wurf
          finalResult = Math.floor(Math.random() * 12);
        }
        
        setLastRollW12(finalResult);
        setSecondRollW12(otherRoll);
        setIsRollingW12(false);
        
        onAddEreignis({
          id: Date.now().toString(),
          type: 'w12',
          result: finalResult,
          secondRoll: otherRoll,
          gelaende: selectedGelaende,
          rollType: rollType,
          createdAt: new Date().toISOString()
        });
      }
    }, 80);
  };

  const rollenErgebnis = lastRoll ? getRollenErgebnis(lastRoll) : null;
  const reiseEreignis = lastRollW12 !== null ? getReiseEreignis(lastRollW12) : null;
  const reiseBeschreibung = lastRollW12 !== null ? getReiseBeschreibung(lastRollW12) : null;

  // Ereignis abschließen
  const handleCompleteEreignis = () => {
    if (!isDM || lastRollW12 === null || !reiseEreignis) return;
    
    const completedEvent = {
      id: Date.now().toString(),
      day: currentDay,
      ereignis: reiseEreignis,
      roll: lastRollW12,
      verantwortlich: rollenErgebnis?.rolle || null,
      w6Roll: lastRoll,
      createdAt: new Date().toISOString()
    };
    
    onCompleteEreignis(completedEvent);
    
    // Reset der Würfel und Box schließen
    setLastRollW12(null);
    setSecondRollW12(null);
    setLastRoll(null);
    setShowEreignisBox(false);
  };

  // Abgeschlossene Ereignisse (aus ereignisse-Array filtern)
  const completedEreignisse = (ereignisse || []).filter(e => e.day !== undefined);

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {/* Button zum Öffnen der Ereignis-Box (nur DM) */}
      {isDM && !showEreignisBox && (
        <div className="flex justify-center">
          <button
            onClick={() => setShowEreignisBox(true)}
            className="px-4 py-2 text-sm rounded-lg border border-amber-400 bg-amber-100 text-amber-700 
              hover:bg-amber-200 hover:border-amber-500 transition-colors font-medium flex items-center gap-2"
          >
            <Scroll className="w-4 h-4" />
            Neues Ereignis
          </button>
        </div>
      )}

      {/* Einheitlicher Rahmen für aktives Ereignis - nur sichtbar wenn geöffnet */}
      {showEreignisBox && (
        <div className="border-2 border-amber-300 rounded-xl bg-gradient-to-b from-amber-50/50 to-white/50 p-4 relative">
          {/* Schließen-Button */}
          <button
            onClick={() => {
              setShowEreignisBox(false);
              setLastRollW12(null);
              setSecondRollW12(null);
              setLastRoll(null);
            }}
            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-amber-100 hover:bg-amber-200 
              flex items-center justify-center text-amber-600 hover:text-amber-800 transition-colors"
            title="Schließen"
          >
            ×
          </button>
        {/* Würfel-Kästen nebeneinander */}
        <div className="flex justify-center gap-4 mb-4">
          {/* W6 Ergebnis-Box */}
          <div className="relative bg-amber-50/50 border border-amber-200 rounded-lg p-4 w-[200px]">
            {/* Kleiner Würfel-Button oben rechts (nur DM) */}
            {isDM && (
              <button
                onClick={rollW6}
                disabled={isRolling}
                className={`
                  absolute -top-2 -right-2 w-8 h-8 rounded border border-amber-400 bg-amber-100
                  flex items-center justify-center text-xs font-bold text-amber-700
                  hover:bg-amber-200 hover:border-amber-500
                  active:scale-95 transition-all shadow-sm
                  ${isRolling ? 'animate-pulse' : ''}
                `}
                title="W6 würfeln"
              >
                W6
              </button>
            )}

            {/* Wurf-Ergebnis */}
            <div className="mb-3">
              <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Wurf</h4>
              <div 
                className={`
                  w-10 h-10 flex items-center justify-center text-lg font-bold rounded border
                  border-amber-300 bg-white/80 text-amber-800
                  ${isRolling ? 'animate-bounce' : ''}
                `}
              >
                {lastRoll || '–'}
              </div>
            </div>

            {/* Rollen-Ergebnis */}
            <div>
              <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Verantwortlich</h4>
              {rollenErgebnis ? (
                <div className="px-3 py-2 rounded border border-amber-200 bg-white/60">
                  <div className="font-semibold text-amber-900">{rollenErgebnis.rolle}</div>
                  <div className="text-sm text-amber-600">{rollenErgebnis.aktion}</div>
                </div>
              ) : (
                <div className="px-3 py-2 rounded border border-amber-200 bg-white/60 text-amber-400 italic text-sm">
                  –
                </div>
              )}
            </div>
          </div>

          {/* W12 Ergebnis-Box (Reiseereignis) */}
          <div className="relative bg-amber-50/50 border border-amber-200 rounded-lg p-4 w-[200px]">
            {/* Kleiner Würfel-Button oben rechts (nur DM) */}
            {isDM && (
              <button
                onClick={rollW12}
                disabled={isRollingW12}
                className={`
                  absolute -top-2 -right-2 w-8 h-8 rounded border border-amber-400 bg-amber-100
                  flex items-center justify-center text-xs font-bold text-amber-700
                  hover:bg-amber-200 hover:border-amber-500
                  active:scale-95 transition-all shadow-sm
                  ${isRollingW12 ? 'animate-pulse' : ''}
                `}
                title="W12 würfeln (0-11)"
              >
                W12
              </button>
            )}

            {/* Gelände-Auswahl (nur DM) */}
            {isDM && (
              <div className="mb-3">
                <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Gelände</h4>
                <div className="flex flex-col gap-1">
                  {GELAENDE_OPTIONEN.map(opt => (
                    <label 
                      key={opt.id}
                      className={`
                        flex items-center gap-2 px-2 py-1 rounded cursor-pointer text-xs transition-colors
                        ${selectedGelaende === opt.id 
                          ? 'bg-amber-200 text-amber-900' 
                          : 'hover:bg-amber-100 text-amber-700'}
                      `}
                    >
                      <input
                        type="radio"
                        name="gelaende"
                        value={opt.id}
                        checked={selectedGelaende === opt.id}
                        onChange={(e) => setSelectedGelaende(e.target.value)}
                        className="accent-amber-600"
                      />
                      <span>{opt.name}</span>
                      <span className="text-amber-500 text-[10px]">
                        {opt.type === 'bevorzugt' && '(↑)'}
                        {opt.type === 'benachteiligt' && '(↓)'}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Gelände-Anzeige (Spieler) */}
            {!isDM && (
              <div className="mb-3">
                <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Gelände</h4>
                <div className="px-2 py-1 text-xs text-amber-700">
                  {GELAENDE_OPTIONEN.find(g => g.id === selectedGelaende)?.name || 'Das Wilde Land'}
                </div>
              </div>
            )}

            {/* Wurf-Ergebnis */}
            <div className="mb-3">
              <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Wurf</h4>
              <div className="flex items-center gap-2">
                {/* Hauptwurf (gewerteter Wurf) */}
                <div 
                  className={`
                    w-10 h-10 flex items-center justify-center text-lg font-bold rounded border
                    border-amber-300 bg-white/80 text-amber-800
                    ${isRollingW12 ? 'animate-bounce' : ''}
                  `}
                >
                  {lastRollW12 !== null ? lastRollW12 : '–'}
                </div>
                
                {/* Zweiter Wurf (nicht gewertet) - nur bei bevorzugt/benachteiligt */}
                {secondRollW12 !== null && lastRollType !== 'normal' && (
                  <div 
                    className="w-10 h-10 flex items-center justify-center text-lg font-bold rounded border
                      border-red-300 bg-red-50/50 text-red-500"
                    title="Nicht gewerteter Wurf"
                  >
                    {secondRollW12}
                  </div>
                )}
              </div>
            </div>

            {/* Ereignis-Ergebnis */}
            <div>
              <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Ereignis</h4>
              {reiseEreignis ? (
                <div className="px-3 py-2 rounded border border-amber-200 bg-white/60">
                  <div className="font-semibold text-amber-900 text-sm">{reiseEreignis}</div>
                </div>
              ) : (
                <div className="px-3 py-2 rounded border border-amber-200 bg-white/60 text-amber-400 italic text-sm">
                  –
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Beschreibungstext unterhalb der Würfel-Kästen */}
        {reiseBeschreibung && (reiseBeschreibung.text || reiseBeschreibung.zitat) && (
          <div className="bg-amber-50/30 border border-amber-100 rounded-lg p-4 mb-4">
            {reiseBeschreibung.text && (
              <p className="text-sm text-amber-700 leading-relaxed mb-3">
                {reiseBeschreibung.text}
              </p>
            )}
            {reiseBeschreibung.zitat && (
              <p className="text-sm text-amber-600 italic leading-relaxed border-l-2 border-amber-300 pl-3">
                {reiseBeschreibung.zitat}
              </p>
            )}
          </div>
        )}

        {/* Abschluss-Button (nur DM, nur wenn W12 gewürfelt) */}
        {isDM && reiseEreignis && (
          <div className="flex justify-center">
            <button
              onClick={handleCompleteEreignis}
              className="px-4 py-2 text-sm rounded-lg border border-green-400 bg-green-100 text-green-700 
                hover:bg-green-200 hover:border-green-500 transition-colors font-medium"
            >
              Ereignis abschließen (Tag {currentDay})
            </button>
          </div>
        )}
        </div>
      )}

      {/* Liste der abgeschlossenen Ereignisse */}
      {completedEreignisse.length > 0 && (
        <div className="border border-amber-200 rounded-lg bg-amber-50/30 p-3">
          <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2">Abgeschlossene Ereignisse</h4>
          <div className="space-y-1 max-h-[140px] overflow-y-auto">
            {completedEreignisse.map((e) => (
              <div key={e.id} className="text-sm text-amber-800 px-2 py-1 bg-white/50 rounded">
                <span className="font-medium">Tag {e.day}</span> – {e.ereignis}
                {e.verantwortlich && <span className="text-amber-500 text-xs ml-2">({e.verantwortlich})</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ─────────────────────────────────────────────
   Reisetagebuch-Komponente
───────────────────────────────────────────── */
const Reisetagebuch = ({ tagebuch, currentDayId, currentDayNumber, onSave, currentUserName }) => {
  const [localContent, setLocalContent] = useState('');
  const [hasChanges, setHasChanges] = useState(false);
  const prevDayIdRef = useRef(currentDayId);

  // Lade Inhalt wenn Tag wechselt
  useEffect(() => {
    if (currentDayId) {
      const dayEntry = tagebuch?.[currentDayId] || '';
      setLocalContent(dayEntry);
      setHasChanges(false);
    }
  }, [currentDayId, tagebuch]);

  // Speichere beim Tagwechsel
  useEffect(() => {
    if (prevDayIdRef.current && prevDayIdRef.current !== currentDayId && hasChanges) {
      // Speichere den alten Tag
      onSave(prevDayIdRef.current, localContent, currentUserName);
    }
    prevDayIdRef.current = currentDayId;
  }, [currentDayId]);

  const handleChange = (e) => {
    setLocalContent(e.target.value);
    setHasChanges(true);
  };

  const handleBlur = () => {
    if (hasChanges && currentDayId) {
      onSave(currentDayId, localContent, currentUserName);
      setHasChanges(false);
    }
  };

  if (!currentDayId) {
    return (
      <div className="text-center py-4 text-amber-400 text-sm italic">
        Wähle einen Tag, um das Tagebuch zu öffnen
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider">
          Tag {currentDayNumber}
        </h4>
        {hasChanges && (
          <span className="text-xs text-amber-500 italic">Ungespeichert</span>
        )}
      </div>
      <textarea
        value={localContent}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder="Schreibe hier die Ereignisse des Tages nieder..."
        className="w-full h-40 max-h-40 px-3 py-2 text-sm bg-white/80 border border-amber-200 rounded-lg 
          focus:outline-none focus:ring-2 focus:ring-amber-300 text-amber-900 placeholder-amber-300
          resize-none overflow-y-auto"
      />
    </div>
  );
};

/* ─────────────────────────────────────────────
   Reise-Hauptkomponente
───────────────────────────────────────────── */
const Reise = ({ sessionData, eventId, eventData, onArchived }) => {
  const sid = sessionData?.sessionId || sessionData?.id;
  const isDM = sessionData?.role === 'dm';
  // playerId aus dem sessionData (wird von SessionDiceRoller gesetzt)
  const currentPlayerId = sessionData?.playerId || sessionData?.odooUserId;
  const currentPlayerName = sessionData?.playerName || sessionData?.ingameName || sessionData?.name;

  const [status, setStatus]           = useState(eventData?.status || 'vorbereitung');
  const [eventName, setEventName]     = useState(eventData?.eventName || '');
  const [startPoint, setStartPoint]   = useState(eventData?.startPoint || '');
  const [destination, setDestination] = useState(eventData?.destination || '');
  const [days, setDays]               = useState(eventData?.days || []);
  const [currentDayId, setCurrentDayId] = useState(eventData?.currentDayId || null);
  const [roles, setRoles]             = useState(eventData?.roles || {});
  const [exhaustion, setExhaustion]   = useState(eventData?.exhaustion || {});
  const [ereignisse, setEreignisse]   = useState(eventData?.ereignisse || []);
  const [tagebuch, setTagebuch]       = useState(eventData?.tagebuch || {});
  const [reactions, setReactions]     = useState(eventData?.reactions || {}); // Reaktionen pro Tag
  const [selectedTagebuchDayId, setSelectedTagebuchDayId] = useState(null); // Separate State für Tagebuch
  const [editingName, setEditingName] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closingName, setClosingName] = useState('');
  const [saving, setSaving]           = useState(false);
  const nameInputRef = useRef(null);

  // SSE-Sync
  useEffect(() => {
    if (!sid) return;
    const es = DiceService.connectToSSE(sid, (evt) => {
      if (evt.type === 'event_updated' && evt.data?.id === eventId) {
        const d = evt.data;
        if (d.status      !== undefined) setStatus(d.status);
        if (d.eventName   !== undefined) setEventName(d.eventName);
        if (d.startPoint  !== undefined) setStartPoint(d.startPoint);
        if (d.destination !== undefined) setDestination(d.destination);
        if (d.days        !== undefined) setDays(d.days);
        if (d.currentDayId !== undefined) setCurrentDayId(d.currentDayId);
        if (d.roles       !== undefined) setRoles(d.roles);
        if (d.exhaustion  !== undefined) setExhaustion(d.exhaustion);
        if (d.ereignisse  !== undefined) setEreignisse(d.ereignisse);
        if (d.tagebuch    !== undefined) setTagebuch(d.tagebuch);
        if (d.reactions   !== undefined) setReactions(d.reactions);
      }
    }, () => {});
    return () => { if (es) es.close(); };
  }, [sid, eventId]);

  useEffect(() => {
    if (editingName && nameInputRef.current) nameInputRef.current.focus();
  }, [editingName]);

  const saveField = useCallback(async (fields) => {
    try {
      await fetch(`${API}/api/sessions/${sid}/events/${eventId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });
    } catch {
      toast({ title: 'Fehler', description: 'Änderung konnte nicht gespeichert werden.', variant: 'destructive' });
    }
  }, [sid, eventId]);

  const handleNameBlur = () => {
    setEditingName(false);
    saveField({ eventName: eventName.trim() });
  };

  const handleAddDay = () => {
    const newDay = { id: crypto.randomUUID(), number: days.length + 1 };
    const newDays = [...days, newDay];
    setDays(newDays);
    setCurrentDayId(newDay.id);
    saveField({ days: newDays, currentDayId: newDay.id });
  };

  const handleSelectDay = (id) => {
    setCurrentDayId(id);
    saveField({ currentDayId: id });
  };

  const handleSaveTagebuch = (dayId, content, userName) => {
    // Bei Konflikt: Inhalt mit Benutzername anhängen
    const existingContent = tagebuch[dayId] || '';
    let newContent = content;
    
    // Wenn sich der Inhalt geändert hat und bereits Inhalt existiert
    // und der neue Inhalt nicht mit dem existierenden übereinstimmt
    if (existingContent && content !== existingContent && !content.startsWith(existingContent)) {
      // Konflikt erkannt - füge den neuen Inhalt mit Benutzername hinzu
      const timestamp = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      newContent = existingContent + `\n\n[${userName || 'Unbekannt'} - ${timestamp}]\n${content.replace(existingContent, '').trim()}`;
    }
    
    const newTagebuch = { ...tagebuch, [dayId]: newContent };
    setTagebuch(newTagebuch);
    saveField({ tagebuch: newTagebuch });
  };

  const handleAddReaction = (dayId, reactionId) => {
    const dayReactions = reactions[dayId] || [];
    // Toggle: Wenn schon vorhanden, entfernen; sonst hinzufügen
    const newDayReactions = dayReactions.includes(reactionId)
      ? dayReactions.filter(r => r !== reactionId)
      : [...dayReactions, reactionId];
    
    const newReactions = { ...reactions, [dayId]: newDayReactions };
    setReactions(newReactions);
    saveField({ reactions: newReactions });
  };

  const handleAssignRole = (roleId, playerIds) => {
    // playerIds ist jetzt ein Array oder null
    const newRoles = { ...roles, [roleId]: playerIds };
    setRoles(newRoles);
    saveField({ roles: newRoles });
  };

  const handleChangeExhaustion = (playerId, newLevel) => {
    if (!isDM) return;
    const newExhaustion = { ...exhaustion, [playerId]: Math.max(0, newLevel) };
    setExhaustion(newExhaustion);
    saveField({ exhaustion: newExhaustion });
  };

  const handleAddEreignis = (newEreignis) => {
    if (!isDM) return;
    const updated = [...ereignisse, newEreignis];
    setEreignisse(updated);
    saveField({ ereignisse: updated });
  };

  const handleCompleteEreignis = (completedEvent) => {
    if (!isDM) return;
    const updated = [...ereignisse, completedEvent];
    setEreignisse(updated);
    saveField({ ereignisse: updated });
  };

  // Aktuellen Tag ermitteln (für Cursor/Ereignisse)
  const currentDayIndex = days.findIndex(d => d.id === currentDayId);
  const currentDayNumber = currentDayIndex >= 0 ? days[currentDayIndex].number : 0;

  // Tagebuch-Tag ermitteln (unabhängig vom Cursor)
  const tagebuchDayIndex = days.findIndex(d => d.id === selectedTagebuchDayId);
  const tagebuchDayNumber = tagebuchDayIndex >= 0 ? days[tagebuchDayIndex].number : null;

  const handleStart = async () => {
    if (!isDM || status !== 'vorbereitung') return;
    setSaving(true);
    try {
      await fetch(`${API}/api/sessions/${sid}/events/${eventId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'aktiv' }),
      });
      setStatus('aktiv');
    } catch {
      toast({ title: 'Fehler', description: 'Status konnte nicht geändert werden.', variant: 'destructive' });
    } finally { setSaving(false); }
  };

  const handleClose = async () => {
    if (!isDM) return;
    setSaving(true);
    const name = closingName.trim() || eventName.trim() || 'Unbenannte Reise';
    try {
      await fetch(`${API}/api/sessions/${sid}/events/${eventId}/archive`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventName: name }),
      });
      toast({ title: 'Reise abgeschlossen', description: `"${name}" wurde archiviert.` });
      setShowCloseModal(false);
      if (onArchived) onArchived();
    } catch {
      toast({ title: 'Fehler', description: 'Konnte nicht archiviert werden.', variant: 'destructive' });
    } finally { setSaving(false); }
  };

  const displayName = eventName.trim() || 'Reise';

  return (
    <div className="w-full">
      <div className="mx-4 mt-4 rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50 shadow-lg">

        {/* ── Ampel & Titel ── */}
        <div className="flex flex-col items-center pt-6 pb-2 px-4">
          <div className="text-emerald-500/60 text-xs tracking-[0.35em] font-light mb-0.5">✦ ᚱ ᛖ ᛁ ᛊ ᛖ ✦</div>

          {editingName ? (
            <input ref={nameInputRef} value={eventName}
              onChange={e => setEventName(e.target.value)}
              onBlur={handleNameBlur}
              onKeyDown={e => { if (e.key === 'Enter') handleNameBlur(); if (e.key === 'Escape') { setEventName(eventData?.eventName || ''); setEditingName(false); } }}
              placeholder="Reise"
              className="text-2xl font-bold text-amber-900 bg-transparent border-b-2 border-amber-400 outline-none text-center w-48"
              data-testid="reise-name-input"
            />
          ) : (
            <h2
              onClick={isDM ? () => setEditingName(true) : undefined}
              title={isDM ? 'Klicken zum Bearbeiten' : ''}
              className={`text-2xl font-bold text-amber-900 leading-tight ${isDM ? 'cursor-pointer hover:text-amber-600 border-b border-transparent hover:border-amber-400 transition-colors' : ''}`}
              data-testid="reise-title"
            >{displayName}</h2>
          )}

          <div className="flex items-center gap-1 mt-0.5 text-emerald-400/50 text-[10px] tracking-widest">
            <span>◈</span><span className="w-12 border-t border-emerald-300/60 inline-block" /><span>◆</span><span className="w-12 border-t border-emerald-300/60 inline-block" /><span>◈</span>
          </div>

          {/* Ampel */}
          <div className="flex items-center justify-center gap-0 mt-3 mb-1">
            <span className="text-emerald-300/70 text-xs mr-3 tracking-widest">✧</span>
            <div title="In Vorbereitung"
              className={`w-4 h-4 rounded-full border-2 transition-all duration-300 cursor-default ${status === 'vorbereitung' ? 'bg-yellow-400 border-yellow-600 shadow-[0_0_8px_2px_rgba(234,179,8,0.5)] scale-125' : 'bg-amber-100/60 border-amber-300/50'}`}
            />
            <div className="w-10 border-t border-amber-300/50 mx-1" />
            <button onClick={handleStart} disabled={!isDM || status !== 'vorbereitung' || saving}
              title={isDM ? 'Reise eröffnen' : ''}
              className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${status === 'aktiv' ? 'bg-green-500 border-green-700 shadow-[0_0_8px_2px_rgba(34,197,94,0.5)] scale-125' : 'bg-amber-100/60 border-amber-300/50'} ${isDM && status === 'vorbereitung' ? 'cursor-pointer hover:scale-110' : 'cursor-default'}`}
            />
            <div className="w-10 border-t border-amber-300/50 mx-1" />
            <button onClick={isDM && status === 'aktiv' ? () => { setClosingName(displayName); setShowCloseModal(true); } : undefined}
              disabled={!isDM || status !== 'aktiv'}
              title={isDM ? 'Reise beenden' : ''}
              className={`w-4 h-4 rounded-full border-2 transition-all duration-300 focus:outline-none ${showCloseModal ? 'bg-red-500 border-red-700 shadow-[0_0_8px_2px_rgba(239,68,68,0.5)] scale-125' : 'bg-amber-100/60 border-amber-300/50'} ${isDM && status === 'aktiv' ? 'cursor-pointer hover:bg-red-200 hover:border-red-400' : 'cursor-default'}`}
            />
            <span className="text-emerald-300/70 text-xs ml-3 tracking-widest">✧</span>
          </div>
          <div className="mt-1 mb-1 text-xs text-amber-500/80 tracking-wide">
            {status === 'vorbereitung' && 'In Vorbereitung'}
            {status === 'aktiv' && 'Reise läuft'}
            {status === 'archiviert' && 'Abgeschlossen'}
          </div>
        </div>

        {/* ── Perlenkette ── */}
        {(status === 'aktiv' || isDM) && (
          <div className="border-t border-amber-200/40 bg-gradient-to-b from-amber-50/80 to-yellow-50/60 px-4">
            <PearlChain
              days={days}
              currentDayId={currentDayId}
              onSelectDay={handleSelectDay}
              onAddDay={handleAddDay}
              isDM={isDM}
              selectedTagebuchDayId={selectedTagebuchDayId}
              onSelectTagebuchDay={setSelectedTagebuchDayId}
              reactions={reactions}
              onAddReaction={handleAddReaction}
            />
          </div>
        )}

        {/* ── Inhalt ── */}
        {status === 'vorbereitung' && !isDM ? (
          <div className="text-center py-14 select-none border-t border-amber-200/60">
            <div className="text-emerald-400/70 text-2xl mb-3 tracking-[0.5em]">✦ ◈ ✦</div>
            <p className="text-amber-700 font-semibold text-base italic">Die Reise beginnt bald...</p>
            <div className="text-emerald-400/50 text-xs mt-2 tracking-widest">ᚹ ᚨ ᚱ ᛏ ᛖ</div>
          </div>
        ) : (
          <div className="border-t border-amber-200/60 px-6 py-6 space-y-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-amber-700 uppercase tracking-wider">Ausgangspunkt</label>
              {isDM ? (
                <input type="text" value={startPoint} onChange={e => setStartPoint(e.target.value)}
                  onBlur={() => saveField({ startPoint: startPoint.trim() })}
                  placeholder="Wo beginnt die Reise?"
                  className="w-full max-w-sm px-3 py-2 text-sm bg-white/80 border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 text-amber-900 placeholder-amber-300"
                  data-testid="reise-startpoint-input" />
              ) : (
                <p className="text-sm text-amber-800 px-3 py-2 bg-white/50 rounded-lg border border-amber-100 min-h-[2.25rem] max-w-sm">
                  {startPoint || <span className="text-amber-300 italic">Noch nicht festgelegt</span>}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-amber-700 uppercase tracking-wider">Ziel</label>
              {isDM ? (
                <input type="text" value={destination} onChange={e => setDestination(e.target.value)}
                  onBlur={() => saveField({ destination: destination.trim() })}
                  placeholder="Wohin führt die Reise?"
                  className="w-full max-w-sm px-3 py-2 text-sm bg-white/80 border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 text-amber-900 placeholder-amber-300"
                  data-testid="reise-destination-input" />
              ) : (
                <p className="text-sm text-amber-800 px-3 py-2 bg-white/50 rounded-lg border border-amber-100 min-h-[2.25rem] max-w-sm">
                  {destination || <span className="text-amber-300 italic">Noch nicht festgelegt</span>}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ── Reiserollen ── */}
        {(status === 'aktiv' || (status === 'vorbereitung' && isDM)) && (
          <div className="border-t border-amber-200/60 px-6 py-6">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-amber-600/70 text-sm">◈</span>
              <h3 className="text-sm font-semibold text-amber-800 uppercase tracking-wider">Reisegemeinschaft</h3>
              <span className="text-amber-600/70 text-sm">◈</span>
            </div>
            <ReiseRollen
              roles={roles}
              onAssignRole={handleAssignRole}
              currentPlayerId={currentPlayerId}
              currentPlayerName={currentPlayerName}
              isDM={isDM}
              sessionData={sessionData}
            />
            {!isDM && (
              <p className="text-xs text-amber-500 mt-3 italic">
                Klicke auf eine freie Rolle, um sie zu übernehmen. Klicke erneut, um dich abzumelden.
              </p>
            )}
          </div>
        )}

        {/* ── Ereignisse & Reisetagebuch ── */}
        {(status === 'aktiv' || (status === 'vorbereitung' && isDM)) && (
          <div className="border-t border-amber-200/60 px-6 py-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Ereignisse */}
              <div>
                <div className="flex items-center gap-2 mb-4 justify-center">
                  <Scroll className="w-4 h-4 text-amber-500" />
                  <h3 className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Ereignisse</h3>
                  <Scroll className="w-4 h-4 text-amber-500" />
                </div>
                <Ereignisse
                  ereignisse={ereignisse}
                  onAddEreignis={handleAddEreignis}
                  onCompleteEreignis={handleCompleteEreignis}
                  isDM={isDM}
                  currentDay={currentDayNumber}
                />
              </div>

              {/* Reisetagebuch */}
              <div>
                <div className="flex items-center gap-2 mb-4 justify-center">
                  <BookOpen className="w-4 h-4 text-amber-500" />
                  <h3 className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Reisetagebuch</h3>
                  <BookOpen className="w-4 h-4 text-amber-500" />
                </div>
                <div className="border border-amber-200 rounded-lg bg-amber-50/30 p-4 max-w-md mx-auto">
                  <Reisetagebuch
                    tagebuch={tagebuch}
                    currentDayId={selectedTagebuchDayId}
                    currentDayNumber={tagebuchDayNumber}
                    onSave={handleSaveTagebuch}
                    currentUserName={currentPlayerName}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Erschöpfung ── */}
        {(status === 'aktiv' || (status === 'vorbereitung' && isDM)) && Object.values(roles || {}).some(v => v) && (
          <div className="border-t border-amber-200/60 px-6 py-5">
            <div className="flex items-center gap-2 mb-4 justify-center">
              <Footprints className="w-4 h-4 text-amber-500" />
              <h3 className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Erschöpfung</h3>
              <Footprints className="w-4 h-4 text-amber-500" />
            </div>
            <ReisendeBadges
              roles={roles}
              exhaustion={exhaustion}
              onChangeExhaustion={handleChangeExhaustion}
              isDM={isDM}
              sessionData={sessionData}
            />
          </div>
        )}
      </div>

      {/* ── Abschluss-Modal ── */}
      {showCloseModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-lg font-bold text-amber-900 mb-1">Reise abschließen</h3>
            <p className="text-sm text-amber-700 mb-4">Name für die Historie:</p>
            <input type="text" value={closingName} onChange={e => setClosingName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleClose()}
              placeholder="z.B. Reise nach Mordor"
              className="w-full border border-amber-300 rounded px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-amber-400"
              autoFocus data-testid="reise-close-name-input" />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowCloseModal(false)}
                className="px-4 py-2 text-sm rounded border border-amber-300 text-amber-700 hover:bg-amber-100">Abbrechen</button>
              <button onClick={handleClose} disabled={saving}
                className="px-4 py-2 text-sm rounded bg-red-600 text-white hover:bg-red-700 font-semibold"
                data-testid="reise-close-confirm-btn">
                {saving ? 'Speichern...' : 'Abschließen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reise;
