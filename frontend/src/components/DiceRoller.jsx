import React, { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Checkbox } from './ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Separator } from './ui/separator';
import { Dice1, Dice6, Crown, Sword, Shield, Eye, Loader2, User, ScrollText } from 'lucide-react';

import { DiceService } from '../services/diceService';
import { SessionService } from '../services/sessionService';
import { toast } from '../hooks/use-toast';
import ActiveUsers from './ActiveUsers';
import Logbook from './Logbook';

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
  const [activeTab, setActiveTab] = useState('dice'); // 'dice' or 'logbook'


  // Debug session data
  useEffect(() => {
    console.log("DiceRoller received sessionData:", sessionData);
  }, [sessionData]);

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

  const handleRoll = async () => {
    setIsRolling(true);
    try {
      const config = {
        numD6,
        isPreferred,
        isDisadvantaged,
        isDesperate,
        isExhausted,
        rolledBy: sessionData?.role === 'dm' ? 'Dungeonmaster' : sessionData?.playerName || 'Unbekannt'
      };
      
      const result = await DiceService.rollDice(config, sessionData?.sessionId);
      
      console.log("🎲 Würfel geworfen:", result.total, "von", result.rolledBy);
      
      // ✅ KEINE LOKALEN UPDATES - Alle User (inklusive würfelnder User) 
      // erhalten Updates NUR über SSE Event vom Backend
      console.log("⏳ Waiting for SSE update to refresh interface for all users...");
      
      toast({
        title: "Würfelergebnis",
        description: `Endergebnis: ${result.total} ${result.isCritical ? '(Kritischer Treffer!)' : ''}`,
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

  const getBackgroundColor = (w12Result) => {
    if (isDesperate && w12Result === 0) return 'bg-red-200 border-red-400';
    if (w12Result === 11) return 'bg-amber-200 border-amber-400';
    return 'bg-amber-100 border-amber-300';
  };

  const renderDiceResult = (value, isIgnored = false, key = null) => {
    const baseClasses = "inline-flex items-center justify-center w-8 h-8 rounded border-2 font-bold text-sm";
    const colorClasses = isIgnored 
      ? "bg-red-200 border-red-500 text-red-800" 
      : "bg-amber-100 border-amber-400 text-red-800";
    
    return (
      <span key={key} className={`${baseClasses} ${colorClasses}`}>
        {value}
      </span>
    );
  };

  const renderSortedDice = (allRolls, ignoredRolls, finalRolls, isDiceTypeW12 = false) => {
    // Bestimme welche Würfel ignoriert werden
    let processedIgnored = [...(ignoredRolls || [])];
    
    // Separiere berücksichtigte und nicht berücksichtigte
    const consideredRolls = [];
    const notConsideredRolls = [];
    
    allRolls.forEach((roll, index) => {
      // ✅ BUGFIX: Index-basierte Ignorierung für W12 bei identischen Werten
      let isIgnored = false;
      
      if (isDiceTypeW12 && allRolls.length === 2 && allRolls[0] === allRolls[1]) {
        // Bei identischen W12-Werten: nur den ZWEITEN (Index 1) ignorieren
        isIgnored = (index === 1);
      } else if (processedIgnored.includes(roll) && processedIgnored.length > 0) {
        // Standard-Ignorierung für andere Fälle
        const ignoredCount = processedIgnored.filter(ignored => ignored === roll).length;
        const consideredCount = consideredRolls.filter(considered => considered === roll).length;
        
        if (consideredCount < (allRolls.filter(r => r === roll).length - ignoredCount)) {
          isIgnored = false;
        } else {
          isIgnored = true;
        }
      }
      
      if (isIgnored) {
        notConsideredRolls.push(roll);
      } else {
        consideredRolls.push(roll);
      }
    });
    
    // Sortiere beide Kategorien nach Größe (absteigend)
    const sortedConsidered = [...consideredRolls].sort((a, b) => b - a);
    const sortedNotConsidered = [...notConsideredRolls].sort((a, b) => b - a);
    
    return (
      <div className="flex gap-1 flex-wrap">
        {/* Berücksichtigte Würfel (links) */}
        {sortedConsidered.map((roll, idx) => 
          <span key={`considered-${idx}`}>
            {renderDiceResult(roll, false)}
          </span>
        )}
        {/* Nicht berücksichtigte Würfel (rechts) */}
        {sortedNotConsidered.map((roll, idx) => 
          <span key={`ignored-${idx}`}>
            {renderDiceResult(roll, true)}
          </span>
        )}
      </div>
    );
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
              Würfeln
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
        <div className="flex-1">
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
              <p>Das Würfeltool ist jetzt rechts fixiert ➡️</p>
            </div>
          )}
        </div>
      </div>

      {/* Right Side - Fixed Dice Tool */}
      <div className="w-96 bg-gradient-to-b from-amber-900/10 to-red-900/10 border-l border-amber-600/30 p-4 overflow-y-auto">
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Controls */}
          <Card className="bg-amber-100/90 border-2 border-yellow-400 backdrop-blur-sm shadow-2xl">
            <CardHeader>
              <CardTitle className="text-amber-900 flex items-center gap-2">
                <Dice6 className="w-5 h-5" />
                Würfelkonfiguration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="numD6" className="text-amber-900">Anzahl W6-Würfel (max. 12)</Label>
                <Input
                  id="numD6"
                  type="number"
                  min="0"
                  max="12"
                  value={numD6}
                  onChange={(e) => setNumD6(Math.max(0, Math.min(12, parseInt(e.target.value) || 0)))}
                  className="bg-amber-50 border-yellow-400 text-amber-900 mt-1"
                />
              </div>

              <Separator className="bg-yellow-400" />

              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="preferred"
                    checked={isPreferred}
                    onCheckedChange={(checked) => {
                      setIsPreferred(checked);
                      if (checked) setIsDisadvantaged(false);
                    }}
                    className="border-slate-400 data-[state=checked]:bg-amber-600 data-[state=checked]:border-amber-600"
                  />
                  <Label htmlFor="preferred" className="text-amber-900 flex items-center gap-2 cursor-pointer">
                    <Crown className="w-4 h-4 text-yellow-600" />
                    Bevorzugter Wurf
                  </Label>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="disadvantaged"
                    checked={isDisadvantaged}
                    onCheckedChange={(checked) => {
                      setIsDisadvantaged(checked);
                      if (checked) setIsPreferred(false);
                    }}
                    className="border-amber-400 data-[state=checked]:bg-red-600 data-[state=checked]:border-red-600"
                  />
                  <Label htmlFor="disadvantaged" className="text-amber-900 flex items-center gap-2 cursor-pointer">
                    <Shield className="w-4 h-4 text-red-600" />
                    Benachteiligter Wurf
                  </Label>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="desperate"
                    checked={isDesperate}
                    onCheckedChange={setIsDesperate}
                    className="border-amber-400 data-[state=checked]:bg-red-700 data-[state=checked]:border-red-700"
                  />
                  <Label htmlFor="desperate" className="text-amber-900 flex items-center gap-2 cursor-pointer">
                    <Sword className="w-4 h-4 text-red-600" />
                    Verzweifelt
                  </Label>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="exhausted"
                    checked={isExhausted}
                    onCheckedChange={setIsExhausted}
                    className="border-amber-400 data-[state=checked]:bg-amber-700 data-[state=checked]:border-amber-700"
                  />
                  <Label htmlFor="exhausted" className="text-amber-900 flex items-center gap-2 cursor-pointer">
                    <Eye className="w-4 h-4 text-amber-600" />
                    Erschöpft
                  </Label>
                </div>
              </div>

              <Button 
                onClick={handleRoll}
                disabled={isRolling}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 disabled:opacity-50 shadow-lg"
              >
                {isRolling ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Würfelt...
                  </>
                ) : (
                  <>
                    <Dice1 className="w-5 h-5 mr-2" />
                    Würfeln
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Results */}
          <Card className="lg:col-span-2 bg-amber-100/90 border-2 border-yellow-400 shadow-2xl overflow-hidden">
            {currentResult ? (
              <div className={`p-6 relative ${getBackgroundColor(currentResult.w12Final)}`}>
                {/* User Info - Top Left */}
                {currentResult.rolledBy && (
                  <div className="absolute top-4 left-4 text-sm text-red-800 bg-amber-100/90 px-3 py-1 rounded-md border border-amber-300">
                    {currentResult.rolledBy}
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                  {/* Quality Level - Left */}
                  <div className="text-center">
                    <h3 className="font-bold text-red-800 mb-2">Qualitätsstufe</h3>
                    <div className="text-4xl font-bold text-red-700">
                      {currentResult.qualityLevel}
                    </div>
                  </div>

                  {/* Final Result - Center */}
                  <div className="text-center">
                    <h3 className="font-bold text-red-800 mb-2">Endergebnis</h3>
                    <div className="text-5xl font-bold text-red-900 mb-2">
                      {currentResult.total}
                    </div>
                    {currentResult.isCritical && (
                      <div className="text-lg font-bold text-red-700 animate-pulse">
                        Kritischer Treffer!
                      </div>
                    )}
                  </div>

                  {/* Dice Details - Right */}
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-semibold text-red-800 mb-2">Heldenwürfel (W12)</h4>
                      <div className="flex flex-wrap items-center gap-2">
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

                    {currentResult.d6Rolls.length > 0 && (
                      <div>
                        <h4 className="font-semibold text-red-800 mb-2">Erfolgswürfel (W6)</h4>
                        <div className="flex flex-wrap items-center gap-2">
                          {currentResult.d6Rolls.map((roll, idx) => {
                            const isIgnored = currentResult.d6Ignored && currentResult.d6Ignored.includes(roll);
                            return renderDiceResult(roll, isIgnored);
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-12 text-center bg-gradient-to-br from-amber-100 via-amber-50 to-yellow-100">
                <div className="relative">
                  {/* Middle-earth decorative elements */}
                  <div className="absolute -top-4 -left-4 w-8 h-8 border-2 border-amber-400 rotate-45 opacity-30"></div>
                  <div className="absolute -top-4 -right-4 w-8 h-8 border-2 border-amber-400 rotate-45 opacity-30"></div>
                  <div className="absolute -bottom-4 -left-4 w-8 h-8 border-2 border-amber-400 rotate-45 opacity-30"></div>
                  <div className="absolute -bottom-4 -right-4 w-8 h-8 border-2 border-amber-400 rotate-45 opacity-30"></div>
                  
                  <Dice1 className="w-16 h-16 mx-auto mb-4 text-amber-600 opacity-70" />
                  <p className="text-amber-800 italic" style={{ fontFamily: '"Cinzel", serif' }}>
                    "Der Würfel ist bereit für Ihr Abenteuer..."
                  </p>
                </div>
              </div>
            )}
          </Card>

          {/* History */}
          {(history.length > 0 || isLoadingHistory) && (
            <Card className="lg:col-span-3 bg-amber-100/90 border-2 border-yellow-400 shadow-2xl">
              <CardHeader>
                <CardTitle className="text-amber-900 flex items-center gap-2">
                  Würfelhistorie
                  {isLoadingHistory && <Loader2 className="w-4 h-4 animate-spin" />}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoadingHistory ? (
                  <div className="flex justify-center items-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {history.map((result, idx) => (
                      <div key={result.id || idx} className={`p-3 rounded border ${getBackgroundColor(result.w12Final)} opacity-${100 - (idx * 20)}`}>
                        <div className="flex justify-between items-center text-sm">
                          <div>
                            <span className="font-semibold text-red-800">
                              {result.rolledBy || 'Dungeonmaster'}
                            </span>
                          </div>
                          <div className="flex gap-4 text-red-800">
                            <span>Endergebnis: <strong>{result.total}</strong></span>
                            <span>Qualität: <strong>{result.qualityLevel}</strong></span>
                            {result.isCritical && <span className="text-red-700 font-bold">Kritisch!</span>}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
        ) : (
          <Logbook sessionData={sessionData} />
        )}
        
        {/* Tool Label */}
        <div className="fixed bottom-4 left-4 text-amber-200 text-sm opacity-70">
          Dicetool
        </div>
      </div>
    </div>
  );
};

export default DiceRoller;