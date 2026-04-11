import React, { useState, useEffect, useRef } from 'react';

/**
 * Reisetagebuch - Travel Diary component
 * Allows all users to write diary entries for specific days
 */

const Reisetagebuch = ({ tagebuch, currentDayId, currentDayNumber, onSave, currentUserName }) => {
  const [localContent, setLocalContent] = useState('');
  const [hasChanges, setHasChanges] = useState(false);
  const prevDayIdRef = useRef(currentDayId);

  // Lade Inhalt wenn Tag wechselt
  useEffect(() => {
    if (currentDayId) {
      const dayEntry = tagebuch?.[currentDayId] || '';
      setLocalContent(dayEntry);
      setHasChanges(false);
    }
  }, [currentDayId, tagebuch]);

  // Speichere beim Tagwechsel
  useEffect(() => {
    if (prevDayIdRef.current && prevDayIdRef.current !== currentDayId && hasChanges) {
      onSave(prevDayIdRef.current, localContent, currentUserName);
    }
    prevDayIdRef.current = currentDayId;
  }, [currentDayId]);

  const handleChange = (e) => {
    setLocalContent(e.target.value);
    setHasChanges(true);
  };

  const handleBlur = () => {
    if (hasChanges && currentDayId) {
      onSave(currentDayId, localContent, currentUserName);
      setHasChanges(false);
    }
  };

  if (!currentDayId) {
    return (
      <div className="text-center py-4 text-amber-400 text-sm italic">
        Wähle einen Tag, um das Tagebuch zu öffnen
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-amber-700 uppercase tracking-wider">
          Tag {currentDayNumber}
        </h4>
        {hasChanges && (
          <span className="text-xs text-amber-500 italic">Ungespeichert</span>
        )}
      </div>
      <textarea
        value={localContent}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder="Schreibe hier die Ereignisse des Tages nieder..."
        className="w-full h-40 max-h-40 px-3 py-2 text-sm bg-white/80 border border-amber-200 rounded-lg 
          focus:outline-none focus:ring-2 focus:ring-amber-300 text-amber-900 placeholder-amber-300
          resize-none overflow-y-auto"
      />
    </div>
  );
};

export default Reisetagebuch;
