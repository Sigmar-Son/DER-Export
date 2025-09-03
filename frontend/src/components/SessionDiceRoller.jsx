import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import DiceRoller from './DiceRoller';
import { SessionService } from '../services/sessionService';

const SessionDiceRoller = () => {
  const { sessionId } = useParams();
  const [searchParams] = useSearchParams();
  const [sessionData, setSessionData] = useState(null);
  const [backendSession, setBackendSession] = useState(null);

  // Load backend session for accurate party name
  useEffect(() => {
    if (sessionId) {
      loadBackendSession();
    }
  }, [sessionId]);

  const loadBackendSession = async () => {
    try {
      const session = await SessionService.getSession(sessionId);
      setBackendSession(session);
      console.log("📂 Backend Session loaded:", session);
    } catch (error) {
      console.error("❌ Failed to load backend session, using URL fallback:", error);
      setBackendSession(null);
    }
  };

  useEffect(() => {
    // Extract user data from URL parameters
    const role = searchParams.get('role');
    const playerName = searchParams.get('playerName');
    const dmName = searchParams.get('dmName');
    const partyName = searchParams.get('partyName');
    const culture = searchParams.get('culture');
    const realName = searchParams.get('realName');

    console.log("🔍 DEBUG - URL Parameters:", {
      sessionId,
      role,
      playerName,
      dmName,
      partyName,
      culture,
      realName
    });
    
    console.log("🔍 DEBUG - Raw URL:", window.location.href);
    console.log("🔍 DEBUG - All searchParams:", Array.from(searchParams.entries()));

    if (sessionId && role) {
      const sessionDataObj = {
        sessionId,
        role,
        // ✅ PRIORITÄT: Backend partyName > URL partyName > Session ID
        partyName: backendSession?.partyName || partyName || `Session ${sessionId}`,
        backendSession // ✅ Include backend session for ActiveUsers component
      };

      if (role === 'dm') {
        sessionDataObj.dmName = backendSession?.dmName || dmName || 'Dungeonmaster';
      } else {
        sessionDataObj.playerName = playerName || 'Spieler';
        sessionDataObj.culture = culture || '';
        sessionDataObj.realName = realName || '';
      }

      setSessionData(sessionDataObj);
      console.log("✅ Session Dice Roller - Final Session Data:", sessionDataObj);
    } else {
      // Log why the condition failed
      console.error("❌ SessionDiceRoller condition failed:", {
        sessionId: sessionId ? "✅" : "❌ MISSING",
        role: role ? "✅" : "❌ MISSING"
      });
      
      // Set minimal sessionData to prevent infinite loading
      if (sessionId) {
        const fallbackSessionData = {
          sessionId,
          role: role || 'player',
          partyName: backendSession?.partyName || partyName || `Session ${sessionId}`,
          playerName: playerName || 'Spieler',
          dmName: backendSession?.dmName || dmName || 'Dungeonmaster',
          culture: culture || '',
          realName: realName || '',
          backendSession // ✅ Include backend session in fallback too
        };
        setSessionData(fallbackSessionData);
        console.log("⚠️ Using fallback session data:", fallbackSessionData);
      }
    }
  }, [sessionId, searchParams, backendSession]); // ✅ Include backendSession in dependencies

  console.log("SessionDiceRoller render - sessionData:", sessionData);

  if (!sessionData) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-amber-900 via-red-900 to-amber-800 p-6 flex items-center justify-center">
        <div className="text-amber-200 text-center">
          <div className="animate-spin w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p>Session wird geladen...</p>
        </div>
      </div>
    );
  }

  return <DiceRoller sessionData={sessionData} setSessionData={setSessionData} />;
};

export default SessionDiceRoller;