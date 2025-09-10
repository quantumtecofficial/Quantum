import React, { useRef, useEffect } from 'react';

interface WaveformProps {
  audioStream: MediaStream | null;
  isPaused: boolean;
}

export const Waveform: React.FC<WaveformProps> = ({ audioStream, isPaused }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const animationFrameId = useRef<number | null>(null);

  useEffect(() => {
    if (!audioStream) return;
    
    // Initialize AudioContext and Analyser only once
    if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        analyserRef.current = audioContextRef.current.createAnalyser();
        analyserRef.current.fftSize = 256;
    }
    
    // Create or reconnect the source node
    if (sourceRef.current) {
        sourceRef.current.disconnect();
    }
    sourceRef.current = audioContextRef.current.createMediaStreamSource(audioStream);
    sourceRef.current.connect(analyserRef.current);

    const analyser = analyserRef.current;
    const canvas = canvasRef.current;
    if (!canvas || !analyser) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    const canvasCtx = canvas.getContext('2d');

    const draw = () => {
      if (!canvasCtx || !analyser) return;

      animationFrameId.current = requestAnimationFrame(draw);

      analyser.getByteFrequencyData(dataArray);

      canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
      
      const barWidth = (canvas.width / bufferLength) * 2.5;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        // Scale bar height, use a power function to make small values more visible
        const barHeight = Math.pow(dataArray[i] / 255, 2.5) * canvas.height;
        
        const barColor = isPaused ? '#94a3b8' : `rgba(59, 130, 246, 0.7)`; // slate-400 or blue-500 with alpha
        canvasCtx.fillStyle = barColor;
        canvasCtx.fillRect(x, (canvas.height - barHeight) / 2, barWidth, barHeight);

        x += barWidth + 1;
      }
    };

    draw();

    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      // Don't close the AudioContext here, as the stream might be used by other components
      // And the stream itself is managed by the parent component (App.tsx)
    };
  }, [audioStream, isPaused]);

  return <canvas ref={canvasRef} width="300" height="40" className="transition-all duration-300" />;
};