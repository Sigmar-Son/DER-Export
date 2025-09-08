import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { ArrowLeft, Crown, Shield, Sparkles, Wand2 } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { SessionService } from '../services/sessionService';

const NewDM2SessionCreator = ({ onNavigate }) => {
  const [formData, setFormData] = useState({
    partyName: '',
    dmName: '',
    password: 'Mellon' // Default elvish password
  });
  const [isCreating, setIsCreating] = useState(false);
  const [errors, setErrors] = useState({});

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.partyName.trim()) {
      newErrors.partyName = 'Der Name der Gefährtschaft ist erforderlich';
    }
    
    if (!formData.dmName.trim()) {
      newErrors.dmName = 'Der Name des Spielleiters ist erforderlich';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const handleCreateSession = async () => {
    if (!validateForm()) {
      toast({
        title: 'Unvollständige Eingaben',
        description: 'Bitte füllen Sie alle erforderlichen Felder aus.',
        variant: 'destructive',
      });
      return;
    }

    setIsCreating(true);
    try {
      console.log('🎯 PROZESS 1: Session initialisieren...');
      
      // PROZESS 1: Session erstellen (Umgebung für Dicetool)
      const sessionData = await SessionService.createSession({
        partyName: formData.partyName.trim(),
        dmName: formData.dmName.trim(),
        password: formData.password.trim()
      });
      
      console.log('✅ Session erstellt:', sessionData);
      console.log('🎯 PROZESS 2: DM-Profil generieren...');
      
      // PROZESS 2: DM-Profil wird automatisch beim Session-Create erstellt
      // (Das ist bereits im SessionService.createSession integriert)
      
      toast({
        title: 'Session erfolgreich erschaffen!',
        description: `Die Gefährtschaft "${formData.partyName}" wurde ins Leben gerufen.`,
      });

      console.log('🎯 Navigation zur Session-Info...');
      
      // Navigation zur Session-Info
      onNavigate('dm-session-info', { 
        sessionData: sessionData,
        freshlyCreated: true 
      });

    } catch (error) {
      console.error('❌ Fehler bei Session-Erstellung:', error);
      toast({
        title: 'Fehler bei der Erschaffung',
        description: error.message || 'Die Session konnte nicht erstellt werden.',
        variant: 'destructive',
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleBack = () => {
    onNavigate('dm-session-manager');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-amber-900 to-slate-800 p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <Wand2 className="w-12 h-12 text-amber-400 mr-4" />
            <h1 className="text-5xl font-bold text-amber-200 tracking-wider font-serif">
              Session erschaffen
            </h1>
            <Sparkles className="w-12 h-12 text-amber-400 ml-4" />
          </div>
          <p className="text-xl text-amber-300 font-serif">
            Bringe eine neue Gefährtschaft ins Leben
          </p>
          <div className="w-32 h-1 bg-gradient-to-r from-amber-600 to-amber-400 mx-auto mt-4 rounded-full"></div>
        </div>

        {/* Back Button */}
        <div className="mb-6">
          <Button
            onClick={handleBack}
            variant="outline"
            className="border-amber-400 text-amber-200 hover:bg-amber-900/20"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Zurück zur Verwaltung
          </Button>
        </div>

        {/* Main Form */}
        <Card className="bg-gradient-to-br from-amber-100/95 to-amber-50/90 border-2 border-amber-400 shadow-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-3xl text-amber-900 font-serif flex items-center justify-center">
              <Crown className="w-8 h-8 mr-3" />
              Die Reise beginnt
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-8">
            {/* Party Name */}
            <div className="space-y-2">
              <Label htmlFor="partyName" className="text-lg font-serif text-amber-900 flex items-center">
                <Shield className="w-5 h-5 mr-2" />
                Name der Gefährtschaft
              </Label>
              <Input
                id="partyName"
                value={formData.partyName}
                onChange={(e) => handleInputChange('partyName', e.target.value)}
                placeholder="z.B. Die Gefährten des Rings"
                className={`text-lg p-4 bg-white border-2 ${
                  errors.partyName ? 'border-red-400' : 'border-amber-300'
                } focus:border-amber-500 font-serif`}
                disabled={isCreating}
              />
              {errors.partyName && (
                <p className="text-red-600 text-sm">{errors.partyName}</p>
              )}
            </div>

            {/* DM Name */}
            <div className="space-y-2">
              <Label htmlFor="dmName" className="text-lg font-serif text-amber-900 flex items-center">
                <Crown className="w-5 h-5 mr-2" />
                Name des Spielleiters
              </Label>
              <Input
                id="dmName"
                value={formData.dmName}
                onChange={(e) => handleInputChange('dmName', e.target.value)}
                placeholder="z.B. Gandalf der Graue"
                className={`text-lg p-4 bg-white border-2 ${
                  errors.dmName ? 'border-red-400' : 'border-amber-300'
                } focus:border-amber-500 font-serif`}
                disabled={isCreating}
              />
              {errors.dmName && (
                <p className="text-red-600 text-sm">{errors.dmName}</p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-2">
              <Label htmlFor="password" className="text-lg font-serif text-amber-900 flex items-center">
                <Sparkles className="w-5 h-5 mr-2" />
                Zauberwort (für Spieler)
              </Label>
              <Input
                id="password"
                value={formData.password}
                onChange={(e) => handleInputChange('password', e.target.value)}
                placeholder="Passwort für die Gefährten"
                className="text-lg p-4 bg-white border-2 border-amber-300 focus:border-amber-500 font-serif"
                disabled={isCreating}
              />
              <p className="text-sm text-amber-700 font-serif italic">
                Das Wort, das deine Gefährten sprechen müssen, um sich anzuschließen
              </p>
            </div>

            {/* Create Button */}
            <div className="text-center pt-6">
              <Button
                onClick={handleCreateSession}
                disabled={isCreating}
                className="bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white px-12 py-4 text-xl font-bold shadow-xl transform hover:scale-105 transition-all duration-200 font-serif"
              >
                {isCreating ? (
                  <>
                    <div className="w-6 h-6 mr-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Die Magie wirkt...
                  </>
                ) : (
                  <>
                    <Wand2 className="w-6 h-6 mr-3" />
                    Gefährtschaft erschaffen
                  </>
                )}
              </Button>
            </div>

            {/* Process Info */}
            <div className="mt-8 p-6 bg-amber-50/50 rounded-lg border border-amber-300">
              <h3 className="text-lg font-bold text-amber-900 mb-3 font-serif">
                Was geschieht beim Erschaffen:
              </h3>
              <div className="space-y-2 text-amber-800 font-serif">
                <div className="flex items-center">
                  <Shield className="w-4 h-4 mr-2" />
                  <span>1. Session-Umgebung wird initialisiert</span>
                </div>
                <div className="flex items-center">
                  <Crown className="w-4 h-4 mr-2" />
                  <span>2. Dein Spielleiter-Profil wird erstellt</span>
                </div>
                <div className="flex items-center">
                  <Sparkles className="w-4 h-4 mr-2" />
                  <span>3. Das Würfeltool wird vorbereitet</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default NewDM2SessionCreator;