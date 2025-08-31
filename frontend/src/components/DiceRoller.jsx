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
  const [sharedCurrentResult, setSharedCurrentResult] = useState(null);

  // Debug session data
  useEffect(() => {
    console.log("DiceRoller received sessionData:", sessionData);
  }, [sessionData]);

  // Historie beim Komponenten-Mount laden und Real-time Setup
  useEffect(() => {
    loadHistory();
    setupRealTimeSharing();
    
    return () => {
      // Cleanup
      console.log("🧹 DiceRoller unmounting - cleaning up");
    };
  }, []);

  // Real-time Sharing Setup
  const setupRealTimeSharing = () => {
    if (!sessionData?.sessionId) {
      console.log("⚠️ No session ID - skipping real-time setup");
      return;
    }
    
    console.log("🔄 Setting up real-time sharing for session:", sessionData.sessionId);
    
    // Polling für shared current result
    const interval = setInterval(() => {
      loadSharedCurrentResult();
    }, 2000);
    
    return () => {
      console.log("🛑 Clearing real-time interval");
      clearInterval(interval);
    };
  };

  const loadSharedCurrentResult = () => {
    if (!sessionData?.sessionId) return;
    
    const currentResultKey = `current_result_${sessionData.sessionId}`;
    const storedResult = localStorage.getItem(currentResultKey);
    
    if (storedResult) {
      try {
        const parsedResult = JSON.parse(storedResult);
        const currentUserId = sessionData.role === 'dm' 
          ? `dm_${sessionData.dmName}` 
          : `player_${sessionData.playerName}`;
        
        // Nur anzeigen wenn es nicht das eigene Ergebnis ist
        if (parsedResult.userId !== currentUserId) {
          setSharedCurrentResult(parsedResult);
          console.log("🔄 Loaded shared result from:", parsedResult.rolledBy);
        }
      } catch (e) {
        console.error("❌ Error parsing shared result:", e);
      }
    }
  };

  const shareCurrentResult = (result) => {
    if (!sessionData?.sessionId) return;
    
    const currentResultKey = `current_result_${sessionData.sessionId}`;
    const currentUserId = sessionData.role === 'dm' 
      ? `dm_${sessionData.dmName}` 
      : `player_${sessionData.playerName}`;
    
    const sharedResult = {
      ...result,
      userId: currentUserId,
      sharedAt: Date.now(),
      sessionId: sessionData.sessionId
    };
    
    localStorage.setItem(currentResultKey, JSON.stringify(sharedResult));
    console.log("📤 Shared current result for other users");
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
      
      // Eigenes Ergebnis setzen
      setCurrentResult(result);
      
      // Shared current result zurücksetzen (eigenes hat Priorität)
      setSharedCurrentResult(null);
      
      // Ergebnis für andere User teilen
      shareCurrentResult(result);
      
      console.log("🎲 Dice rolled by:", result.rolledBy);
      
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
            {(currentResult || sharedCurrentResult) ? (
              <div className="space-y-4">
                {/* Own Result */}
                {currentResult && (
                  <div className="relative">
                    <div className="absolute top-2 right-2">
                      <Badge className="bg-green-200 border-green-400 text-green-800 text-xs">
                        Ihr Wurf
                      </Badge>
                    </div>
                    <div className={`p-8 rounded-lg border-2 ${getBackgroundColor(currentResult.w12Final)} relative`}>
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
                      {renderSortedDice(
                        currentResult.w12Rolls, 
                        currentResult.w12Ignored, 
                        [currentResult.w12Final],
                        true  // isDiceTypeW12 = true für Heldenwürfel
                      )}
                    </div>

                    {currentResult.d6Rolls.length > 0 && (
                      <div>
                        <h4 className="font-semibold text-red-800 mb-2">Erfolgswürfel (W6)</h4>
                        {renderSortedDice(
                          currentResult.d6Rolls, 
                          currentResult.d6Ignored, 
                          currentResult.d6Final,
                          false  // isDiceTypeW12 = false für Erfolgswürfel
                        )}
                      </div>
                    )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Shared Result from Other Users */}
                {sharedCurrentResult && (
                  <div className="relative">
                    <div className="absolute top-2 right-2">
                      <Badge className="bg-blue-200 border-blue-400 text-blue-800 text-xs">
                        Gefährte
                      </Badge>
                    </div>
                    <div className={`p-8 rounded-lg border-2 ${getBackgroundColor(sharedCurrentResult.w12Final)} relative opacity-90`}>
                      {/* User Info - Top Left */}
                      {sharedCurrentResult.rolledBy && (
                        <div className="absolute top-4 left-4 text-sm text-red-800 bg-amber-100/90 px-3 py-1 rounded-md border border-amber-300">
                          {sharedCurrentResult.rolledBy}
                        </div>
                      )}
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                        {/* Quality Level - Left */}
                        <div className="text-center">
                          <h3 className="font-bold text-red-800 mb-2">Qualitätsstufe</h3>
                          <div className="text-4xl font-bold text-red-700">
                            {sharedCurrentResult.qualityLevel}
                          </div>
                        </div>

                        {/* Final Result - Center */}
                        <div className="text-center">
                          <h3 className="font-bold text-red-800 mb-2">Endergebnis</h3>
                          <div className="text-5xl font-bold text-red-900 mb-2">
                            {sharedCurrentResult.total}
                          </div>
                          {sharedCurrentResult.isCritical && (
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
                              {sharedCurrentResult.w12Rolls.map((roll, idx) => {
                                const isIgnored = sharedCurrentResult.w12Ignored && sharedCurrentResult.w12Ignored.includes(roll);
                                return renderDiceResult(roll, isIgnored);
                              })}
                            </div>
                          </div>

                          {sharedCurrentResult.d6Rolls.length > 0 && (
                            <div>
                              <h4 className="font-semibold text-red-800 mb-2">Erfolgswürfel (W6)</h4>
                              <div className="flex flex-wrap items-center gap-2">
                                {sharedCurrentResult.d6Rolls.map((roll, idx) => {
                                  const isIgnored = sharedCurrentResult.d6Ignored && sharedCurrentResult.d6Ignored.includes(roll);
                                  return renderDiceResult(roll, isIgnored);
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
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