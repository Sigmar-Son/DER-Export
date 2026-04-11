import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Music, Play, Pause, Volume2, VolumeX, Link, X } from 'lucide-react';

/**
 * MusicPlayer - YouTube Audio Player für Hintergrundmusik
 * Design: Amber/Rot/Gold passend zum Gesamtbild
 */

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

const MusicPlayer = ({ sessionData, onMusicStateChange }) => {
  const isDM = sessionData?.role === 'dm';
  const playerRef = useRef(null);
  const progressRef = useRef(null);
  const playerContainerRef = useRef(null);
  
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
  const [apiReady, setApiReady] = useState(false);

  // YouTube IFrame API laden
  useEffect(() => {
    if (window.YT && window.YT.Player) {
      setApiReady(true);
      return;
    }
    
    // Callback für API ready
    window.onYouTubeIframeAPIReady = () => {
      setApiReady(true);
    };
    
    // Script laden falls noch nicht vorhanden
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }
  }, []);

  // Player erstellen wenn API ready und videoId gesetzt
  useEffect(() => {
    if (!videoId || !apiReady) return;
    
    setIsLoading(true);
    setError(null);
    setIsPlayerReady(false);
    
    // Alten Player zerstören
    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch (e) {}
      playerRef.current = null;
    }

    // Warte kurz damit DOM bereit ist
    const timer = setTimeout(() => {
      try {
        playerRef.current = new window.YT.Player('yt-player-container', {
          height: '1',
          width: '1',
          videoId: videoId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              setIsPlayerReady(true);
              setIsLoading(false);
              const dur = event.target.getDuration();
              setDuration(dur || 0);
              event.target.setVolume(volume);
              
              try {
                const videoData = event.target.getVideoData();
                if (videoData?.title) {
                  setVideoTitle(videoData.title);
                }
              } catch (e) {}
            },
            onStateChange: (event) => {
              if (event.data === window.YT.PlayerState.ENDED) {
                setIsPlaying(false);
                setCurrentTime(0);
              } else if (event.data === window.YT.PlayerState.PLAYING) {
                setIsPlaying(true);
                // Update duration wenn es sich geändert hat
                const dur = event.target.getDuration();
                if (dur && dur !== duration) setDuration(dur);
              } else if (event.data === window.YT.PlayerState.PAUSED) {
                setIsPlaying(false);
              }
            },
            onError: (event) => {
              setIsLoading(false);
              setError('Video konnte nicht geladen werden (Code: ' + event.data + ')');
            }
          }
        });
      } catch (e) {
        setIsLoading(false);
        setError('Player konnte nicht erstellt werden');
      }
    }, 100);
    
    return () => {
      clearTimeout(timer);
    };
  }, [videoId, apiReady]);

  // Cleanup bei Unmount
  useEffect(() => {
    return () => {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch (e) {}
      }
    };
  }, []);

  // Zeit-Update
  useEffect(() => {
    if (!isPlayerReady || !playerRef.current) return;
    
    const interval = setInterval(() => {
      try {
        if (playerRef.current?.getCurrentTime) {
          const time = playerRef.current.getCurrentTime();
          setCurrentTime(time || 0);
        }
      } catch (e) {}
    }, 250);
    
    return () => clearInterval(interval);
  }, [isPlayerReady]);

  // Volume
  useEffect(() => {
    if (!playerRef.current || !isPlayerReady) return;
    try {
      playerRef.current.setVolume(isMuted ? 0 : volume);
    } catch (e) {}
  }, [volume, isMuted, isPlayerReady]);

  const handleLoadUrl = useCallback(() => {
    const id = extractVideoId(urlInput);
    if (id) {
      setVideoId(id);
      setCurrentTime(0);
      setIsPlaying(false);
      setVideoTitle('');
    } else {
      setError('Ungültiger YouTube-Link');
    }
  }, [urlInput]);

  const togglePlay = useCallback(() => {
    if (!playerRef.current || !isPlayerReady) return;
    try {
      if (isPlaying) {
        playerRef.current.pauseVideo();
      } else {
        playerRef.current.playVideo();
      }
    } catch (e) {}
  }, [isPlaying, isPlayerReady]);

  const handleSeek = useCallback((e) => {
    if (!playerRef.current || !isPlayerReady || !duration) return;
    
    const rect = progressRef.current.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const newTime = percent * duration;
    
    try {
      playerRef.current.seekTo(newTime, true);
      setCurrentTime(newTime);
    } catch (e) {}
  }, [duration, isPlayerReady]);

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleRemove = useCallback(() => {
    if (playerRef.current) {
      try {
        playerRef.current.stopVideo();
        playerRef.current.destroy();
      } catch (e) {}
      playerRef.current = null;
    }
    setVideoId(null);
    setVideoTitle('');
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setIsPlayerReady(false);
    setUrlInput('');
    setError(null);
  }, []);

  if (!isDM) return null;

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="bg-gradient-to-br from-amber-900/90 to-red-900/80 rounded-xl border-2 border-amber-600/60 p-4 mb-4 shadow-xl">
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <Music className="w-5 h-5 text-amber-300" />
        <h3 className="text-amber-100 font-semibold text-sm">Hintergrundmusik</h3>
      </div>

      {/* Hidden YouTube Player */}
      <div id="yt-player-container" ref={playerContainerRef} style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px' }} />

      {/* URL Input */}
      <div className="flex gap-2 mb-3">
        <div className="flex-1 relative">
          <Link className="w-4 h-4 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={urlInput}
            onChange={(e) => { setUrlInput(e.target.value); setError(null); }}
            onKeyDown={(e) => e.key === 'Enter' && handleLoadUrl()}
            placeholder="YouTube-Link einfügen..."
            className="w-full pl-9 pr-3 py-2 bg-amber-950/60 border border-amber-700/60 rounded-lg text-sm text-amber-100 placeholder-amber-500/70 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500"
            data-testid="music-url-input"
          />
        </div>
        <button
          onClick={handleLoadUrl}
          disabled={!urlInput || isLoading}
          className="px-4 py-2 bg-amber-700 hover:bg-amber-600 disabled:bg-amber-900/50 disabled:text-amber-600 disabled:cursor-not-allowed text-amber-100 rounded-lg text-sm font-medium transition-colors border border-amber-600/50"
          data-testid="music-load-btn"
        >
          {isLoading ? '...' : 'Laden'}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="text-red-300 text-xs mb-2 bg-red-900/30 px-2 py-1 rounded">{error}</div>
      )}

      {/* Player Controls */}
      {videoId && (
        <div className="space-y-3">
          {/* Titel */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-amber-200 text-xs truncate flex-1" title={videoTitle || 'Lädt...'}>
              {videoTitle || (isLoading ? 'Lädt...' : 'Video')}
            </p>
            <button
              onClick={handleRemove}
              className="p-1.5 text-amber-400 hover:text-red-400 hover:bg-red-900/30 rounded transition-colors"
              title="Entfernen"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Progress Bar */}
          <div
            ref={progressRef}
            onClick={handleSeek}
            className="relative h-3 bg-amber-950/60 rounded-full cursor-pointer group border border-amber-700/40 overflow-hidden"
            data-testid="music-progress-bar"
          >
            {/* Hintergrund-Glanz */}
            <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent rounded-full" />
            
            {/* Progress Fill */}
            <div
              className="absolute left-0 top-0 h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full transition-all duration-100"
              style={{ width: `${progressPercent}%` }}
            />
            
            {/* Seek Handle */}
            <div
              className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-amber-300 border-2 border-amber-100 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ left: `calc(${progressPercent}% - 8px)` }}
            />
          </div>

          {/* Zeit-Anzeige */}
          <div className="flex justify-between text-xs text-amber-400">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-4">
            {/* Play/Pause */}
            <button
              onClick={togglePlay}
              disabled={!isPlayerReady}
              className="w-11 h-11 flex items-center justify-center bg-gradient-to-br from-amber-600 to-red-700 hover:from-amber-500 hover:to-red-600 disabled:from-amber-900 disabled:to-amber-900 disabled:text-amber-700 rounded-full text-amber-100 transition-all shadow-lg border border-amber-500/50"
              data-testid="music-play-btn"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>

            {/* Volume */}
            <div className="flex items-center gap-2 flex-1">
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="text-amber-400 hover:text-amber-200 transition-colors p-1"
                data-testid="music-mute-btn"
              >
                {isMuted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <input
                type="range"
                min="0"
                max="100"
                value={isMuted ? 0 : volume}
                onChange={(e) => { setVolume(Number(e.target.value)); setIsMuted(false); }}
                className="flex-1 h-2 rounded-lg appearance-none cursor-pointer bg-amber-950/60 accent-amber-500"
                style={{
                  background: `linear-gradient(to right, #f59e0b ${isMuted ? 0 : volume}%, #451a03 ${isMuted ? 0 : volume}%)`
                }}
                data-testid="music-volume-slider"
              />
              <span className="text-xs text-amber-400 w-8 text-right font-medium">{isMuted ? 0 : volume}%</span>
            </div>
          </div>
        </div>
      )}

      {/* Leerer Zustand */}
      {!videoId && !isLoading && (
        <div className="text-center py-3 text-amber-500/70 text-xs italic">
          Füge einen YouTube-Link ein um Musik abzuspielen
        </div>
      )}
    </div>
  );
};

export default MusicPlayer;
