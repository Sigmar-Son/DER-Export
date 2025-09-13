import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Separator } from './ui/separator';
import { Dice6, Users, Zap, Shield, AlertTriangle, Target, ScrollText } from 'lucide-react';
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
  const [activeTab, setActiveTab] = useState('logbook'); // default to logbook

  const loadHistory = async () => {
    if (!sessionData?.sessionId) return;
    setIsLoadingHistory(true);
    try {
      const historyData = await DiceService.getDiceHistory(sessionData.sessionId);
      setHistory(historyData);
    } catch (error) {
      toast({ title: 'Fehler', description: error.message, variant: 'destructive' });
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const loadCurrentResult = async () => {
    if (!sessionData?.sessionId) return;
    try {
      const latestResult = await DiceService.getLatestResult(sessionData.sessionId);
      setCurrentResult(latestResult);
      console.log('📋 Latest result loaded from backend:', latestResult);
    } catch (error) {
      console.error('Error loading latest result:', error);
    }
  };

  useEffect(() => {
    const initData = async () => {
      await loadHistory();
      await loadCurrentResult();
    };
    initData();

    let eventSource = null;
    if (sessionData?.sessionId) {
      eventSource = DiceService.connectToSSE(
        sessionData.sessionId,
        async (eventData) => {
          if (eventData.type === 'dice_roll') {
            try {
              await loadHistory();
              await loadCurrentResult();
            } catch (error) {
              console.error('❌ Error updating interface via SSE:', error);
            }
          } else if (eventData.type === 'user_joined') {
            if (sessionData?.backendSession) {
              try {
                const updatedSession = await SessionService.getSession(sessionData.sessionId);
                setSessionData((prev) => ({
                  ...prev,
                  backendSession: updatedSession,
                  _userJoinedTimestamp: Date.now(),
                }));
              } catch (error) {
                console.error('❌ Error updating active users:', error);
              }
            }
          } else if (eventData.type === 'logbook_update') {
            // no-op here, Logbook component handles fetching when opened
          }
        },
        (error) => {
          console.error('SSE connection error:', error);
        }
      );

      window.diceRollerCleanup = () => {
        if (eventSource) eventSource.close();
      };
    }

    return () => {
      if (eventSource) eventSource.close();
    };
  }, [sessionData?.sessionId]);

  // Dice chip render helper with warm parchment palette
  const renderDiceResult = (value, isIgnored, key = null) => {
    const baseClasses = 'inline-flex items-center justify-center min-w-[2rem] h-8 px-2 rounded border-2 font-bold text-sm';
    const colorClasses = isIgnored
      ? 'bg-stone-300 border-stone-500 text-stone-700 opacity-60'
      : 'bg-amber-100 border-amber-400 text-amber-900';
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
        rolledBy: sessionData?.role === 'dm' ? 'Dungeonmaster' : sessionData?.playerName || 'Unbekannt',
      };
      const result = await DiceService.rollDice(config, sessionData?.sessionId);
      toast({
        title: 'Gewürfelt!',
        description: `Endergebnis: ${result.total}${result.isCritical ? ' (Kritischer Treffer!)' : ''}`,
      });
    } catch (error) {
      toast({ title: 'Fehler beim Würfeln', description: error.message, variant: 'destructive' });
    } finally {
      setIsRolling(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-950 via-stone-900 to-red-950 flex">
      {/* Left Side - Tabs Content */}
      <div className="flex-1 p-6 pr-2">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-amber-200 mb-2 font-serif drop-shadow-lg">
            {sessionData?.partyName || 'Der Eine Ring - Würfeltool'}
          </h1>
        </div>

        {/* Active Users Display */}
        <ActiveUsers sessionData={sessionData} backendSession={sessionData?.backendSession} />

        {/* Tab Navigation */}
        <div className="mb-6">
          <div className="flex border-b border-amber-700/40">
            <button
              onClick={() => setActiveTab('logbook')}
              className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all ${
                activeTab === 'logbook'
                  ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/30'
                  : 'text-amber-300 hover:text-amber-200 hover:bg-amber-900/20'
              }`}
            >
              <ScrollText className="w-4 h-4" />
              Logbuch
            </button>
            {sessionData?.role === 'player' && (
              <button
                onClick={() => setActiveTab('character')}
                className={`flex items-center gap-2 px-4 py-3 font-semibold transition-all ${
                  activeTab === 'character'
                    ? 'text-amber-200 border-b-2 border-amber-400 bg-amber-900/30'
                    : 'text-amber-300 hover:text-amber-200 hover:bg-amber-900/20'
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
          {activeTab === 'logbook' && <Logbook sessionData={sessionData} />}
          {activeTab === 'character' && sessionData?.role === 'player' && (
            <CharacterSheet sessionData={sessionData} />
          )}
        </div>
      </div>

      {/* Right Side - Fixed Dice Tool */}
      <div className="w-96 bg-gradient-to-b from-amber-900/20 to-red-900/20 border-l border-amber-700/40 p-4 overflow-y-auto">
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
                  className="w-4 h-4 text-amber-600 bg-amber-50 border-amber-300 rounded focus:ring-amber-500"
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
                  className="w-4 h-4 text-amber-600 bg-amber-50 border-amber-300 rounded focus:ring-amber-500"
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
                  className="w-4 h-4 text-amber-600 bg-amber-50 border-amber-300 rounded focus:ring-amber-500"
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
                  className="w-4 h-4 text-amber-600 bg-amber-50 border-amber-300 rounded focus:ring-amber-500"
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
              className="w-full bg-red-700 hover:bg-red-800 text-white font-bold py-3 text-lg"
            >
              {isRolling ? 'Würfelt...' : 'Würfeln'}
            </Button>
          </CardContent>
        </Card>

        {/* Current Result */}
        {currentResult && (
          <Card className="mb-4 bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-xl">
            <CardHeader>
              <CardTitle className="text-amber-900 text-lg">Aktuelles Ergebnis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-left mb-4">
                <div className="text-5xl font-bold text-amber-900 mb-2">
                  {currentResult.total}
                </div>
                <div className="text-sm text-amber-700 mb-2">
                  Qualitätsstufe: {currentResult.qualityLevel}
                </div>
                <div className="text-xs text-amber-600">
                  {currentResult.rolledBy}
                </div>
              </div>

              {/* W12 Results */}
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-amber-800 mb-2">Heldenwürfel (W12)</h3>
                <div className="flex gap-2 justify-start">
                  {currentResult.w12Rolls.map((roll, idx) => {
                    let isIgnored = false;
                    if (currentResult.w12Ignored && currentResult.w12Ignored.length > 0) {
                      if (currentResult.w12Rolls.length === 2 && currentResult.w12Rolls[0] === currentResult.w12Rolls[1]) {
                        isIgnored = idx === 1;
                      } else {
                        isIgnored = currentResult.w12Ignored.includes(roll);
                      }
                    }
                    return renderDiceResult(roll, isIgnored, `w12-${idx}`);
                  })}
                </div>
              </div>

              {/* W6 Results */}
              <div>
                <h3 className="text-sm font-semibold text-amber-800 mb-2">Fähigkeitswürfel (W6)</h3>
                <div className="flex gap-2 justify-start flex-wrap">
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
        <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-xl">
          <CardHeader>
            <CardTitle className="text-amber-900 text-lg">Würfelhistorie</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingHistory ? (
              <div className="text-center text-amber-700 py-4">
                <div className="w-6 h-6 mx-auto mb-2 border-2 border-amber-700 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-sm">Lade Historie...</p>
              </div>
            ) : history.length > 0 ? (
              <div className="space-y-3">
                {history.map((result, idx) => (
                  <div key={`history-${idx}`} className="p-3 bg-amber-50 rounded-lg border border-amber-300">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-amber-800 font-semibold">{result.rolledBy}</span>
                      <span className="text-2xl font-bold text-amber-900">{result.total}</span>
                    </div>
                    <div className="text-xs text-amber-600">
                      Qualität: {result.qualityLevel}
                      {result.isCritical && <span className="ml-2 text-red-600 font-bold">Kritisch!</span>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-amber-600 py-8">
                <Dice6 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">Noch keine Würfe in dieser Session</p>
                <p className="text-xs opacity-75">Beginnen Sie Ihr Abenteuer...</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom-left marker for role */}
      <div className="fixed left-4 bottom-4 text-xs font-semibold text-amber-200 bg-amber-900/40 border border-amber-600/40 rounded px-2 py-1">
        {sessionData?.role === 'dm' ? 'DM Dicetool' : 'S Dicetool'}
      </div>
    </div>
  );
};

export default DiceRoller;