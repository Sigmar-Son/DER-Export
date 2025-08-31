import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';

const S1PlayerAuth = () => {
  const { sessionId } = useParams();
  const [password, setPassword] = useState('');
  const [isPasswordCorrect, setIsPasswordCorrect] = useState(false);
  const [sessionData, setSessionData] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const correctPassword = "Mellon"; // Standard-Passwort

  useEffect(() => {
    // Log session information for debugging
    if (sessionId) {
      console.log("Session ID aus URL:", sessionId);
      // TODO: Hier später Session-Daten vom Backend laden
      setSessionData({ sessionId });
      
      // Check if this is a test session (no password required)
      if (sessionId.includes('test-')) {
        setIsPasswordCorrect(true);
        console.log("Test session detected - skipping password requirement");
      }
    }
  }, [sessionId]);

  // Determine if password input should be shown
  const isTestSession = sessionId && sessionId.includes('test-');
  const shouldShowPasswordInput = !isTestSession;

  // Das echte Gates of Moria Bild vom User - als base64 eingebettet für zuverlässige Anzeige
  const backgroundImageUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCASwBLADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD9/KKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooA//Z";

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (password === correctPassword) {
      setIsPasswordCorrect(true);
    }
  };

  const handleProfileEditor = () => {
    // Navigation zu S2 - Profil-Auswahl
    console.log("Navigating to S2 - Player Profiles...");
    window.location.href = `/s2/${sessionId}`;
  };

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Mystical Background with Gates of Moria */}
      <div 
        className="flex-1 relative min-h-[75vh]"
        style={{
          backgroundImage: `url(${backgroundImageUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          backgroundColor: '#1e293b' // Fallback background color
        }}
      >
        {/* Mystical overlay with subtle blue tint */}
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-900/40 via-slate-900/60 to-slate-900/80"></div>
        
        {/* Subtle starfield overlay for mystical effect */}
        <div className="absolute inset-0 opacity-30">
          <div className="absolute top-10 left-10 w-1 h-1 bg-blue-200 rounded-full animate-pulse"></div>
          <div className="absolute top-20 right-32 w-1 h-1 bg-blue-300 rounded-full animate-pulse delay-300"></div>
          <div className="absolute top-32 left-1/3 w-1 h-1 bg-indigo-200 rounded-full animate-pulse delay-700"></div>
          <div className="absolute top-40 right-20 w-1 h-1 bg-blue-200 rounded-full animate-pulse delay-1000"></div>
          <div className="absolute top-56 left-20 w-1 h-1 bg-indigo-300 rounded-full animate-pulse delay-500"></div>
        </div>
        
        {/* Ancient Elvish text at bottom of image */}
        <div className="absolute bottom-12 left-1/2 transform -translate-x-1/2 z-10">
          <div className="text-center">
            <h1 
              className="text-5xl text-blue-100 font-bold tracking-widest text-center mb-2 drop-shadow-2xl"
              style={{ 
                fontFamily: '"Cinzel", "Trajan Pro", "Times New Roman", serif',
                textShadow: '0 0 20px rgba(147, 197, 253, 0.6), 2px 2px 8px rgba(0,0,0,0.9)',
                letterSpacing: '0.15em',
                filter: 'drop-shadow(0 0 10px rgba(59, 130, 246, 0.5))'
              }}
            >
              Sprich Freund und tritt ein
            </h1>
            <div className="w-32 h-0.5 bg-gradient-to-r from-transparent via-blue-300 to-transparent mx-auto opacity-70"></div>
          </div>
        </div>
      </div>

      {/* Mystical Input Section */}
      <div className="bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 py-16 px-4 relative">
        {/* Mystical glow effect */}
        <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-96 h-32 bg-blue-500/10 rounded-full blur-3xl"></div>
        
        <div className="max-w-lg mx-auto relative z-10">
          {/* Show password form only for non-test sessions */}
          {shouldShowPasswordInput && (
            <form onSubmit={handlePasswordSubmit} className="space-y-8">
              {/* Mystical Password Input with Elvish styling */}
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 to-indigo-600/20 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-6 py-4 bg-slate-800/60 border border-blue-400/30 rounded-xl text-blue-100 placeholder-blue-300/50 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400/50 backdrop-blur-md transition-all duration-300 font-mono text-lg tracking-wider"
                    placeholder="∞∞∞"
                    style={{
                      textShadow: '0 0 10px rgba(147, 197, 253, 0.3)',
                      fontFamily: '"Cinzel", monospace'
                    }}
                    required
                  />
                  {/* Password visibility toggle */}
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 p-2 text-blue-300/70 hover:text-blue-200 transition-colors duration-200"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
                
                {/* Mystical underline effect */}
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-blue-400/50 to-transparent transform scale-x-0 group-hover:scale-x-100 transition-transform duration-700"></div>
              </div>

              {/* Hidden submit button */}
              <button type="submit" className="hidden">Submit</button>
            </form>
          )}
          
          {/* Message for test sessions */}
          {isTestSession && (
            <div className="text-center">
              <div className="inline-block px-6 py-3 bg-green-900/20 border border-green-500/30 rounded-lg backdrop-blur-md">
                <span 
                  className="text-green-300 font-medium"
                  style={{
                    fontFamily: '"Cinzel", serif',
                    textShadow: '0 0 5px rgba(134, 239, 172, 0.3)'
                  }}
                >
                  ✦ Testsession - Kein Passwort erforderlich ✦
                </span>
              </div>
            </div>
          )}

          {/* Mystical Profile Editor Button */}
          {isPasswordCorrect && (
            <div className="mt-8 relative">
              <div className="absolute inset-0 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 rounded-xl blur opacity-75 animate-pulse"></div>
              <button
                onClick={handleProfileEditor}
                className="relative w-full bg-gradient-to-r from-amber-600/80 to-yellow-600/80 hover:from-amber-500 hover:to-yellow-500 text-amber-50 font-bold py-4 px-8 rounded-xl transition-all duration-300 shadow-2xl backdrop-blur-md border border-amber-400/30"
                style={{
                  fontFamily: '"Cinzel", serif',
                  textShadow: '0 0 10px rgba(251, 191, 36, 0.5)',
                  letterSpacing: '0.05em'
                }}
              >
                <span className="flex items-center justify-center space-x-2">
                  <span>⚡</span>
                  <span>Zum Profileditor</span>
                  <span>⚡</span>
                </span>
              </button>
            </div>
          )}

          {/* Mystical Error message */}
          {password && password !== correctPassword && !isPasswordCorrect && (
            <div className="mt-6 text-center">
              <div className="inline-block px-6 py-3 bg-red-900/20 border border-red-500/30 rounded-lg backdrop-blur-md">
                <span 
                  className="text-red-300 font-medium"
                  style={{
                    fontFamily: '"Cinzel", serif',
                    textShadow: '0 0 5px rgba(248, 113, 113, 0.3)'
                  }}
                >
                  ✦ Das Wort des Einlasses ist nicht korrekt ✦
                </span>
              </div>
            </div>
          )}

          {/* Mystical hint if no password entered */}
          {!password && (
            <div className="mt-6 text-center opacity-60">
              <span 
                className="text-blue-300/70 text-sm italic"
                style={{
                  fontFamily: '"Cinzel", serif',
                  textShadow: '0 0 5px rgba(147, 197, 253, 0.2)'
                }}
              >
                "Spreche das Wort und die Türen werden sich öffnen..."
              </span>
            </div>
          )}
        </div>
      </div>
      
      {/* Mystical footer elements */}
      <div className="absolute bottom-4 left-4 right-4 flex justify-between items-center text-blue-300/40 text-xs">
        <span style={{ fontFamily: '"Cinzel", serif' }}>S1</span>
        <span style={{ fontFamily: '"Cinzel", serif' }}>Tor der Gefährten</span>
      </div>
      
      {/* Copyright notice */}
      <div className="absolute bottom-2 right-4 text-blue-300/50 text-xs">
        <span style={{ fontFamily: '"Cinzel", serif', fontSize: '10px' }}>© Bildrechte beim Urheber</span>
      </div>
    </div>
  );
};

export default S1PlayerAuth;