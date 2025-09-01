import React, { useState, useEffect } from 'react';
import { Crown, Users } from 'lucide-react';

const ActiveUsers = ({ sessionData, backendSession }) => {
  const [activeUsers, setActiveUsers] = useState([]);

  useEffect(() => {
    if (backendSession && sessionData) {
      // Build active users list from backend session data + current user
      const users = [];
      
      // Add DM (always first, with golden frame)
      const dmProfile = backendSession.profiles?.find(p => p.role === 'dm');
      if (dmProfile) {
        users.push({
          id: dmProfile.id,
          role: 'dm',
          displayName: 'Dungeonmaster',
          subName: dmProfile.ingameName,
          isActive: sessionData.role === 'dm' // Mark as active if current user is DM
        });
      }
      
      // Add Players
      const playerProfiles = backendSession.profiles?.filter(p => p.role === 'player') || [];
      playerProfiles.forEach(profile => {
        users.push({
          id: profile.id,
          role: 'player',
          displayName: profile.ingameName,
          culture: profile.culture,
          realName: profile.realName,
          isActive: sessionData.role === 'player' && sessionData.playerName === profile.ingameName
        });
      });
      
      setActiveUsers(users);
      console.log("👥 Active users loaded:", users);
    }
  }, [backendSession, sessionData]);

  if (!activeUsers.length) {
    return null;
  }

  return (
    <div className="mb-6">
      <div className="bg-gradient-to-b from-amber-900/20 to-red-900/20 backdrop-blur-sm rounded-lg border border-amber-600/30 p-4">
        <h3 className="text-amber-200 text-sm font-semibold mb-3 flex items-center gap-2">
          <Users className="w-4 h-4" />
          Aktive Spieler ({activeUsers.length})
        </h3>
        
        <div className="flex flex-wrap gap-3">
          {activeUsers.map((user) => (
            <div
              key={user.id}
              className={`
                relative p-3 rounded-lg border-2 min-w-[140px] transition-all
                ${user.role === 'dm' 
                  ? 'bg-gradient-to-b from-yellow-100/95 to-amber-100/95 border-yellow-400 shadow-lg shadow-yellow-400/30' 
                  : 'bg-gradient-to-b from-amber-50/95 to-amber-100/90 border-amber-400/70 shadow-md shadow-amber-400/20'
                }
                ${user.isActive ? 'ring-2 ring-emerald-400 ring-opacity-60' : ''}
              `}
            >
              {/* DM Crown Icon */}
              {user.role === 'dm' && (
                <div className="absolute -top-2 -right-2 bg-yellow-400 rounded-full p-1 shadow-md">
                  <Crown className="w-3 h-3 text-yellow-800" />
                </div>
              )}
              
              {/* Active Indicator */}
              {user.isActive && (
                <div className="absolute -top-1 -left-1 w-3 h-3 bg-emerald-400 rounded-full animate-pulse shadow-sm"></div>
              )}
              
              <div className="text-center">
                {/* Main Display Name */}
                <div className={`
                  font-bold text-sm
                  ${user.role === 'dm' ? 'text-amber-900' : 'text-red-800'}
                `}>
                  {user.displayName}
                </div>
                
                {/* DM: Sub name */}
                {user.role === 'dm' && (
                  <div className="text-xs text-amber-700 mt-1 font-medium">
                    {user.subName}
                  </div>
                )}
                
                {/* Player: Culture and Real Name */}
                {user.role === 'player' && (
                  <>
                    {user.culture && (
                      <div className="text-xs text-red-600 mt-1 leading-tight font-medium">
                        {user.culture}
                      </div>
                    )}
                    {user.realName && (
                      <div className="text-xs text-amber-700 mt-1">
                        ({user.realName})
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ActiveUsers;