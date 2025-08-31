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
    }
  }, [sessionId]);

  // Middle-earth Gates of Moria inspired background
  const backgroundImageUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCADIAMgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwAgFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwABBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD//Z";

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (password === correctPassword) {
      setIsPasswordCorrect(true);
    }
  };

  const handleProfileEditor = () => {
    // Navigation to profile editor will be implemented
    console.log("Navigating to profile editor...");
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Image Section */}
      <div 
        className="flex-1 relative min-h-[70vh]"
        style={{
          backgroundImage: `url(${backgroundImageUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat'
        }}
      >
        {/* Dark overlay for better readability */}
        <div className="absolute inset-0 bg-black bg-opacity-30"></div>
        
        {/* Elvish text at bottom of image */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 z-10">
          <h1 
            className="text-4xl text-white font-serif italic tracking-wide text-center"
            style={{ 
              fontFamily: '"Uncial Antiqua", "Times New Roman", serif',
              textShadow: '2px 2px 4px rgba(0,0,0,0.8)',
              letterSpacing: '0.1em'
            }}
          >
            Sprich Freund und tritt ein
          </h1>
        </div>
      </div>

      {/* Input Section */}
      <div className="bg-gradient-to-b from-gray-900 to-black py-12 px-4">
        <div className="max-w-md mx-auto">
          <form onSubmit={handlePasswordSubmit} className="space-y-6">
            {/* Password Input */}
            <div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                placeholder="..."
                required
              />
            </div>

            {/* Submit Button (hidden, triggered by Enter) */}
            <button type="submit" className="hidden">Submit</button>
          </form>

          {/* Profile Editor Button - only shown when password is correct */}
          {isPasswordCorrect && (
            <div className="mt-6">
              <button
                onClick={handleProfileEditor}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 shadow-lg"
              >
                Zum Profileditor
              </button>
            </div>
          )}

          {/* Error message for wrong password */}
          {password && password !== correctPassword && !isPasswordCorrect && (
            <div className="mt-4 text-red-400 text-center">
              Falsches Passwort
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default S1PlayerAuth;