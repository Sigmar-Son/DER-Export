import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Separator } from './ui/separator';
import { Dice1, Dice6, Crown, Users, Zap, Shield, AlertTriangle, Target, ScrollText } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { DiceService } from '../services/diceService';
import { SessionService } from '../services/sessionService';
import ActiveUsers from './ActiveUsers';
import Logbook from './Logbook';
import CharacterSheet from './CharacterSheet';

const DiceRoller = ({ onNavigate, sessionData, setSessionData }) => {
  const [numD6, setNumD6] = useState(2);
  const [isPreferred, setIsPreferred] = useState(false);
  const [isDisadvantaged, setIsDisadvantaged] = useState(false);
  const [isDesperate, setIsDesperate] = useState(false);
  const [isExhausted, setIsExhausted] = useState(false);
  const [currentResult, setCurrentResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [isRolling, setIsRolling] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [activeTab, setActiveTab] = useState('dice'); // 'dice', 'logbook', or 'character'

  const loadHistory = async () => {
    if (!sessionData?.sessionId) {
      console.log("❌ No session ID available for loading history");
      return;
    }
    
    setIsLoadingHistory(true);
    try {
      const historyData = await DiceService.getDiceHistory(sessionData.sessionId);
      setHistory(historyData);
    } catch (error) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const loadCurrentResult = async () => {
    if (!sessionData?.sessionId) {
      console.log("❌ No session ID available for loading current result");
      return;
    }
    
    try {
      const latestResult = await DiceService.getLatestResult(sessionData.sessionId);
      setCurrentResult(latestResult);
      console.log("📋 Latest result loaded from backend:", latestResult);
    } catch (error) {
      console.error("Error loading latest result:", error);
      // Don't show toast for this error - it's not critical
    }
  };

  useEffect(() => {
    // Initial load: Both history and current result from backend
    const initData = async () => {
      await loadHistory();
      await loadCurrentResult();
    };
    initData();
    
    // Setup SSE for automatic interface updates when ANY user rolls dice
    let eventSource = null;
    if (sessionData?.sessionId) {
      console.log("🔗 Setting up SSE for interface updates:", sessionData.sessionId);
      
      eventSource = DiceService.connectToSSE(
        sessionData.sessionId,
        async (eventData) => {
          console.log("📡 SSE Event received:", eventData);
          
          if (eventData.type === 'dice_roll') {
            // ✅ Interface für ALLE User aktualisieren
            console.log("🔄 Auto-updating interface for all users after dice roll by:", eventData.data.rolledBy);
            
            try {
              await loadHistory();
              await loadCurrentResult();
              console.log("✅ Interface updated successfully via SSE");
            } catch (error) {
              console.error("❌ Error updating interface via SSE:", error);
            }
            
            // Optional: Toast für andere User (nicht für den Würfelnden selbst)
            const isOwnRoll = (sessionData?.role === 'dm' && eventData.data.rolledBy === 'Dungeonmaster') ||
                            (sessionData?.role === 'player' && eventData.data.rolledBy === sessionData?.playerName);
            
            if (!isOwnRoll) {
              toast({
                title: `${eventData.data.rolledBy} hat gewürfelt`,
                description: `Endergebnis: ${eventData.data.total}`,
                duration: 2000,
              });
            }
          } else if (eventData.type === 'user_joined') {
            // ✅ BUGFIX: User beigetreten - Active Users Badge aktualisieren
            console.log("👥 User joined session - reloading active users");
            
            // Trigger re-render of ActiveUsers component by updating sessionData
            if (sessionData?.backendSession) {
              try {
                const updatedSession = await SessionService.getSession(sessionData.sessionId);
                // Force ActiveUsers component to re-render with new data
                setSessionData(prev => ({
                  ...prev,
                  backendSession: updatedSession,
                  _userJoinedTimestamp: Date.now() // Force re-render trigger
                }));
                console.log("✅ Active users updated after user joined");
              } catch (error) {
                console.error("❌ Error updating active users:", error);
              }
            }
          } else if (eventData.type === 'logbook_update') {
            // ✅ Logbuch-Updates für alle User
            console.log("📚 Logbook update received:", eventData);
            
            // Toast notification for logbook updates (from other users)
            const isOwnUpdate = (sessionData?.role === 'dm' && eventData.data.authorRole === 'dm') ||
                               (sessionData?.role === 'player' && eventData.data.authorName === sessionData?.playerName);
            
            if (!isOwnUpdate && eventData.action === 'create') {
              toast({
                title: `${eventData.data.authorName} hat ins Logbuch geschrieben`,
                description: "Neuer Logbuch-Eintrag hinzugefügt",
                duration: 3000,
              });
            }
          } else if (eventData.type === 'connection') {
            console.log("✅ SSE connected:", eventData.message);
          } else if (eventData.type === 'ping') {
            // Keep-alive ping, do nothing
          }
        },
        (error) => {
          console.error("SSE connection error:", error);
          console.log("❌ SSE failed - no automatic interface updates");
        }
      );
      
      // Cleanup function
      window.diceRollerCleanup = () => {
        if (eventSource) {
          console.log("🔌 Closing SSE connection");
          eventSource.close();
        }
      };
    }
    
    console.log("🔗 Initial data load + SSE setup completed for session:", sessionData?.sessionId);
    
    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [sessionData?.sessionId]);

  const renderDiceResult = (value, isIgnored, key = null) => {
    const baseClasses = "inline-flex items-center justify-center min-w-[2rem] h-8 px-2 rounded border-2 font-bold text-sm";
    const colorClasses = isIgnored 
      ? "bg-red-200 border-red-500 text-red-800" 
      : "bg-amber-100 border-amber-400 text-red-800";
    
    return (
      <span key={key} className={`${baseClasses} ${colorClasses}`}>
        {value}
      </span>
    );
  };

  const handleRollDice = async () => {
    if (isRolling) return;

    setIsRolling(true);
    try {
      const config = {
        numD6,
        isPreferred,
        isDisadvantaged,
        isDesperate,
        isExhausted,
        rolledBy: sessionData?.role === 'dm' ? 'Dungeonmaster' : (sessionData?.playerName || 'Unbekannt')
      };

      const result = await DiceService.rollDice(config, sessionData?.sessionId);
      
      console.log("🎲 Würfel geworfen:", result.total, "von", result.rolledBy);
      
      // ✅ KEINE LOKALEN UPDATES - Alle User (inklusive würfelnder User) 
      // erhalten Updates NUR über SSE Event vom Backend
      console.log("⏳ Waiting for SSE update to refresh interface for all users...");
      
      toast({
        title: "Gewürfelt!",
        description: `Endergebnis: ${result.total}${result.isCritical ? ' (Kritischer Treffer!)' : ''}`,
      });
      
    } catch (error) {
      toast({
        title: "Fehler beim Würfeln",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsRolling(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-emerald-900 flex">
      {/* Left Side - Tabs Content */}
      <div className="flex-1 p-6 pr-2">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-amber-200 mb-2 font-serif drop-shadow-lg">
            {sessionData?.partyName || "Der Eine Ring - Würfeltool"}
          </h1>
        </div>

        {/* Active Users Display */}
        <ActiveUsers 
          sessionData={sessionData} 
          backendSession={sessionData?.backendSession} 
        />

        {/* Tab Navigation */}
        <div className="mb-6">
          <div className="flex border-b border-amber-600/30">
            <button
              onClick={() => setActiveTab('dice')}
              className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all ${
                activeTab === 'dice'
                  ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/20'
                  : 'text-amber-400 hover:text-amber-200 hover:bg-amber-900/10'
              }`}
            >
              <Dice1 className="w-4 h-4" />
              Konsole
            </button>
            <button
              onClick={() => setActiveTab('logbook')}
              className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all ${
                activeTab === 'logbook'
                  ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/20'
                  : 'text-amber-400 hover:text-amber-200 hover:bg-amber-900/10'
              }`}
            >
              <ScrollText className="w-4 h-4" />
              Logbuch
            </button>
            {/* Character Sheet Tab - Only for Players */}
            {sessionData?.role === 'player' && (
              <button
                onClick={() => setActiveTab('character')}
                className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all ${
                  activeTab === 'character'
                    ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/20'
                    : 'text-amber-400 hover:text-amber-200 hover:bg-amber-900/10'
                }`}
              >
                <Users className="w-4 h-4" />
                Charakterbogen
              </button>
            )}
          </div>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'logbook' && (
            <Logbook sessionData={sessionData} />
          )}
          {activeTab === 'character' && sessionData?.role === 'player' && (
            <div className="text-amber-200 text-center py-12">
              <Users className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <h2 className="text-2xl font-bold mb-2">Charakterbogen</h2>
              <p>Wird implementiert...</p>
            </div>
          )}
          {activeTab === 'dice' && (
            <div className="text-amber-200 text-center py-12">
              <Dice1 className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <h2 className="text-2xl font-bold mb-2">Würfel-Konsole</h2>
              <p className="mb-4">Das Würfeltool ist jetzt rechts fixiert ➡️</p>
              <p className="text-sm opacity-75">Nutzen Sie das Würfeltool rechts, um Ihre Würfe durchzuführen.</p>
            </div>
          )}
        </div>
      </div>

      {/* Right Side - Fixed Dice Tool */}
      <div className="w-96 bg-gradient-to-b from-amber-900/10 to-red-900/10 border-l border-amber-600/30 p-4 overflow-y-auto">
        {/* Dice Configuration */}
        <Card className="mb-4 bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-xl">
          <CardHeader>
            <CardTitle className="text-amber-900 text-lg">Würfelkonfiguration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="numD6" className="text-amber-800">Anzahl W6 (Fähigkeitswürfel)</Label>
              <Input
                id="numD6"
                type="number"
                min="1"
                max="6"
                value={numD6}
                onChange={(e) => setNumD6(parseInt(e.target.value) || 2)}
                className="bg-white border-amber-300 focus:border-amber-500 text-black"
              />
            </div>

            <Separator className="bg-amber-300" />

            <div className="space-y-3">
              <h3 className="text-amber-800 font-semibold">Würfelbedingungen</h3>
              
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="preferred"
                  checked={isPreferred}
                  onChange={(e) => {
                    setIsPreferred(e.target.checked);
                    if (e.target.checked) setIsDisadvantaged(false);
                  }}
                  className="w-4 h-4 text-amber-600 bg-gray-100 border-gray-300 rounded focus:ring-amber-500"
                />
                <Label htmlFor="preferred" className="text-amber-800 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-green-600" />
                  Bevorzugt (2 W12, besserer zählt)
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="disadvantaged"
                  checked={isDisadvantaged}
                  onChange={(e) => {
                    setIsDisadvantaged(e.target.checked);
                    if (e.target.checked) setIsPreferred(false);
                  }}
                  className="w-4 h-4 text-amber-600 bg-gray-100 border-gray-300 rounded focus:ring-amber-500"
                />
                <Label htmlFor="disadvantaged" className="text-amber-800 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-orange-600" />
                  Benachteiligt (2 W12, schlechterer zählt)
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="desperate"
                  checked={isDesperate}
                  onChange={(e) => setIsDesperate(e.target.checked)}
                  className="w-4 h-4 text-amber-600 bg-gray-100 border-gray-300 rounded focus:ring-amber-500"
                />
                <Label htmlFor="desperate" className="text-amber-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  Verzweifelt (6 = kritischer Fehler)
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="exhausted"
                  checked={isExhausted}
                  onChange={(e) => setIsExhausted(e.target.checked)}
                  className="w-4 h-4 text-amber-600 bg-gray-100 border-gray-300 rounded focus:ring-amber-500"
                />
                <Label htmlFor="exhausted" className="text-amber-800 flex items-center gap-2">
                  <Target className="w-4 h-4 text-gray-600" />
                  Erschöpft (1,2,3 ignoriert bei W6)
                </Label>
              </div>
            </div>

            <Button 
              onClick={handleRollDice}
              disabled={isRolling}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 text-lg"
            >
              {isRolling ? 'Würfelt...' : 'Würfeln'}
            </Button>
          </CardContent>
        </Card>

        {/* Current Result */}
        {currentResult && (
          <Card className="mb-4 bg-gradient-to-b from-red-100/95 to-red-50/90 border-2 border-red-400 shadow-xl">
            <CardHeader>
              <CardTitle className="text-red-900 text-lg">Aktuelles Ergebnis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center mb-4">
                <div className="text-5xl font-bold text-red-900 mb-2">
                  {currentResult.total}
                </div>
                <div className="text-sm text-red-700 mb-2">
                  Qualitätsstufe: {currentResult.qualityLevel}
                </div>
                <div className="text-xs text-red-600">
                  {currentResult.rolledBy}
                </div>
              </div>

              {/* W12 Results */}
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-red-800 mb-2">Heldenwürfel (W12)</h3>
                <div className="flex gap-2 justify-center">
                  {currentResult.w12Rolls.map((roll, idx) => {
                    // ✅ BUGFIX: Index-basierte Ignorierung für W12 
                    let isIgnored = false;
                    
                    if (currentResult.w12Ignored && currentResult.w12Ignored.length > 0) {
                      // Bei identischen W12-Werten: verwende Index statt Wert-Vergleich
                      if (currentResult.w12Rolls.length === 2 && currentResult.w12Rolls[0] === currentResult.w12Rolls[1]) {
                        // Identische Werte: das zweite (Index 1) ist ignoriert
                        isIgnored = (idx === 1);
                      } else {
                        // Verschiedene Werte: normale Ignorierung per Wert
                        isIgnored = currentResult.w12Ignored.includes(roll);
                      }
                    }
                    
                    return renderDiceResult(roll, isIgnored, `w12-${idx}`);
                  })}
                </div>
              </div>

              {/* W6 Results */}
              <div>
                <h3 className="text-sm font-semibold text-red-800 mb-2">Fähigkeitswürfel (W6)</h3>
                <div className="flex gap-2 justify-center flex-wrap">
                  {currentResult.d6Rolls.map((roll, idx) => {
                    const isIgnored = currentResult.d6Ignored && currentResult.d6Ignored.includes(roll);
                    return renderDiceResult(roll, isIgnored, `d6-${idx}`);
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* History */}
        <Card className="bg-gradient-to-b from-emerald-100/95 to-emerald-50/90 border-2 border-emerald-400 shadow-xl">
          <CardHeader>
            <CardTitle className="text-emerald-900 text-lg">Würfelhistorie</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingHistory ? (
              <div className="text-center text-emerald-700 py-4">
                <div className="w-6 h-6 mx-auto mb-2 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-sm">Lade Historie...</p>
              </div>
            ) : history.length > 0 ? (
              <div className="space-y-3">
                {history.map((result, idx) => (
                  <div key={`history-${idx}`} className="p-3 bg-emerald-50/50 rounded-lg border border-emerald-300">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-emerald-800 font-semibold">
                        {result.rolledBy}
                      </span>
                      <span className="text-2xl font-bold text-emerald-900">
                        {result.total}
                      </span>
                    </div>
                    <div className="text-xs text-emerald-600">
                      Qualität: {result.qualityLevel}
                      {result.isCritical && <span className="ml-2 text-red-600 font-bold">Kritisch!</span>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-emerald-600 py-8">
                <Dice6 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">Noch keine Würfe in dieser Session</p>
                <p className="text-xs opacity-75">Beginnen Sie Ihr Abenteuer...</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DiceRoller;