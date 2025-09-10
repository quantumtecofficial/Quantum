import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { Message as MessageType, MusicTrack } from '../types';
import { speak, cancel } from '../services/ttsService';
import { PlayIcon } from './icons/PlayIcon';
import { PauseIcon } from './icons/PauseIcon';
import { MusicIcon } from './icons/MusicIcon';
import { VoiceoverIcon } from './icons/VoiceoverIcon';


interface VideoPlayerProps {
  message: MessageType;
}

const musicTracks: Record<MusicTrack, { name: string; url: string }> = {
  uplifting: { name: 'Uplifting', url: 'https://storage.googleapis.com/maker-suite-media/u/2024/05/generative_ai_sfx_001.mp3' },
  cinematic: { name: 'Cinematic', url: 'https://storage.googleapis.com/maker-suite-media/u/2024/05/generative_ai_sfx_002.mp3' },
  chill: { name: 'Chill', url: 'https://storage.googleapis.com/maker-suite-media/u/2024/05/generative_ai_sfx_003.mp3' },
};

export const VideoPlayer: React.FC<VideoPlayerProps> = ({ message }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isIntersecting, setIsIntersecting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const musicRef = useRef<HTMLAudioElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  
  const videoUrl = message.videoData?.[0]?.uri;
  const musicUrl = message.music ? musicTracks[message.music].url : null;
  const voiceoverText = message.voiceover;

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsIntersecting(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );

    const currentContainer = containerRef.current;
    if (currentContainer) {
      observer.observe(currentContainer);
    }

    return () => {
      if (currentContainer) {
        observer.unobserve(currentContainer);
      }
    };
  }, []);

  const handlePlay = useCallback(() => {
    setIsPlaying(true);
    const video = videoRef.current;
    if (!video) return;

    if (musicRef.current) {
        musicRef.current.currentTime = video.currentTime;
        musicRef.current.volume = 0.3;
        musicRef.current.play();
    }
    if (voiceoverText && video.currentTime < 1) {
      speak(voiceoverText, null, {});
    }
  }, [voiceoverText]);

  const handlePause = useCallback(() => {
    setIsPlaying(false);
    musicRef.current?.pause();
    cancel();
  }, []);

  const handleEnded = useCallback(() => {
    setIsPlaying(false);
    if (musicRef.current) {
      musicRef.current.pause();
      musicRef.current.currentTime = 0;
    }
    cancel();
  }, []);

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (video && !isNaN(video.duration)) {
      setCurrentTime(video.currentTime);
      setProgress((video.currentTime / video.duration) * 100);
    }
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (video) {
      setDuration(video.duration);
      setIsLoading(false);
    }
  };
  
  const handleScrubStart = useCallback((e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    const bar = progressBarRef.current;
    const video = videoRef.current;
    const music = musicRef.current;
    if (!bar || !video || isNaN(video.duration)) return;
    
    const wasPlaying = !video.paused;
    if (wasPlaying) {
      video.pause();
    }

    const moveScrubber = (clientX: number) => {
        const rect = bar.getBoundingClientRect();
        const offsetX = clientX - rect.left;
        const newProgress = Math.max(0, Math.min(1, offsetX / rect.width));
        const newTime = newProgress * video.duration;
        
        video.currentTime = newTime;
        if (music) {
            music.currentTime = newTime;
        }
    };

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    moveScrubber(clientX);

    const handleMove = (moveEvent: MouseEvent | TouchEvent) => {
      const moveClientX = 'touches' in moveEvent ? moveEvent.touches[0].clientX : moveEvent.clientX;
      moveScrubber(moveClientX);
    };

    const handleEnd = () => {
      document.removeEventListener('mousemove', handleMove as EventListener);
      document.removeEventListener('mouseup', handleEnd as EventListener);
      document.removeEventListener('touchmove', handleMove as EventListener);
      document.removeEventListener('touchend', handleEnd as EventListener);
      if (wasPlaying) {
        video.play();
      }
    };

    document.addEventListener('mousemove', handleMove as EventListener);
    document.addEventListener('mouseup', handleEnd as EventListener);
    document.addEventListener('touchmove', handleMove as EventListener);
    document.addEventListener('touchend', handleEnd as EventListener);
  }, []);

  useEffect(() => {
    if (!isIntersecting) return;

    const video = videoRef.current;
    if (!video) return;

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      handleEnded();
    };
  }, [isIntersecting, handlePlay, handlePause, handleEnded]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (video) {
        if (video.paused) {
            video.play();
        } else {
            video.pause();
        }
    }
  };

  const formatTime = (timeInSeconds: number) => {
    if (isNaN(timeInSeconds) || timeInSeconds === 0) return '0:00';
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = Math.floor(timeInSeconds % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  if (!videoUrl) return null;

  return (
    <div ref={containerRef} className="relative group w-full aspect-video rounded-lg overflow-hidden bg-slate-900">
      {isIntersecting && (
        <>
            <video
                ref={videoRef}
                src={videoUrl}
                playsInline
                className={`w-full h-full object-contain transition-opacity duration-300 ${isLoading ? 'opacity-0' : 'opacity-100'}`}
                aria-label="Generated video"
            />
            {musicUrl && <audio ref={musicRef} src={musicUrl} loop />}
        </>
      )}
      
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-8 h-8 border-4 border-slate-600 border-t-slate-400 rounded-full animate-spin"></div>
        </div>
      )}

      {!isLoading && (
        <>
          <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center" onClick={togglePlay}>
            <button
              className="p-4 bg-white/30 text-white rounded-full backdrop-blur-sm transform transition-transform group-hover:scale-100 scale-75"
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
            >
              {isPlaying ? <PauseIcon className="w-8 h-8" /> : <PlayIcon className="w-8 h-8" />}
            </button>
          </div>

          <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <div 
                ref={progressBarRef}
                onMouseDown={handleScrubStart}
                onTouchStart={handleScrubStart}
                className="w-full h-1.5 bg-white/20 rounded-full cursor-pointer group/progress mb-1.5 hover:h-2 transition-all duration-200"
            >
                <div 
                    style={{ width: `${progress}%` }} 
                    className="h-full bg-white rounded-full relative"
                >
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full opacity-0 group-hover/progress:opacity-100 transition-opacity"></div>
                </div>
            </div>
            <div className="flex justify-between items-center text-white text-xs">
              <div className="flex items-center gap-2">
                {voiceoverText && <span title="Voiceover enabled"><VoiceoverIcon className="w-4 h-4" /></span>}
                {message.music && <span title={`Music: ${musicTracks[message.music].name}`}><MusicIcon className="w-4 h-4" /></span>}
              </div>
              <div className="font-mono tabular-nums">
                  <span>{formatTime(currentTime)}</span> / <span>{formatTime(duration)}</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};