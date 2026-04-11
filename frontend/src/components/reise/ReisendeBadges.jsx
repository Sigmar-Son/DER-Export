import React from 'react';
import { Footprints, Plus, Minus } from 'lucide-react';
import { REISE_ROLES } from './ReiseRollen';

/**
 * ReisendeBadges - Exhaustion display for travelers
 * Shows footprint icons with color gradient based on exhaustion level
 */

const ReisendeBadges = ({ roles, exhaustion, onChangeExhaustion, isDM, sessionData, currentPlayerId }) => {
  const profiles = sessionData?.backendSession?.profiles || [];
  const playerProfiles = profiles.filter(p => p.role === 'player');
  
  const getPlayerName = (odooUserId) => {
    if (!odooUserId) return null;
    const odooIdStr = String(odooUserId);
    const profile = playerProfiles.find(p => String(p.id) === odooIdStr);
    return profile?.ingameName || profile?.name || null;
  };

  // Sammle alle Spieler mit einer Rolle
  const travelers = [];
  for (const [roleId, assigned] of Object.entries(roles || {})) {
    if (!assigned) continue;
    const playerIds = Array.isArray(assigned) ? assigned.map(String) : [String(assigned)];
    const role = REISE_ROLES.find(r => r.id === roleId);
    
    for (const odooUserId of playerIds) {
      const playerName = getPlayerName(odooUserId);
      if (!playerName) continue;
      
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

  // Aktueller Spieler ID als String
  const currentPlayerIdStr = currentPlayerId ? String(currentPlayerId) : '';

  // Dynamisches Farbspektrum für Erschöpfung
  const getFootprintStyle = (index) => {
    if (index < 4) {
      const yellowShades = ['#fcd34d', '#fbbf24', '#f59e0b', '#d97706'];
      return { color: yellowShades[index] };
    } else if (index < 7) {
      const orangeShades = ['#fb923c', '#f97316', '#ea580c'];
      return { color: orangeShades[index - 4] };
    } else if (index < 10) {
      const redShades = ['#ef4444', '#dc2626', '#b91c1c'];
      return { color: redShades[index - 7] };
    } else if (index < 13) {
      const transitionShades = ['#9f1239', '#86198f', '#7e22ce'];
      return { color: transitionShades[index - 10] };
    } else {
      const purpleShades = ['#6b21a8', '#581c87', '#4c1d95'];
      return { color: purpleShades[index - 13] || '#4c1d95' };
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {travelers.map(({ odooUserId, playerName, exhaustionLevel }) => {
        // Spieler kann seine eigene Erschöpfung ändern, DM kann alle ändern
        const isOwnPlayer = odooUserId === currentPlayerIdStr;
        const canEdit = isDM || isOwnPlayer;
        
        return (
          <div
            key={odooUserId}
            className={`flex items-center gap-3 px-4 py-1 ${isOwnPlayer && !isDM ? 'bg-amber-100/50 rounded-lg border border-amber-300/50' : ''}`}
            data-testid={`traveler-badge-${odooUserId}`}
          >
            <span className={`font-medium text-sm w-32 truncate ${isOwnPlayer ? 'text-amber-900 font-bold' : 'text-amber-900'}`}>
              {playerName} {isOwnPlayer && !isDM && <span className="text-xs text-amber-500">(Du)</span>}
            </span>
            
            <div className="flex items-center gap-1">
              {canEdit && exhaustionLevel > 0 && (
                <button
                  onClick={() => onChangeExhaustion(odooUserId, exhaustionLevel - 1)}
                  className="w-5 h-5 rounded-full bg-amber-100 hover:bg-amber-200 flex items-center justify-center text-amber-600 transition-colors"
                  title="Erschöpfung verringern"
                >
                  <Minus className="w-3 h-3" />
                </button>
              )}
              
              <div className="flex items-center gap-0.5" title={`Erschöpfung: ${exhaustionLevel}`}>
                {exhaustionLevel === 0 ? (
                  <span className="text-xs text-amber-300 italic">Erholt</span>
                ) : (
                  Array.from({ length: Math.min(exhaustionLevel, 15) }).map((_, i) => (
                    <Footprints 
                      key={i} 
                      className="w-4 h-4"
                      style={getFootprintStyle(i)}
                    />
                  ))
                )}
                {exhaustionLevel > 15 && (
                  <span className="text-xs font-bold ml-1" style={{ color: '#4c1d95' }}>+{exhaustionLevel - 15}</span>
                )}
              </div>
              
              {canEdit && (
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
        );
      })}
    </div>
  );
};

export default ReisendeBadges;
