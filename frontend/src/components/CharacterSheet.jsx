import React from 'react';
import PDFForm from './PDFForm';

const CharacterSheet = ({ sessionData }) => {
  // Only render PDF form if we have valid session data
  if (!sessionData?.sessionId || !sessionData?.playerId) {
    return (
      <div className="text-center text-amber-200 py-12">
        <p>Lade Charakterbogen...</p>
      </div>
    );
  }
  
  return <PDFForm sessionData={sessionData} />;
};

export default CharacterSheet;