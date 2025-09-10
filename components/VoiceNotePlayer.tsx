import React, { useState, useRef, useEffect, useCallback } from 'react';
import { PlayIcon } from './icons/PlayIcon';
import { PauseIcon } from './icons/PauseIcon';

interface VoiceNotePlayerProps {
  audioData: {
    base64: string;
    duration: number;
    mimeType: string;
    waveform?: number[];
  };
  isUserMessage: boolean;
  isPreview?: boolean;
  isLoading?: boolean;
}

const drawWaveform = (
  ctx: CanvasRenderingContext2D, 
  waveform: number[], 
  progress: number, 
  isUser: boolean
) => {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);

  const playedColor = isUser ? 'rgba(255, 255, 255, 1)' : 'rgba(59, 130, 246, 1)'; // white or sky-500
  const unplayedColor = isUser ? 'rgba(255, 255, 255, 0.4)' : 'rgba(14, 165, 233, 0.4)'; // white/40 or sky-500/40

  const barWidth = 2;
  const gap = 1.5;
  const totalBarWidth = barWidth + gap;
  
  waveform.forEach((val, i) => {
    const barHeight = Math.max(2, val * height * 0.9);
    const x = i * totalBarWidth;
    const y = (height - barHeight) / 2;
    
    ctx.fillStyle = (i / waveform.length) * 100 < progress ? playedColor : unplayedColor;
    ctx.fillRect(x, y, barWidth, barHeight);
  });
};

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({ audioData, isUserMessage, isPreview, isLoading }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const isBlobUrl = audioData.base64.startsWith('blob:');
  const audioSrc = isBlobUrl ? audioData.base64 : `data:${audioData.mimeType};base64,${audioData.base64}`;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    
    const updateProgress = () => {
      setCurrentTime(audio.currentTime);
      setProgress((audio.currentTime / audio.duration) * 100);
    };
    
    const onEnded = () => {
      setIsPlaying(false);
      setProgress(100);
      // Don't reset time to 0, let it show full duration
    };

    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('ended', onEnded);
    
    return () => {
      audio.removeEventListener('timeupdate', updateProgress);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !audioData.waveform) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Set canvas size for high-DPI screens
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    
    drawWaveform(ctx, audioData.waveform, progress, isUserMessage);
  }, [audioData.waveform, progress, isUserMessage]);


  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (audioRef.current) {
        if (audioRef.current.ended) {
            audioRef.current.currentTime = 0;
            audioRef.current.play();
            setIsPlaying(true);
        } else if (isPlaying) {
            audioRef.current.pause();
            setIsPlaying(false);
        } else {
            audioRef.current.play();
            setIsPlaying(true);
        }
    }
  };
  
  const togglePlaybackRate = (e: React.MouseEvent) => {
    e.stopPropagation();
    const rates = [1, 1.5, 2];
    const currentIndex = rates.indexOf(playbackRate);
    const nextRate = rates[(currentIndex + 1) % rates.length];
    setPlaybackRate(nextRate);
    if (audioRef.current) {
        audioRef.current.playbackRate = nextRate;
    }
  };

  const handleScrub = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio) return;

    const rect = canvas.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const newProgress = Math.max(0, Math.min(1, offsetX / rect.width));
    const newTime = newProgress * audio.duration;
    
    audio.currentTime = newTime;
    setProgress(newProgress * 100);
    setCurrentTime(newTime);
  }, []);

  const formatTime = (timeInSeconds: number) => {
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = Math.floor(timeInSeconds % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const playerColorClass = isUserMessage ? 'text-white' : 'text-slate-600';

  return (
    <div className={`relative flex items-center gap-2 p-2 w-64 ${playerColorClass}`} onClick={(e) => e.stopPropagation()}>
      {isLoading && (
        <div className="absolute inset-0 bg-black/50 rounded-lg flex items-center justify-center z-10">
          <div className="w-6 h-6 border-2 border-white/50 border-t-white rounded-full animate-spin"></div>
        </div>
      )}
      <audio ref={audioRef} src={audioSrc} preload="auto" />
      <button onClick={togglePlay} className="flex-shrink-0 p-1">
        {isPlaying ? <PauseIcon className="w-8 h-8" /> : <PlayIcon className="w-8 h-8" />}
      </button>
      <div className="flex-grow flex flex-col justify-center gap-1.5 w-full">
        <canvas 
          ref={canvasRef}
          className="w-full h-8 cursor-pointer rounded"
          onClick={handleScrub}
        />
        <div className="text-xs opacity-80 flex justify-between items-center">
          <span>{formatTime(audioData.duration)}</span>
           {!isPreview && (
              <button onClick={togglePlaybackRate} className="font-bold w-10 text-center text-xs bg-black/10 hover:bg-black/20 rounded-full px-2 py-0.5 transition-colors">
                  {playbackRate}x
              </button>
           )}
        </div>
      </div>
    </div>
  );
};