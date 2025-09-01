import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import DiceRoller from './DiceRoller';
import { SessionService } from '../services/sessionService';
import { toast } from '../hooks/use-toast';

const SessionDiceRoller = () => {
  const { sessionId } = useParams();
  const [searchParams] = useSearchParams();
  const [sessionData, setSessionData] = useState(null);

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

    if (sessionId && role) {
      const sessionDataObj = {
        sessionId,
        role,
        partyName: partyName || `Session ${sessionId}`
      };

      if (role === 'dm') {
        sessionDataObj.dmName = dmName || 'Dungeonmaster';
      } else {
        sessionDataObj.playerName = playerName || 'Spieler';
        sessionDataObj.culture = culture || '';
        sessionDataObj.realName = realName || '';
      }

      setSessionData(sessionDataObj);
      console.log("✅ Session Dice Roller - Final Session Data:", sessionDataObj);
    } else {
      console.log("❌ Missing required parameters:", { sessionId, role, playerName, dmName });
    }
  }, [sessionId, searchParams]);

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

  return <DiceRoller sessionData={sessionData} />;
};

export default SessionDiceRoller;