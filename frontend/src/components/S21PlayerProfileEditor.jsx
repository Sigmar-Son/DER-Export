import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Separator } from './ui/separator';
import { User, Scroll, Crown, ArrowLeft, Dice1, Save } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { SessionService } from '../services/sessionService';

const S21PlayerProfileEditor = ({ onNavigate }) => {
  const { sessionId } = useParams();
  const [searchParams] = useSearchParams();
  const editProfileId = searchParams.get('edit'); // ID des zu bearbeitenden Profils
  
  const [sessionData, setSessionData] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [existingProfile, setExistingProfile] = useState(null);
  
  const [formData, setFormData] = useState({
    realName: '',
    ingameName: '',
    gender: '',
    culture: ''
  });

  // Heldenhafte Kulturen basierend auf Geschlecht
  const getCultures = (gender) => {
    const cultures = {
      'männlich': [
        'Ein Bardinger',
        'Ein Elb aus Lindon',
        'Ein Hobbit aus dem Auenland',
        'Ein Mensch aus Bree',
        'Ein Rohirrim',
        'Ein Waldläufer des Nordens',
        'Ein Zwerg aus Durins Volk'
      ],
      'weiblich': [
        'Eine Bardingerin',
        'Eine Elbin aus Lindon',
        'Eine Hobbitine aus dem Auenland',
        'Eine Frau aus Bree',
        'Eine Rohirra',
        'Eine Waldläuferin des Nordens',
        'Eine Zwergin aus Durins Volk'
      ],
      'divers': [
        'Ein Bardinger',
        'Ein Elb aus Lindon',
        'Ein Hobbit aus dem Auenland',
        'Ein Mensch aus Bree',
        'Ein Rohirrim',
        'Ein Waldläufer des Nordens',
        'Ein Zwerg aus Durins Volk'
      ]
    };
    return cultures[gender] || [];
  };

  useEffect(() => {
    if (sessionId) {
      console.log("S2.1: Session ID aus URL:", sessionId);
      setSessionData({ sessionId });
      
      // Wenn edit-Parameter vorhanden, lade das Profil
      if (editProfileId) {
        loadExistingProfile();
      }
    }
  }, [sessionId, editProfileId]);

  const loadExistingProfile = async () => {
    try {
      const session = await SessionService.getSession(sessionId);
      const profile = session.profiles?.find(p => p.id === editProfileId);
      
      if (profile) {
        setExistingProfile(profile);
        setIsEditMode(true);
        setFormData({
          realName: profile.realName || '',
          ingameName: profile.ingameName || '',
          gender: profile.gender || '',
          culture: profile.culture || ''
        });
        console.log("✅ Profil zum Bearbeiten geladen:", profile);
      } else {
        toast({
          title: "Fehler",
          description: "Profil nicht gefunden",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("❌ Fehler beim Laden des Profils:", error);
      toast({
        title: "Fehler",
        description: "Profil konnte nicht geladen werden",
        variant: "destructive",
      });
    }
  };

  // Geschlecht-Änderung: Kultur zurücksetzen (nur wenn nicht im Edit-Modus mit gleichem Geschlecht)
  useEffect(() => {
    if (formData.gender && !isEditMode) {
      setFormData(prev => ({ ...prev, culture: '' }));
    }
  }, [formData.gender, isEditMode]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const validateForm = () => {
    if (!formData.realName.trim()) {
      toast({
        title: "Fehler",
        description: "Reallife Name ist erforderlich",
        variant: "destructive",
      });
      return false;
    }
    if (!formData.ingameName.trim()) {
      toast({
        title: "Fehler",
        description: "Ingame Name ist erforderlich",
        variant: "destructive",
      });
      return false;
    }
    if (!formData.gender) {
      toast({
        title: "Fehler",
        description: "Geschlecht ist erforderlich",
        variant: "destructive",
      });
      return false;
    }
    if (!formData.culture) {
      toast({
        title: "Fehler",
        description: "Heldenhafte Kultur ist erforderlich",
        variant: "destructive",
      });
      return false;
    }
    return true;
  };

  const handleCreateProfile = async () => {
    if (!validateForm()) return;

    setIsCreating(true);
    try {
      // Profil im Backend erstellen
      const newProfile = await SessionService.addProfileToSession(sessionId, {
        role: 'player',
        ingameName: formData.ingameName,
        realName: formData.realName,
        culture: formData.culture,
        gender: formData.gender
      });
      
      console.log("✅ Neues Spieler-Profil erstellt:", newProfile);

      toast({
        title: "Profil erfolgreich erstellt!",
        description: `Charakter "${formData.ingameName}" wurde erstellt`,
      });

      // Session-Daten laden um partyName zu bekommen
      try {
        const session = await SessionService.getSession(sessionId);
        const partyName = session.partyName || `Session ${sessionId}`;
        
        // Navigation zur gemeinsamen Session-URL mit allen Parametern
        window.location.href = `/session/${sessionId}?playerName=${encodeURIComponent(formData.ingameName)}&role=player&culture=${encodeURIComponent(formData.culture)}&realName=${encodeURIComponent(formData.realName)}&partyName=${encodeURIComponent(partyName)}&playerId=${encodeURIComponent(newProfile.id)}`;
      } catch (sessionError) {
        console.error("❌ Could not load session data, using fallback:", sessionError);
        // Fallback ohne partyName
        window.location.href = `/session/${sessionId}?playerName=${encodeURIComponent(formData.ingameName)}&role=player&culture=${encodeURIComponent(formData.culture)}&realName=${encodeURIComponent(formData.realName)}`;
      }

    } catch (error) {
      console.error("❌ Fehler beim Erstellen des Profils:", error);
      toast({
        title: "Fehler beim Erstellen des Profils",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!validateForm()) return;

    setIsCreating(true);
    try {
      // Profil im Backend aktualisieren
      await SessionService.updateProfile(sessionId, editProfileId, {
        ingameName: formData.ingameName,
        realName: formData.realName,
        culture: formData.culture,
        gender: formData.gender
      });
      
      console.log("✅ Spieler-Profil aktualisiert");

      toast({
        title: "Profil erfolgreich aktualisiert!",
        description: `Charakter "${formData.ingameName}" wurde gespeichert`,
      });

      // Zurück zur Profilauswahl
      window.location.href = `/s2/${sessionId}`;

    } catch (error) {
      console.error("❌ Fehler beim Aktualisieren des Profils:", error);
      toast({
        title: "Fehler beim Aktualisieren des Profils",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleBackToS2 = () => {
    // Zurück zur Profil-Auswahl
    window.history.back();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-emerald-900 p-6 relative overflow-hidden">
      {/* Mystical background effects */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-20 left-20 w-1 h-1 bg-blue-300 rounded-full animate-pulse"></div>
        <div className="absolute top-40 right-40 w-1 h-1 bg-emerald-300 rounded-full animate-pulse delay-500"></div>
        <div className="absolute top-60 left-1/3 w-1 h-1 bg-amber-300 rounded-full animate-pulse delay-1000"></div>
        <div className="absolute bottom-40 right-1/4 w-1 h-1 bg-blue-200 rounded-full animate-pulse delay-700"></div>
      </div>

      <div className="max-w-4xl mx-auto relative z-10">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-4 mb-4">
            <Button
              onClick={handleBackToS2}
              variant="ghost"
              className="text-slate-400 hover:text-amber-200"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Zurück
            </Button>
            <h1 
              className="text-4xl font-bold text-amber-100 tracking-wide"
              style={{ fontFamily: '"Cinzel", serif' }}
            >
              Charakter erschaffen
            </h1>
          </div>
          <p 
            className="text-emerald-200 italic text-lg"
            style={{ fontFamily: '"Cinzel", serif' }}
          >
            Erwecke deinen Helden zum Leben
          </p>
        </div>

        {/* Character Creation/Edit Form */}
        <Card className="bg-slate-800/60 border-slate-600 backdrop-blur-md shadow-2xl">
          <CardHeader>
            <CardTitle 
              className="text-amber-100 flex items-center gap-3 text-2xl"
              style={{ fontFamily: '"Cinzel", serif' }}
            >
              <Scroll className="w-6 h-6" />
              {isEditMode ? "Charakter bearbeiten" : "Heldenchronik"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Reallife Name */}
            <div className="space-y-2">
              <Label 
                htmlFor="realName" 
                className="text-slate-200 font-semibold flex items-center gap-2"
                style={{ fontFamily: '"Cinzel", serif' }}
              >
                <User className="w-4 h-4" />
                Reallife Name
              </Label>
              <Input
                id="realName"
                value={formData.realName}
                onChange={(e) => handleInputChange('realName', e.target.value)}
                placeholder="Dein wahrer Name"
                className="bg-slate-700/60 border-slate-600 text-slate-100 placeholder-slate-400 focus:border-amber-400/50 transition-all duration-300"
                style={{ fontFamily: '"Cinzel", serif' }}
              />
            </div>

            {/* Ingame Name */}
            <div className="space-y-2">
              <Label 
                htmlFor="ingameName" 
                className="text-slate-200 font-semibold flex items-center gap-2"
                style={{ fontFamily: '"Cinzel", serif' }}
              >
                <Crown className="w-4 h-4" />
                Ingame Name
              </Label>
              <Input
                id="ingameName"
                value={formData.ingameName}
                onChange={(e) => handleInputChange('ingameName', e.target.value)}
                placeholder="Name deines Helden"
                className="bg-slate-700/60 border-slate-600 text-slate-100 placeholder-slate-400 focus:border-amber-400/50 transition-all duration-300"
                style={{ fontFamily: '"Cinzel", serif' }}
              />
            </div>

            <Separator className="bg-slate-600" />

            {/* Geschlecht */}
            <div className="space-y-2">
              <Label 
                className="text-slate-200 font-semibold"
                style={{ fontFamily: '"Cinzel", serif' }}
              >
                Geschlecht
              </Label>
              <Select value={formData.gender} onValueChange={(value) => handleInputChange('gender', value)}>
                <SelectTrigger className="bg-slate-700/60 border-slate-600 text-slate-100 focus:border-amber-400/50">
                  <SelectValue placeholder="Wähle dein Geschlecht" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-600">
                  <SelectItem value="männlich" className="text-slate-100 focus:bg-slate-700">Männlich</SelectItem>
                  <SelectItem value="weiblich" className="text-slate-100 focus:bg-slate-700">Weiblich</SelectItem>
                  <SelectItem value="divers" className="text-slate-100 focus:bg-slate-700">Divers</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Heldenhafte Kultur */}
            <div className="space-y-2">
              <Label 
                className="text-slate-200 font-semibold"
                style={{ fontFamily: '"Cinzel", serif' }}
              >
                Heldenhafte Kultur
              </Label>
              <Select 
                value={formData.culture}
                onValueChange={(value) => handleInputChange('culture', value)}
                disabled={!formData.gender}
              >
                <SelectTrigger className="bg-slate-700/60 border-slate-600 text-slate-100 focus:border-amber-400/50 disabled:opacity-50">
                  <SelectValue placeholder={formData.gender ? "Wähle deine Kultur" : "Erst Geschlecht auswählen"} />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-600">
                  {getCultures(formData.gender).map((culture, index) => (
                    <SelectItem 
                      key={index} 
                      value={culture} 
                      className="text-slate-100 focus:bg-slate-700"
                      style={{ fontFamily: '"Cinzel", serif' }}
                    >
                      {culture}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Separator className="bg-slate-600" />

            {/* Create/Update Profile Button */}
            <div className="pt-4">
              <Button
                onClick={isEditMode ? handleUpdateProfile : handleCreateProfile}
                disabled={isCreating}
                className="w-full bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 text-amber-50 font-bold py-4 px-8 text-lg transition-all duration-300 shadow-xl"
                style={{ fontFamily: '"Cinzel", serif' }}
              >
                {isCreating ? (
                  <>
                    <div className="w-5 h-5 mr-3 border-2 border-amber-200 border-t-transparent rounded-full animate-spin" />
                    {isEditMode ? "Wird gespeichert..." : "Charakter wird erschaffen..."}
                  </>
                ) : isEditMode ? (
                  <>
                    <Save className="w-5 h-5 mr-3" />
                    Änderungen speichern
                  </>
                ) : (
                  <>
                    <Dice1 className="w-5 h-5 mr-3" />
                    Charakter erschaffen & zum Abenteuer
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tool Label */}
      <div className="fixed bottom-4 left-4 text-amber-200 text-sm opacity-70">
        <span style={{ fontFamily: '"Cinzel", serif' }}>S2.1</span>
      </div>

      {/* Copyright notice */}
      <div className="absolute bottom-2 right-4 text-blue-300/30 text-xs">
        <span style={{ fontFamily: '"Cinzel", serif', fontSize: '10px' }}>© Bildrechte beim Urheber</span>
      </div>
    </div>
  );
};

export default S21PlayerProfileEditor;