import React, { useState, useRef } from 'react';
import { Upload } from 'lucide-react';

const API = process.env.REACT_APP_BACKEND_URL;

const PatronPortrait = ({ sessionData }) => {
  const isDM = sessionData?.role === 'dm';
  const sessionId = sessionData?.sessionId;
  const [portraitUrl, setPortraitUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef(null);

  // Load portrait on mount
  React.useEffect(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/patron`)
      .then(r => { if (r.ok) return r.json(); throw new Error(); })
      .then(data => { if (data.portraitUrl) setPortraitUrl(data.portraitUrl); })
      .catch(() => {});
  }, [sessionId]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !sessionId) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API}/api/sessions/${sessionId}/patron`, {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        setPortraitUrl(data.portraitUrl);
      }
    } catch (_) { /* safe */ }
    setLoading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="relative" data-testid="patron-portrait">
      {/* Frame — ornate LotR style */}
      <div className="relative"
        style={{
          width: '120px',
          height: '150px',
          background: 'linear-gradient(145deg, #5a3a10, #3d2212)',
          borderRadius: '6px',
          padding: '6px',
          boxShadow: '0 4px 16px rgba(0,0,0,0.5), inset 0 1px 2px rgba(212,168,68,0.2)',
        }}>

        {/* Ornate border layers */}
        <div className="absolute inset-0 rounded-md"
          style={{
            border: '3px solid #8b6914',
            borderRadius: '6px',
          }} />
        <div className="absolute inset-[3px] rounded-[4px]"
          style={{
            border: '1px solid #c4944a40',
          }} />

        {/* Corner ornaments */}
        {[
          { top: '-3px', left: '-3px' },
          { top: '-3px', right: '-3px' },
          { bottom: '-3px', left: '-3px' },
          { bottom: '-3px', right: '-3px' },
        ].map((pos, i) => (
          <div key={`corner-${i}`} className="absolute w-3 h-3"
            style={{
              ...pos,
              background: 'radial-gradient(circle at 40% 40%, #d4a844, #8b6914 60%, #5a3a10)',
              borderRadius: '50%',
              boxShadow: 'inset 0 -1px 2px rgba(0,0,0,0.5), 0 1px 2px rgba(212,168,68,0.3)',
              zIndex: 10,
            }} />
        ))}

        {/* Inner frame with portrait or empty parchment */}
        <div className="relative w-full h-full overflow-hidden rounded-sm"
          style={{
            background: portraitUrl
              ? 'transparent'
              : 'linear-gradient(180deg, #e8d5b0 0%, #d4bc8a 50%, #c4a86a 100%)',
            boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.3)',
          }}>

          {portraitUrl ? (
            <img
              src={portraitUrl}
              alt="Gönner"
              className="w-full h-full object-cover"
              draggable={false}
              data-testid="patron-portrait-img"
            />
          ) : (
            /* Empty parchment with subtle texture */
            <div className="w-full h-full flex items-center justify-center">
              <div className="absolute inset-0 opacity-10"
                style={{ background: 'repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(90,58,16,0.15) 3px, rgba(90,58,16,0.15) 4px)' }} />
            </div>
          )}

          {/* DM Upload overlay */}
          {isDM && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleUpload}
                className="hidden"
                data-testid="patron-upload-input"
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-200"
                style={{ background: 'rgba(42,21,9,0.6)' }}
                disabled={loading}
                data-testid="patron-upload-btn"
              >
                <Upload className="w-6 h-6 text-amber-300" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PatronPortrait;
