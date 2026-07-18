import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Music, Play, Pause, Volume2, VolumeX, Link, X, Pencil, Bookmark, Trash2 } from 'lucide-react';
import { sseManager } from '../services/diceService';

const API = process.env.REACT_APP_BACKEND_URL;

const extractVideoId = (url) => {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
};

/* ──────────────────────────────────────
   DM Controls — Full playback UI
   ────────────────────────────────────── */
const DMControls = ({ sessionId, apiReady }) => {
  const playerRef = useRef(null);
  const progressRef = useRef(null);

  const [urlInput, setUrlInput] = useState('');
  const [videoId, setVideoId] = useState(null);
  const [videoTitle, setVideoTitle] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(50);
  const [isMuted, setIsMuted] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [radioName, setRadioName] = useState('Zwerg Radio');
  const [isEditingName, setIsEditingName] = useState(false);
  const nameInputRef = useRef(null);

  const [savedTracks, setSavedTracks] = useState([]);

  // Load saved tracks on mount
  useEffect(() => {
    if (!sessionId) return;
    fetch(`${API}/api/sessions/${sessionId}/music/tracks`)
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setSavedTracks(data); })
      .catch(() => {});
  }, [sessionId]);

  // Broadcast helper — send music state to all players via backend
  const broadcastState = useCallback((overrides = {}) => {
    const state = {
      videoId: overrides.videoId !== undefined ? overrides.videoId : videoId,
      isPlaying: overrides.isPlaying !== undefined ? overrides.isPlaying : isPlaying,
      currentTime: overrides.currentTime !== undefined ? overrides.currentTime : currentTime,
      videoTitle: overrides.videoTitle !== undefined ? overrides.videoTitle : videoTitle,
      url: overrides.url !== undefined ? overrides.url : urlInput,
      radioName: overrides.radioName !== undefined ? overrides.radioName : radioName,
    };
    fetch(`${API}/api/sessions/${sessionId}/music`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    }).catch(() => {});
  }, [sessionId, videoId, isPlaying, currentTime, videoTitle, urlInput, radioName]);

  const handleSaveTrack = useCallback(() => {
    if (!videoId || !urlInput) return;
    fetch(`${API}/api/sessions/${sessionId}/music/tracks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId, title: videoTitle || 'Unbenannt', url: urlInput }),
    })
      .then(r => r.json())
      .then(track => { if (track?.id) setSavedTracks(prev => [...prev, track]); })
      .catch(() => {});
  }, [sessionId, videoId, videoTitle, urlInput]);

  const handleDeleteTrack = useCallback((trackId) => {
    fetch(`${API}/api/sessions/${sessionId}/music/tracks/${trackId}`, { method: 'DELETE' }).catch(() => {});
    setSavedTracks(prev => prev.filter(t => t.id !== trackId));
  }, [sessionId]);

  const handleLoadTrack = useCallback((track) => {
    setUrlInput(track.url);
    const id = extractVideoId(track.url);
    if (id) {
      setVideoId(id);
      setCurrentTime(0);
      setIsPlaying(false);
      setVideoTitle(track.title || '');
      broadcastState({ videoId: id, isPlaying: false, currentTime: 0, videoTitle: track.title || '', url: track.url });
    }
  }, [broadcastState]);

  // Create YT player when videoId changes
  useEffect(() => {
    if (!videoId || !apiReady) return;
    setIsLoading(true);
    setError(null);
    setIsPlayerReady(false);

    if (playerRef.current) {
      try { playerRef.current.destroy(); } catch (_) { /* YT API */ }
      playerRef.current = null;
    }

    const timer = setTimeout(() => {
      try {
        playerRef.current = new window.YT.Player('yt-dm-player', {
          height: '1', width: '1', videoId,
          playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0, origin: window.location.origin },
          events: {
            onReady: (e) => {
              setIsPlayerReady(true);
              setIsLoading(false);
              setDuration(e.target.getDuration() || 0);
              e.target.setVolume(volume);
              try {
                const d = e.target.getVideoData();
                if (d?.title) setVideoTitle(d.title);
              } catch (_) { /* YT API */ }
            },
            onStateChange: (e) => {
              if (e.data === window.YT.PlayerState.ENDED) { setIsPlaying(false); setCurrentTime(0); }
              else if (e.data === window.YT.PlayerState.PLAYING) {
                setIsPlaying(true);
                const d = e.target.getDuration();
                if (d) setDuration(d);
              }
              else if (e.data === window.YT.PlayerState.PAUSED) setIsPlaying(false);
            },
            onError: () => { setIsLoading(false); setError('Video konnte nicht geladen werden'); },
          }
        });
      } catch (_) { setIsLoading(false); setError('Player-Fehler'); }
    }, 100);
    return () => clearTimeout(timer);
  }, [videoId, apiReady]);

  // Cleanup
  useEffect(() => () => {
    if (playerRef.current) { try { playerRef.current.destroy(); } catch (_) { /* YT API */ } }
  }, []);

  // Time update loop
  useEffect(() => {
    if (!isPlayerReady || !playerRef.current) return;
    const iv = setInterval(() => {
      try { setCurrentTime(playerRef.current?.getCurrentTime?.() || 0); } catch (_) { /* YT API */ }
    }, 250);
    return () => clearInterval(iv);
  }, [isPlayerReady]);

  // Volume sync
  useEffect(() => {
    if (!playerRef.current || !isPlayerReady) return;
    try { playerRef.current.setVolume(isMuted ? 0 : volume); } catch (_) { /* YT API */ }
  }, [volume, isMuted, isPlayerReady]);

  const handleLoadUrl = useCallback(() => {
    const id = extractVideoId(urlInput);
    if (id) {
      setVideoId(id);
      setCurrentTime(0);
      setIsPlaying(false);
      setVideoTitle('');
      // Broadcast new track to players (not playing yet, they'll get the title once ready)
      broadcastState({ videoId: id, isPlaying: false, currentTime: 0, videoTitle: '', url: urlInput });
    } else {
      setError('Ungültiger YouTube-Link');
    }
  }, [urlInput, broadcastState]);

  const togglePlay = useCallback(() => {
    if (!playerRef.current || !isPlayerReady) return;
    try {
      if (isPlaying) {
        playerRef.current.pauseVideo();
        const t = playerRef.current.getCurrentTime?.() || 0;
        broadcastState({ isPlaying: false, currentTime: t });
      } else {
        playerRef.current.playVideo();
        const t = playerRef.current.getCurrentTime?.() || 0;
        broadcastState({ isPlaying: true, currentTime: t });
      }
    } catch (e) { console.warn('YT playback control failed:', e.message); }
  }, [isPlaying, isPlayerReady, broadcastState]);

  const handleSeek = useCallback((e) => {
    if (!playerRef.current || !isPlayerReady || !duration) return;
    const rect = progressRef.current.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const t = pct * duration;
    try {
      playerRef.current.seekTo(t, true);
      setCurrentTime(t);
      broadcastState({ currentTime: t });
    } catch (e) { console.warn('YT seek failed:', e.message); }
  }, [duration, isPlayerReady, broadcastState]);

  // Focus name input when editing starts
  useEffect(() => {
    if (isEditingName && nameInputRef.current) {
      nameInputRef.current.focus();
      nameInputRef.current.select();
    }
  }, [isEditingName]);

  const handleNameBlur = useCallback(() => {
    setIsEditingName(false);
    const trimmed = radioName.trim() || 'Zwerg Radio';
    setRadioName(trimmed);
    broadcastState({ radioName: trimmed });
  }, [radioName, broadcastState]);
  useEffect(() => {
    if (videoTitle && videoId) {
      broadcastState({ videoTitle });
    }
  }, [videoTitle]);

  const handleRemove = useCallback(() => {
    if (playerRef.current) {
      try { playerRef.current.stopVideo(); playerRef.current.destroy(); } catch (_) { /* YT API */ }
      playerRef.current = null;
    }
    setVideoId(null); setVideoTitle(''); setIsPlaying(false);
    setCurrentTime(0); setDuration(0); setIsPlayerReady(false);
    setUrlInput(''); setError(null);
    broadcastState({ videoId: null, isPlaying: false, currentTime: 0, videoTitle: '' });
  }, [broadcastState]);

  const fmt = (s) => { if (!s || isNaN(s)) return '0:00'; return `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`; };
  const pct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="bg-gradient-to-br from-amber-900/90 to-red-900/80 rounded-xl border-2 border-amber-600/60 p-4 mb-4 shadow-xl">
      <div className="flex items-center gap-2 mb-3">
        <Music className="w-5 h-5 text-amber-300" />
        {isEditingName ? (
          <input
            ref={nameInputRef}
            value={radioName}
            onChange={(e) => setRadioName(e.target.value)}
            onBlur={handleNameBlur}
            onKeyDown={(e) => { if (e.key === 'Enter') handleNameBlur(); }}
            className="bg-amber-950/60 border border-amber-600/60 rounded px-2 py-0.5 text-amber-100 text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500/50 w-40"
            data-testid="music-radio-name-input"
          />
        ) : (
          <button
            onClick={() => setIsEditingName(true)}
            className="flex items-center gap-1.5 text-amber-100 font-semibold text-sm hover:text-amber-200 transition-colors group"
            data-testid="music-radio-name-edit-btn"
          >
            <span>{radioName}</span>
            <Pencil className="w-3 h-3 text-amber-500 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>
        )}
      </div>

      <div id="yt-dm-player" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px' }} />

      {/* URL Input */}
      <div className="flex gap-2 mb-3">
        <div className="flex-1 relative">
          <Link className="w-4 h-4 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text" value={urlInput}
            onChange={(e) => { setUrlInput(e.target.value); setError(null); }}
            onKeyDown={(e) => e.key === 'Enter' && handleLoadUrl()}
            placeholder="YouTube-Link einfügen..."
            className="w-full pl-9 pr-3 py-2 bg-amber-950/60 border border-amber-700/60 rounded-lg text-sm text-amber-100 placeholder-amber-500/70 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            data-testid="music-url-input"
          />
        </div>
        <button onClick={handleLoadUrl} disabled={!urlInput || isLoading}
          className="px-4 py-2 bg-amber-700 hover:bg-amber-600 disabled:bg-amber-900/50 disabled:text-amber-600 disabled:cursor-not-allowed text-amber-100 rounded-lg text-sm font-medium transition-colors border border-amber-600/50"
          data-testid="music-load-btn">
          {isLoading ? '...' : 'Laden'}
        </button>
      </div>

      {error && <div className="text-red-300 text-xs mb-2 bg-red-900/30 px-2 py-1 rounded">{error}</div>}

      {videoId && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-amber-200 text-xs truncate flex-1" title={videoTitle || 'Lädt...'}>{videoTitle || (isLoading ? 'Lädt...' : 'Video')}</p>
            <button onClick={handleSaveTrack} className="p-1.5 text-amber-400 hover:text-amber-200 hover:bg-amber-800/40 rounded transition-colors" title="Track speichern"
              data-testid="music-save-track-btn">
              <Bookmark className="w-4 h-4" />
            </button>
            <button onClick={handleRemove} className="p-1.5 text-amber-400 hover:text-red-400 hover:bg-red-900/30 rounded transition-colors"><X className="w-4 h-4" /></button>
          </div>

          {/* Progress */}
          <div ref={progressRef} onClick={handleSeek}
            className="relative h-3 bg-amber-950/60 rounded-full cursor-pointer group border border-amber-700/40 overflow-hidden"
            data-testid="music-progress-bar">
            <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent rounded-full" />
            <div className="absolute left-0 top-0 h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full transition-all duration-100" style={{ width: `${pct}%` }} />
            <div className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-amber-300 border-2 border-amber-100 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity" style={{ left: `calc(${pct}% - 8px)` }} />
          </div>
          <div className="flex justify-between text-xs text-amber-400"><span>{fmt(currentTime)}</span><span>{fmt(duration)}</span></div>

          {/* Controls */}
          <div className="flex items-center gap-4">
            <button onClick={togglePlay} disabled={!isPlayerReady}
              className="w-11 h-11 flex items-center justify-center bg-gradient-to-br from-amber-600 to-red-700 hover:from-amber-500 hover:to-red-600 disabled:from-amber-900 disabled:to-amber-900 disabled:text-amber-700 rounded-full text-amber-100 transition-all shadow-lg border border-amber-500/50"
              data-testid="music-play-btn">
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>
            <div className="flex items-center gap-2 flex-1">
              <button onClick={() => setIsMuted(!isMuted)} className="text-amber-400 hover:text-amber-200 transition-colors p-1" data-testid="music-mute-btn">
                {isMuted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <input type="range" min="0" max="100" value={isMuted ? 0 : volume}
                onChange={(e) => { setVolume(Number(e.target.value)); setIsMuted(false); }}
                className="flex-1 h-2 rounded-lg appearance-none cursor-pointer accent-amber-500"
                style={{ background: `linear-gradient(to right, #f59e0b ${isMuted ? 0 : volume}%, #451a03 ${isMuted ? 0 : volume}%)` }}
                data-testid="music-volume-slider" />
              <span className="text-xs text-amber-400 w-8 text-right font-medium">{isMuted ? 0 : volume}%</span>
            </div>
          </div>
        </div>
      )}

      {!videoId && !isLoading && (
        <div className="text-center py-3 text-amber-500/70 text-xs italic">Füge einen YouTube-Link ein um Musik abzuspielen</div>
      )}

      {/* Gespeicherte Tracks */}
      {savedTracks.length > 0 && (
        <div className="mt-3 pt-3 border-t border-amber-700/40">
          <div className="text-amber-400/80 text-[10px] uppercase tracking-wider font-semibold mb-1.5">Gespeichert</div>
          <div className="space-y-0.5 max-h-32 overflow-y-auto">
            {savedTracks.map(track => (
              <div key={track.id} className="group flex items-center gap-1.5 rounded px-1.5 py-1 hover:bg-amber-800/30 transition-colors">
                <button
                  onClick={() => handleLoadTrack(track)}
                  className="flex-1 text-left text-xs text-amber-200 hover:text-amber-100 truncate transition-colors"
                  title={track.title}
                  data-testid={`saved-track-${track.id}`}
                >
                  {track.title || 'Unbenannt'}
                </button>
                <button
                  onClick={() => handleDeleteTrack(track.id)}
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-amber-600 hover:text-red-400 transition-all flex-shrink-0"
                  title="Entfernen"
                  data-testid={`delete-track-${track.id}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ──────────────────────────────────────
   Player Radio — Zwergisches Radio
   Kupfer/Bronze, Runen, massiv
   ────────────────────────────────────── */
const PlayerRadio = ({ sessionId, apiReady }) => {
  const playerRef = useRef(null);
  const [musicState, setMusicState] = useState(null);
  const [volume, setVolume] = useState(40);
  const [isMuted, setIsMuted] = useState(false);
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const pendingStateRef = useRef(null);

  // SSE listener for music_state from DM — shared connection via sseManager
  useEffect(() => {
    if (!sessionId) return;
    const unsubscribe = sseManager.subscribe(sessionId, (parsed) => {
      if (parsed.type === 'music_state' && parsed.data) {
        setMusicState(parsed.data);
      }
    });
    return () => unsubscribe();
  }, [sessionId]);

  // Create / sync YT player when musicState changes
  useEffect(() => {
    if (!apiReady || !musicState?.videoId) {
      // DM removed track
      if (playerRef.current && !musicState?.videoId) {
        try { playerRef.current.destroy(); } catch (_) { /* YT API */ }
        playerRef.current = null;
        setIsPlayerReady(false);
      }
      return;
    }

    const targetId = musicState.videoId;

    // If player exists with same video, just sync play state
    if (playerRef.current && isPlayerReady) {
      try {
        const currentVid = playerRef.current.getVideoData?.()?.video_id;
        if (currentVid === targetId) {
          syncPlayback(musicState);
          return;
        }
      } catch (_) { /* YT API */ }
    }

    // Need new player or different video
    if (playerRef.current) {
      try { playerRef.current.destroy(); } catch (_) { /* YT API */ }
      playerRef.current = null;
    }
    setIsPlayerReady(false);

    if (!hasInteracted) {
      pendingStateRef.current = musicState;
      return;
    }

    const timer = setTimeout(() => {
      try {
        playerRef.current = new window.YT.Player('yt-player-radio', {
          height: '1', width: '1', videoId: targetId,
          playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0, origin: window.location.origin },
          events: {
            onReady: (e) => {
              setIsPlayerReady(true);
              e.target.setVolume(isMuted ? 0 : volume);
              syncPlayback(musicState);
            },
            onError: () => {},
          }
        });
      } catch (_) { /* YT API */ }
    }, 150);
    return () => clearTimeout(timer);
  }, [musicState?.videoId, apiReady, hasInteracted]);

  // Sync playback whenever play state / time changes from DM
  useEffect(() => {
    if (!isPlayerReady || !playerRef.current || !musicState) return;
    syncPlayback(musicState);
  }, [musicState?.isPlaying, musicState?.currentTime, isPlayerReady]);

  const syncPlayback = useCallback((state) => {
    if (!playerRef.current || !state) return;
    try {
      if (state.isPlaying) {
        // Seek to DM's time (allow small drift)
        const playerTime = playerRef.current.getCurrentTime?.() || 0;
        if (Math.abs(playerTime - (state.currentTime || 0)) > 3) {
          playerRef.current.seekTo(state.currentTime || 0, true);
        }
        playerRef.current.playVideo();
      } else {
        playerRef.current.pauseVideo();
        if (state.currentTime !== undefined) {
          playerRef.current.seekTo(state.currentTime, true);
        }
      }
    } catch (e) { console.warn('YT sync failed:', e.message); }
  }, []);

  // Volume
  useEffect(() => {
    if (!playerRef.current || !isPlayerReady) return;
    try { playerRef.current.setVolume(isMuted ? 0 : volume); } catch (_) { /* YT API */ }
  }, [volume, isMuted, isPlayerReady]);

  // Handle first interaction — needed for autoplay policy
  const handleFirstInteraction = useCallback(() => {
    setHasInteracted(true);
    if (pendingStateRef.current) {
      setMusicState({ ...pendingStateRef.current });
      pendingStateRef.current = null;
    }
  }, []);

  // Cleanup
  useEffect(() => () => {
    if (playerRef.current) { try { playerRef.current.destroy(); } catch (_) { /* YT API */ } }
  }, []);

  const title = musicState?.videoTitle || '';
  const isActive = !!musicState?.videoId;
  const isPlayingNow = musicState?.isPlaying && isPlayerReady;
  const displayRadioName = musicState?.radioName || 'Zwerg Radio';

  return (
    <div className="mb-4 relative" data-testid="player-radio">
      {/* Hidden YT player */}
      <div id="yt-player-radio" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px' }} />

      {/* === DWARVEN RADIO BODY === */}
      <div className="relative rounded-2xl overflow-hidden"
        style={{
          background: 'linear-gradient(145deg, #6b4226 0%, #4a2c17 30%, #3d2212 60%, #2a1509 100%)',
          border: '3px solid #8b6914',
          boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.6), 0 4px 16px rgba(0,0,0,0.5), 0 0 0 1px #5a3a10',
        }}>

        {/* Top decorative rivets */}
        <div className="flex justify-between px-3 pt-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="w-2.5 h-2.5 rounded-full"
              style={{ background: 'radial-gradient(circle at 30% 30%, #d4a844, #8b6914 60%, #5a3a10)', boxShadow: 'inset 0 -1px 2px rgba(0,0,0,0.5), 0 1px 1px rgba(212,168,68,0.3)' }} />
          ))}
        </div>

        {/* Rune header strip */}
        <div className="mx-3 mt-2 mb-1 py-1 text-center rounded-sm"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(139,105,20,0.3), transparent)', borderTop: '1px solid #8b691440', borderBottom: '1px solid #8b691440' }}>
          <span className="text-xs tracking-[0.35em] font-bold" style={{ color: '#c4944a', textShadow: '0 0 6px rgba(196,148,74,0.4)', fontFamily: 'serif' }}
            data-testid="player-radio-name">
            {displayRadioName.toUpperCase()}
          </span>
        </div>

        {/* Display window — shows track name or idle */}
        <div className="mx-3 mt-2 rounded-lg p-2.5 relative overflow-hidden"
          style={{
            background: isActive
              ? 'linear-gradient(180deg, #1a0f05 0%, #0d0800 50%, #1a0f05 100%)'
              : 'linear-gradient(180deg, #0d0800, #060300)',
            border: '2px solid #5a3a10',
            boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.8)',
            minHeight: '44px',
          }}>
          {/* Scan line effect */}
          <div className="absolute inset-0 opacity-10" style={{ background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(196,148,74,0.1) 2px, rgba(196,148,74,0.1) 4px)' }} />

          {isActive ? (
            <div className="relative flex items-center gap-2">
              {/* Tiny playing indicator */}
              {isPlayingNow && (
                <div className="flex items-end gap-px h-3 flex-shrink-0">
                  {[1,2,3].map(i => (
                    <div key={i} className="w-1 rounded-full" style={{
                      background: '#c4944a',
                      animation: `radioBar ${0.4 + i * 0.15}s ease-in-out infinite alternate`,
                    }} />
                  ))}
                </div>
              )}
              <p className="text-xs truncate font-medium" style={{ color: '#c4944a', textShadow: '0 0 4px rgba(196,148,74,0.5)' }}
                data-testid="player-radio-title">
                {title || (isPlayingNow ? 'Spielt...' : 'Bereit')}
              </p>
            </div>
          ) : (
            <p className="text-xs italic text-center" style={{ color: '#5a3a1080' }}>
              Kein Signal
            </p>
          )}
        </div>

        {/* Controls area */}
        <div className="mx-3 mt-3 mb-2 flex items-center gap-3">
          {/* Mute knob */}
          <button
            onClick={() => { if (!hasInteracted) handleFirstInteraction(); setIsMuted(!isMuted); }}
            className="flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-95"
            style={{
              background: isMuted
                ? 'radial-gradient(circle at 35% 35%, #6b4226, #3d2212 70%)'
                : 'radial-gradient(circle at 35% 35%, #d4a844, #8b6914 70%)',
              border: '2px solid #5a3a10',
              boxShadow: isMuted
                ? 'inset 0 1px 3px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.3)'
                : 'inset 0 1px 3px rgba(0,0,0,0.3), 0 1px 2px rgba(212,168,68,0.3)',
            }}
            data-testid="player-radio-mute-btn"
          >
            {isMuted || volume === 0
              ? <VolumeX className="w-4 h-4" style={{ color: '#8b691480' }} />
              : <Volume2 className="w-4 h-4" style={{ color: '#2a1509' }} />
            }
          </button>

          {/* Volume slider — styled as brass rail */}
          <div className="flex-1 relative py-2 group" onClick={() => { if (!hasInteracted) handleFirstInteraction(); }}>
            <input
              type="range" min="0" max="100" value={isMuted ? 0 : volume}
              onChange={(e) => { if (!hasInteracted) handleFirstInteraction(); setVolume(Number(e.target.value)); setIsMuted(false); }}
              className="w-full h-2 rounded-full appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #c4944a ${isMuted ? 0 : volume}%, #2a1509 ${isMuted ? 0 : volume}%)`,
                border: '1px solid #5a3a10',
                outline: 'none',
              }}
              data-testid="player-radio-volume-slider"
            />
          </div>

          {/* Volume label */}
          <span className="text-xs w-8 text-right font-bold flex-shrink-0" style={{ color: '#c4944a' }}>
            {isMuted ? 0 : volume}
          </span>
        </div>

        {/* Activation prompt (before first click) */}
        {!hasInteracted && isActive && (
          <div className="mx-3 mb-3">
            <button onClick={handleFirstInteraction}
              className="w-full py-2 rounded-lg text-xs font-bold transition-all active:scale-[0.98]"
              style={{
                background: 'linear-gradient(135deg, #8b6914, #c4944a, #8b6914)',
                color: '#2a1509',
                border: '1px solid #d4a844',
                boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
              }}
              data-testid="player-radio-activate-btn">
              Empfang aktivieren
            </button>
          </div>
        )}

        {/* Bottom rivets */}
        <div className="flex justify-between px-3 pb-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="w-2.5 h-2.5 rounded-full"
              style={{ background: 'radial-gradient(circle at 30% 30%, #d4a844, #8b6914 60%, #5a3a10)', boxShadow: 'inset 0 -1px 2px rgba(0,0,0,0.5), 0 1px 1px rgba(212,168,68,0.3)' }} />
          ))}
        </div>
      </div>

      {/* CSS for the equalizer bars animation */}
      <style>{`
        @keyframes radioBar {
          0% { height: 3px; }
          100% { height: 12px; }
        }
      `}</style>
    </div>
  );
};

/* ──────────────────────────────────────
   MusicPlayer — Router
   ────────────────────────────────────── */
const MusicPlayer = ({ sessionData }) => {
  const isDM = sessionData?.role === 'dm';
  const sessionId = sessionData?.sessionId;
  const [apiReady, setApiReady] = useState(false);

  // Load YouTube IFrame API once
  useEffect(() => {
    if (window.YT && window.YT.Player) { setApiReady(true); return; }
    window.onYouTubeIframeAPIReady = () => setApiReady(true);
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.getElementsByTagName('script')[0]?.parentNode?.insertBefore(tag, document.getElementsByTagName('script')[0]);
    }
  }, []);

  if (!sessionId) return null;

  return isDM
    ? <DMControls sessionId={sessionId} apiReady={apiReady} />
    : <PlayerRadio sessionId={sessionId} apiReady={apiReady} />;
};

export default MusicPlayer;
