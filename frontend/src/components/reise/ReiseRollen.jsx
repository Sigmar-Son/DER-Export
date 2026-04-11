import React from 'react';
import { Crown, Target, Eye, Compass } from 'lucide-react';

/**
 * ReiseRollen - Role assignment component for journey events
 * Allows players to assign themselves to roles (Anführer, Jäger, Späher, Kundschafter)
 */

export const REISE_ROLES = [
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
  const profiles = sessionData?.backendSession?.profiles || [];
  const playerProfiles = profiles.filter(p => p.role === 'player');
  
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

  const getAssignedPlayers = (roleId) => {
    const assigned = roles?.[roleId];
    if (!assigned) return [];
    const ids = Array.isArray(assigned) ? assigned.map(String) : [String(assigned)];
    return ids.filter(id => getPlayerName(id) !== null);
  };

  const currentPlayerIdStr = effectivePlayerId ? String(effectivePlayerId) : '';

  const handleRoleClick = (roleId) => {
    if (isDM || !currentPlayerIdStr) return;
    
    const assignedPlayers = getAssignedPlayers(roleId);
    const isAssignedToMe = assignedPlayers.includes(currentPlayerIdStr);
    
    if (isAssignedToMe) {
      const newAssigned = assignedPlayers.filter(id => id !== currentPlayerIdStr);
      onAssignRole(roleId, newAssigned.length > 0 ? newAssigned : null);
    } else {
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
            <role.Icon className={`w-6 h-6 mb-1 ${role.color}`} />
            <div className="font-semibold text-amber-900 text-sm">{role.name}</div>
            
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
            
            {isAssignedToMe && (
              <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500" />
            )}
          </button>
        );
      })}
    </div>
  );
};

export default ReiseRollen;
