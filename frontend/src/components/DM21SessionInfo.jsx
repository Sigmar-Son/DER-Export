import React, { useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Link, ArrowLeft, Dice1, Download, Upload, RotateCcw } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { SessionService } from '../services/sessionService';

const DM21SessionInfo = ({ onNavigate, sessionData }) => {
  const fileInputRef = useRef(null);
  const [isImporting, setIsImporting] = useState(false);

  const handleBackToDM1 = () => {
    onNavigate('dm-session-manager');
  };

  const handleGoToParty = () => {
    // Navigate zur gemeinsamen Session-URL mit Backend-Session-ID
    window.location.href = `/session/${sessionData.id}?dmName=${encodeURIComponent(sessionData.dmName)}&role=dm&partyName=${encodeURIComponent(sessionData.partyName)}`;
  };

  const copyLinkToClipboard = async () => {
    const sessionLink = SessionService.generateSessionLink(sessionData.id);
    
    try {
      await navigator.clipboard.writeText(sessionLink);
      toast({
        title: 'Link kopiert!',
        description: 'Der Session-Link wurde in die Zwischenablage kopiert',
      });
    } catch (error) {
      toast({
        title: 'Fehler beim Kopieren',
        description: 'Link konnte nicht kopiert werden',
        variant: 'destructive',
      });
    }
  };

  const handleExport = async () => {
    try {
      await SessionService.exportSession(sessionData.id, sessionData.partyName);
      toast({ title: 'Export gestartet', description: 'Session-Backup wird heruntergeladen.' });
    } catch (e) {
      toast({ title: 'Export fehlgeschlagen', description: e.message || 'Bitte erneut versuchen.', variant: 'destructive' });
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      await SessionService.importSession(sessionData.id, file, 'replace');
      toast({ title: 'Import erfolgreich', description: 'Session-Daten wurden eingespielt.' });
    } catch (err) {
      toast({ title: 'Import fehlgeschlagen', description: err.message || 'Bitte Datei prüfen.', variant: 'destructive' });
    } finally {
      setIsImporting(false);
      e.target.value = '';
    }
  };

  const handleUndoImport = async () => {
    if (!window.confirm('Letzten Import wirklich rückgängig machen?')) return;
    try {
      const res = await SessionService.undoLastImport(sessionData.id);
      toast({ title: 'Import rückgängig gemacht', description: `Batch ${res.batchId} wurde zurückgesetzt.` });
    } catch (e) {
      toast({ title: 'Rückgängig fehlgeschlagen', description: e.message || 'Kein Import gefunden?', variant: 'destructive' });
    }
  };

  // Generate session link for players
  const sessionLink = SessionService.generateSessionLink(sessionData.id);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-emerald-900 p-6">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-4 mb-4">
            <Button
              onClick={handleBackToDM1}
              variant="ghost"
              className="text-slate-400 hover:text-amber-200"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Zurück
            </Button>
            <h1 className="text-4xl font-bold text-amber-100 font-serif">
              Session beigetreten
            </h1>
          </div>
          <p className="text-emerald-200 italic">Session-Informationen</p>
        </div>

        {/* Session Info */}
        <Card className="bg-slate-800/50 border-slate-600 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-amber-100 flex items-center gap-2">
              <Link className="w-5 h-5" />
              Session-Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="bg-slate-700/50 p-4 rounded-lg border border-slate-600">
                <h3 className="text-emerald-200 font-semibold mb-2">Session-Details</h3>
                <div className="space-y-2 text-sm">
                  <p><span className="text-slate-400">Session ID:</span> <span className="text-slate-200 font-mono text-xs">{sessionData.id}</span></p>
                  <p><span className="text-slate-400">Party:</span> <span className="text-slate-200">{sessionData.partyName}</span></p>
                  <p><span className="text-slate-400">Spielleiter:</span> <span className="text-slate-200">{sessionData.dmName}</span></p>
                  <p><span className="text-slate-400">Profile:</span> <span className="text-slate-200">{sessionData.profileCount} Profile hinterlegt</span></p>
                  <p><span className="text-slate-400">Erstellt:</span> <span className="text-slate-200">{new Date(sessionData.createdAt).toLocaleDateString('de-DE')}</span></p>
                </div>
              </div>

              <div>
                <Label className="text-slate-200 text-sm">Session-Link für Spieler:</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    value={sessionLink}
                    readOnly
                    className="bg-slate-700 border-slate-600 text-slate-100 text-xs"
                  />
                  <Button
                    onClick={copyLinkToClipboard}
                    size="sm"
                    className="bg-slate-600 hover:bg-slate-500 text-slate-200"
                  >
                    Kopieren
                  </Button>
                </div>
                <p className="text-slate-400 text-xs mt-1">
                  Teilen Sie diesen Link mit Ihren Spielern
                </p>
              </div>

              {/* Export/Import Controls */}
              <div className="bg-slate-700/50 p-4 rounded-lg border border-slate-600">
                <h3 className="text-emerald-200 font-semibold mb-3">Daten-Transfer</h3>
                <div className="flex flex-wrap gap-3">
                  <Button onClick={handleExport} className="bg-amber-600 hover:bg-amber-700 text-amber-50" data-testid="export-btn">
                    <Download className="w-4 h-4 mr-2" /> Session-Daten exportieren
                  </Button>

                  <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={handleFileChange} />
                  <Button onClick={handleImportClick} disabled={isImporting} className="bg-emerald-600 hover:bg-emerald-700 text-emerald-50" data-testid="import-btn">
                    {isImporting ? (
                      <>
                        <div className="w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Import läuft...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" /> Session-Daten importieren
                      </>
                    )}
                  </Button>
                </div>
                <div className="mt-2">
                  <Button onClick={handleUndoImport} variant="outline" size="sm" className="border-slate-500 text-slate-300 hover:bg-slate-700 hover:text-slate-100" data-testid="undo-import-btn">
                    <RotateCcw className="w-3 h-3 mr-1.5" /> Letzten Import rückgängig
                  </Button>
                </div>
                <p className="text-slate-400 text-xs mt-2">
                  Import-Modus: Ersetzen (Replace). Würfelhistorie wird nicht übertragen.
                </p>
              </div>

              <Button
                onClick={handleGoToParty}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-emerald-50 font-bold py-3"
              >
                <Dice1 className="w-5 h-5 mr-2" />
                Zur Party
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tool Label */}
        <div className="fixed bottom-4 left-4 text-amber-200 text-sm opacity-70">
          DM 2.1
        </div>
      </div>
    </div>
  );
};

export default DM21SessionInfo;