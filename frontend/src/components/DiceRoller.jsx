import React, { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Checkbox } from './ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Separator } from './ui/separator';
import { Dice1, Dice6, Crown, Sword, Shield, Eye, Loader2, User } from 'lucide-react';
import { Badge } from './ui/badge';
import { DiceService } from '../services/diceService';
import { toast } from '../hooks/use-toast';

const DiceRoller = ({ onNavigate, sessionData }) => {
  const [numD6, setNumD6] = useState(2);
  const [isPreferred, setIsPreferred] = useState(false);
  const [isDisadvantaged, setIsDisadvantaged] = useState(false);
  const [isDesperate, setIsDesperate] = useState(false);
  const [isExhausted, setIsExhausted] = useState(false);
  const [currentResult, setCurrentResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [isRolling, setIsRolling] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [debugInfo, setDebugInfo] = useState([]);

  // Debug session data
  useEffect(() => {
    console.log("DiceRoller received sessionData:", sessionData);
  }, [sessionData]);

  // Historie beim Komponenten-Mount laden und Real-time Setup
  useEffect(() => {
    loadHistory();
    setupRealTimeSession();
    
    return () => {
      cleanupSession();
    };
  }, []);

  // Debug-Funktion
  const addDebugInfo = (message) => {
    const timestamp = new Date().toLocaleTimeString();
    setDebugInfo(prev => [...prev.slice(-4), `${timestamp}: ${message}`]);
    console.log(`🐛 DEBUG: ${message}`);
  };

  // Real-time Session Setup
  const setupRealTimeSession = () => {
    if (!sessionData?.sessionId) {
      addDebugInfo("❌ Keine Session ID - Real-time Setup übersprungen");
      return;
    }
    
    addDebugInfo(`🔄 Real-time Setup für Session: ${sessionData.sessionId}`);
    
    // User zur Session hinzufügen
    addUserToSession();
    
    // localStorage Events für Tab-übergreifende Kommunikation
    const handleStorageChange = (e) => {
      if (e.key && e.key.includes(sessionData.sessionId)) {
        addDebugInfo(`📨 Storage-Event: ${e.key}`);
        if (e.key.includes('session_')) {
          updateOnlineUsers();
        }
        if (e.key.includes('history_')) {
          loadHistory();
        }
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    
    // Polling für Updates
    const interval = setInterval(() => {
      updateOnlineUsers();
      loadHistory(); // Regelmäßige Historie-Updates
    }, 3000);
    
    // Cleanup-Funktion speichern
    window.diceRollerCleanup = () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
      removeUserFromSession();
    };
    
    addDebugInfo("✅ Real-time Setup abgeschlossen");
  };

  const cleanupSession = () => {
    addDebugInfo("🧹 Session-Cleanup");
    if (window.diceRollerCleanup) {
      window.diceRollerCleanup();
    }
  };

  const addUserToSession = () => {
    if (!sessionData) return;
    
    const sessionKey = `session_${sessionData.sessionId}`;
    const sessionUsers = JSON.parse(localStorage.getItem(sessionKey) || '[]');
    
    const currentUser = {
      id: `${sessionData.role}_${sessionData.dmName || sessionData.playerName}`,
      name: sessionData.dmName || sessionData.playerName,
      role: sessionData.role,
      culture: sessionData.culture,
      realName: sessionData.realName,
      lastSeen: Date.now(),
      timestamp: Date.now()
    };
    
    // User hinzufügen oder aktualisieren
    const existingIndex = sessionUsers.findIndex(u => u.id === currentUser.id);
    if (existingIndex >= 0) {
      sessionUsers[existingIndex] = currentUser;
      addDebugInfo(`🔄 User aktualisiert: ${currentUser.name}`);
    } else {
      sessionUsers.push(currentUser);
      addDebugInfo(`➕ User hinzugefügt: ${currentUser.name}`);
    }
    
    localStorage.setItem(sessionKey, JSON.stringify(sessionUsers));
  };

  const removeUserFromSession = () => {
    if (!sessionData) return;
    
    const sessionKey = `session_${sessionData.sessionId}`;
    const sessionUsers = JSON.parse(localStorage.getItem(sessionKey) || '[]');
    const currentUserId = `${sessionData.role}_${sessionData.dmName || sessionData.playerName}`;
    
    const updatedUsers = sessionUsers.filter(u => u.id !== currentUserId);
    localStorage.setItem(sessionKey, JSON.stringify(updatedUsers));
    addDebugInfo(`➖ User entfernt: ${sessionData.dmName || sessionData.playerName}`);
  };

  const updateOnlineUsers = () => {
    if (!sessionData?.sessionId) return;
    
    const sessionKey = `session_${sessionData.sessionId}`;
    const sessionUsers = JSON.parse(localStorage.getItem(sessionKey) || '[]');
    const currentUserId = `${sessionData.role}_${sessionData.dmName || sessionData.playerName}`;
    
    // Eigenen lastSeen aktualisieren
    const updatedUsers = sessionUsers.map(user => 
      user.id === currentUserId 
        ? { ...user, lastSeen: Date.now() }
        : user
    );
    
    // Aktive User filtern (letzte 15 Sekunden)
    const activeUsers = updatedUsers.filter(user => 
      Date.now() - user.lastSeen < 15000
    );
    
    localStorage.setItem(sessionKey, JSON.stringify(activeUsers));
    setOnlineUsers(activeUsers);
    
    if (activeUsers.length > 0) {
      addDebugInfo(`👥 Online Users: ${activeUsers.map(u => u.name).join(', ')}`);
    }
  };

  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const historyData = await DiceService.getDiceHistory();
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
      
      const result = await DiceService.rollDice(config);
      
      setCurrentResult(result);
      addDebugInfo(`🎲 Würfel geworfen: ${result.total} (${result.rolledBy})`);
      
      // Historie neu laden
      await loadHistory();
      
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

  const renderDiceResult = (value, isIgnored = false) => {
    const baseClasses = "inline-flex items-center justify-center w-8 h-8 rounded border-2 font-bold text-sm";
    const colorClasses = isIgnored 
      ? "bg-red-200 border-red-500 text-red-800" 
      : "bg-amber-100 border-amber-400 text-red-800";
    
    return (
      <span className={`${baseClasses} ${colorClasses}`}>
        {value}
      </span>
    );
  };

  const renderSortedDice = (allRolls, ignoredRolls, finalRolls, isDiceTypeW12 = false) => {
    // Bestimme welche Würfel ignoriert werden
    let processedIgnored = [...(ignoredRolls || [])];
    
    // NUR für Heldenwürfel (W12): Bei Duplikaten das rechte als ignoriert markieren
    if (isDiceTypeW12 && allRolls.length === 2 && allRolls[0] === allRolls[1]) {
      // Beide W12 haben den gleichen Wert, markiere das rechte als ignoriert
      processedIgnored = [allRolls[1]];
    }
    
    // Separiere berücksichtigte und nicht berücksichtigte
    const consideredRolls = [];
    const notConsideredRolls = [];
    
    allRolls.forEach((roll, index) => {
      if (processedIgnored.includes(roll) && processedIgnored.length > 0) {
        // Bei mehreren gleichen Werten: nur den entsprechenden Index ignorieren
        const ignoredCount = processedIgnored.filter(ignored => ignored === roll).length;
        const consideredCount = consideredRolls.filter(considered => considered === roll).length;
        
        if (consideredCount < (allRolls.filter(r => r === roll).length - ignoredCount)) {
          consideredRolls.push(roll);
        } else {
          notConsideredRolls.push(roll);
        }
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
    <div className="min-h-screen bg-gradient-to-b from-amber-900 via-red-900 to-amber-800 p-6">
      <div className="max-w-4xl mx-auto">
        {/* User Session Badge */}
        {sessionData && (
          <div className="flex justify-center mb-6">
            <Badge className="bg-amber-100/95 border-2 border-yellow-400 text-amber-900 px-6 py-3 text-sm backdrop-blur-sm shadow-2xl">
              <User className="w-4 h-4 mr-2" />
              <div className="flex flex-col items-center text-center">
                {sessionData.role === 'dm' ? (
                  <>
                    <span className="font-bold text-amber-900">Dungeonmaster</span>
                    <span className="text-xs text-amber-700">{sessionData.dmName}</span>
                  </>
                ) : (
                  <>
                    <span className="font-bold text-amber-900">{sessionData.playerName}</span>
                    <span className="text-xs text-amber-700">{sessionData.culture}</span>
                    <span className="text-xs text-amber-600">{sessionData.realName}</span>
                  </>
                )}
              </div>
            </Badge>
          </div>
        )}

        {/* Online Users Display */}
        {onlineUsers.length > 0 && (
          <div className="flex justify-center mb-6">
            <Card className="bg-green-100/80 border-2 border-green-400 shadow-lg">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-green-900 text-sm font-semibold">Online in Session {sessionData?.sessionId}:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {onlineUsers.map((user) => (
                    <Badge 
                      key={user.id} 
                      className={`${user.role === 'dm' 
                        ? 'bg-red-200 border-red-400 text-red-800' 
                        : 'bg-blue-200 border-blue-400 text-blue-800'
                      } text-xs`}
                    >
                      {user.role === 'dm' ? '👑' : '⚔️'} {user.name}
                    </Badge>
                  ))}
                </div>
                <div className="text-xs text-green-700 mt-2">
                  Letzte Aktualisierung: {new Date().toLocaleTimeString()}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Debug Panel */}
        {debugInfo.length > 0 && (
          <div className="flex justify-center mb-6">
            <Card className="bg-gray-100/80 border border-gray-400 shadow-lg max-w-2xl">
              <CardContent className="p-3">
                <div className="text-xs text-gray-700">
                  <div className="font-semibold mb-1">🐛 Debug Info:</div>
                  {debugInfo.map((info, idx) => (
                    <div key={idx} className="font-mono text-xs">{info}</div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}



        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-amber-200 mb-2 font-serif drop-shadow-lg">
            {sessionData?.partyName || "Der Eine Ring - Würfeltool"}
          </h1>
        </div>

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
                          const isIgnored = currentResult.w12Ignored && currentResult.w12Ignored.includes(roll);
                          return renderDiceResult(roll, isIgnored);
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
        
        {/* Tool Label */}
        <div className="fixed bottom-4 left-4 text-amber-200 text-sm opacity-70">
          Dicetool
        </div>
      </div>
    </div>
  );
};

export default DiceRoller;