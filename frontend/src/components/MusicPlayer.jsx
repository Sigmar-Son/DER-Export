import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Music, Play, Pause, Volume2, VolumeX, Link, X } from 'lucide-react';

/**
 * MusicPlayer - YouTube Audio Player für Hintergrundmusik
 * 
 * Features:
 * - DM kann YouTube-Link einfügen
 * - Play/Pause Kontrolle
 * - Lautstärkeregler
 * - Spulen/Seeking im Video
 * - Kein Autoplay
 * - Kein automatisches Laden wenn Song zu Ende
 */

const extractVideoId = (url) => {
  if (!url) return null;
  
  // Standard YouTube URLs
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/ // Direkte Video-ID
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
  
  // State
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

  // YouTube IFrame API laden
  useEffect(() => {
    if (window.YT) return;
    
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    const firstScriptTag = document.getElementsByTagName('script')[0];
    firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    
    window.onYouTubeIframeAPIReady = () => {
      console.log('YouTube IFrame API ready');
    };
  }, []);

  // Player initialisieren wenn videoId gesetzt wird
  useEffect(() => {
    if (!videoId || !window.YT || !window.YT.Player) return;
    
    setIsLoading(true);
    setError(null);
    setIsPlayerReady(false);
    
    // Alten Player zerstören
    if (playerRef.current) {
      playerRef.current.destroy();
      playerRef.current = null;
    }
    
    // Neuen Player erstellen
    playerRef.current = new window.YT.Player('youtube-player', {
      height: '0',
      width: '0',
      videoId: videoId,
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
        rel: 0,
        showinfo: 0,
      },
      events: {
        onReady: (event) => {
          setIsPlayerReady(true);
          setIsLoading(false);
          setDuration(event.target.getDuration());
          event.target.setVolume(volume);
          
          // Video-Titel holen (falls verfügbar)
          const videoData = event.target.getVideoData();
          if (videoData?.title) {
            setVideoTitle(videoData.title);
          }
        },
        onStateChange: (event) => {
          // 0 = ended, 1 = playing, 2 = paused
          if (event.data === window.YT.PlayerState.ENDED) {
            setIsPlaying(false);
            setCurrentTime(0);
          } else if (event.data === window.YT.PlayerState.PLAYING) {
            setIsPlaying(true);
          } else if (event.data === window.YT.PlayerState.PAUSED) {
            setIsPlaying(false);
          }
        },
        onError: (event) => {
          setIsLoading(false);
          setError('Video konnte nicht geladen werden');
          console.error('YouTube Player Error:', event.data);
        }
      }
    });
    
    return () => {
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [videoId]);

  // Zeit-Update Interval
  useEffect(() => {
    if (!isPlaying || !playerRef.current) return;
    
    const interval = setInterval(() => {
      if (playerRef.current?.getCurrentTime) {
        setCurrentTime(playerRef.current.getCurrentTime());
      }
    }, 500);
    
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Volume ändern
  useEffect(() => {
    if (playerRef.current?.setVolume) {
      playerRef.current.setVolume(isMuted ? 0 : volume);
    }
  }, [volume, isMuted]);

  // Link laden
  const handleLoadUrl = useCallback(() => {
    const id = extractVideoId(urlInput);
    if (id) {
      setVideoId(id);
      setCurrentTime(0);
      setIsPlaying(false);
    } else {
      setError('Ungültiger YouTube-Link');
    }
  }, [urlInput]);

  // Play/Pause
  const togglePlay = useCallback(() => {
    if (!playerRef.current || !isPlayerReady) return;
    
    if (isPlaying) {
      playerRef.current.pauseVideo();
    } else {
      playerRef.current.playVideo();
    }
  }, [isPlaying, isPlayerReady]);

  // Seeking
  const handleSeek = useCallback((e) => {
    if (!playerRef.current || !isPlayerReady || !duration) return;
    
    const rect = progressRef.current.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    const newTime = percent * duration;
    
    playerRef.current.seekTo(newTime, true);
    setCurrentTime(newTime);
  }, [duration, isPlayerReady]);

  // Zeit formatieren
  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Video entfernen
  const handleRemove = useCallback(() => {
    if (playerRef.current) {
      playerRef.current.stopVideo();
      playerRef.current.destroy();
      playerRef.current = null;
    }
    setVideoId(null);
    setVideoTitle('');
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setIsPlayerReady(false);
    setUrlInput('');
  }, []);

  // Nur für DM anzeigen (erstmal)
  if (!isDM) return null;

  return (
    <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl border border-slate-600 p-4 mb-4 shadow-lg">
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <Music className="w-5 h-5 text-amber-400" />
        <h3 className="text-amber-200 font-semibold text-sm">Hintergrundmusik</h3>
      </div>

      {/* Hidden YouTube Player */}
      <div id="youtube-player" style={{ display: 'none' }} />

      {/* URL Input */}
      <div className="flex gap-2 mb-3">
        <div className="flex-1 relative">
          <Link className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={urlInput}
            onChange={(e) => { setUrlInput(e.target.value); setError(null); }}
            onKeyDown={(e) => e.key === 'Enter' && handleLoadUrl()}
            placeholder="YouTube-Link einfügen..."
            className="w-full pl-9 pr-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            data-testid="music-url-input"
          />
        </div>
        <button
          onClick={handleLoadUrl}
          disabled={!urlInput || isLoading}
          className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-600 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
          data-testid="music-load-btn"
        >
          {isLoading ? '...' : 'Laden'}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="text-red-400 text-xs mb-2">{error}</div>
      )}

      {/* Player Controls (nur wenn Video geladen) */}
      {videoId && (
        <div className="space-y-3">
          {/* Titel */}
          {videoTitle && (
            <div className="flex items-center justify-between">
              <p className="text-slate-300 text-xs truncate flex-1" title={videoTitle}>
                {videoTitle}
              </p>
              <button
                onClick={handleRemove}
                className="p-1 text-slate-400 hover:text-red-400 transition-colors"
                title="Entfernen"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Progress Bar */}
          <div
            ref={progressRef}
            onClick={handleSeek}
            className="relative h-2 bg-slate-700 rounded-full cursor-pointer group"
            data-testid="music-progress-bar"
          >
            <div
              className="absolute left-0 top-0 h-full bg-amber-500 rounded-full transition-all"
              style={{ width: duration ? `${(currentTime / duration) * 100}%` : '0%' }}
            />
            <div
              className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-amber-400 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ left: duration ? `calc(${(currentTime / duration) * 100}% - 6px)` : '0' }}
            />
          </div>

          {/* Zeit-Anzeige */}
          <div className="flex justify-between text-xs text-slate-400">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-4">
            {/* Play/Pause */}
            <button
              onClick={togglePlay}
              disabled={!isPlayerReady}
              className="w-10 h-10 flex items-center justify-center bg-amber-600 hover:bg-amber-700 disabled:bg-slate-600 rounded-full text-white transition-colors"
              data-testid="music-play-btn"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>

            {/* Volume */}
            <div className="flex items-center gap-2 flex-1">
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="text-slate-400 hover:text-white transition-colors"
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
                className="flex-1 h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-amber-500"
                data-testid="music-volume-slider"
              />
              <span className="text-xs text-slate-400 w-8 text-right">{isMuted ? 0 : volume}%</span>
            </div>
          </div>
        </div>
      )}

      {/* Leerer Zustand */}
      {!videoId && !isLoading && (
        <div className="text-center py-2 text-slate-500 text-xs">
          Füge einen YouTube-Link ein um Musik abzuspielen
        </div>
      )}
    </div>
  );
};

export default MusicPlayer;
