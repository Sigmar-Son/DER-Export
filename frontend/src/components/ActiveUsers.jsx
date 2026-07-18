import React, { useState, useEffect } from 'react';
import { Crown, Users } from 'lucide-react';
import { sseManager } from '../services/diceService';

const ActiveUsers = ({ sessionData, backendSession, onSelectPlayer }) => {
  const [activeUsers, setActiveUsers] = useState([]);
  const [onlineUserIds, setOnlineUserIds] = useState([]);

  // Initial load from backendSession
  useEffect(() => {
    if (backendSession) {
      setOnlineUserIds(backendSession.onlineUsers || []);
    }
  }, [backendSession]);

  // Build active users list based on online status
  useEffect(() => {
    if (backendSession && sessionData) {
      const users = [];
      const profiles = backendSession.profiles || [];
      
      profiles.forEach(profile => {
        // Bots are always shown as online
        const isBot = profile.isBot === true;
        if (!isBot && !onlineUserIds.includes(profile.id)) return;
        
        if (profile.role === 'dm') {
          users.push({
            id: profile.id,
            role: 'dm',
            displayName: 'Dungeonmaster',
            subName: profile.ingameName,
            isActive: sessionData.role === 'dm',
            isBot,
          });
        } else {
          users.push({
            id: profile.id,
            role: 'player',
            displayName: profile.ingameName,
            culture: profile.culture,
            realName: profile.realName,
            isActive: sessionData.role === 'player' && sessionData.playerName === profile.ingameName,
            isBot,
          });
        }
      });
      
      setActiveUsers(users);
    }
  }, [backendSession, sessionData, onlineUserIds]);

  // Listen for SSE updates for online users
  useEffect(() => {
    if (!sessionData?.sessionId) return;

    const unsubscribe = sseManager.subscribe(
      sessionData.sessionId,
      (event) => {
        if (event.type === 'online_users_updated' && event.data?.onlineUsers) {
          setOnlineUserIds(event.data.onlineUsers);
        }
      }
    );

    return () => unsubscribe();
  }, [sessionData?.sessionId]);

  if (!activeUsers.length) return null;

  const isDM = sessionData?.role === 'dm';

  return (
    <div className="mb-6">
      <div className="bg-gradient-to-b from-amber-900/20 to-red-900/20 backdrop-blur-sm rounded-lg border border-amber-600/30 p-4">
        <h3 className="text-amber-200 text-sm font-semibold mb-3 flex items-center gap-2">
          <Users className="w-4 h-4" />
          Aktive Spieler ({activeUsers.length})
        </h3>
        <div className="flex flex-wrap gap-3">
          {activeUsers.map((user) => {
            const clickable = isDM && user.role === 'player' && typeof onSelectPlayer === 'function';
            return (
              <div
                key={user.id}
                onClick={() => clickable && onSelectPlayer({ id: user.id, ingameName: user.displayName })}
                title={clickable ? `Als DM anzeigen: ${user.displayName}` : undefined}
                className={`
                  relative p-3 rounded-lg border-2 min-w-[140px] transition-all
                  ${user.role === 'dm' 
                    ? 'bg-gradient-to-b from-yellow-100/95 to-amber-100/95 border-yellow-400 shadow-lg shadow-yellow-400/30' 
                    : 'bg-gradient-to-b from-amber-50/95 to-amber-100/90 border-amber-400/70 shadow-md shadow-amber-400/20'}
                  ${user.isActive ? 'ring-2 ring-emerald-400 ring-opacity-60' : ''}
                  ${clickable ? 'cursor-pointer hover:scale-[1.02]' : ''}
                `}
              >
                {user.role === 'dm' && (
                  <div className="absolute -top-2 -right-2 bg-yellow-400 rounded-full p-1 shadow-md">
                    <Crown className="w-3 h-3 text-yellow-800" />
                  </div>
                )}
                {user.isActive && (
                  <div className="absolute -top-1 -left-1 w-3 h-3 bg-emerald-400 rounded-full animate-pulse shadow-sm"></div>
                )}
                {user.isBot && (
                  <div className="absolute -bottom-1 -right-1 bg-slate-500 text-white text-[8px] font-bold px-1 rounded shadow-sm">BOT</div>
                )}
                <div className="text-center">
                  <div className="font-bold text-sm text-black">{user.displayName}</div>
                  {user.role === 'dm' && (
                    <div className="text-xs text-black mt-1 font-normal">{user.subName}</div>
                  )}
                  {user.role === 'player' && (
                    <>
                      {user.culture && (
                        <div className="text-xs text-black mt-1 leading-tight font-normal">{user.culture}</div>
                      )}
                      {user.realName && (
                        <div className="text-xs text-black mt-1 font-normal">({user.realName})</div>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ActiveUsers;