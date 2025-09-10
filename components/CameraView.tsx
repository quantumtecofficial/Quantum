import React, { useState, useRef, useEffect, useCallback } from 'react';
import { CloseIcon } from './icons/CloseIcon';
import { SendIcon } from './icons/SendIcon';
import { RefreshIcon } from './icons/RefreshIcon';

interface CameraViewProps {
  onClose: () => void;
  onPhotoTaken: (photoFile: File) => void;
}

// Helper to convert data URL to File
const dataURLtoFile = (dataurl: string, filename: string): File => {
  const arr = dataurl.split(',');
  const mimeMatch = arr[0].match(/:(.*?);/);
  if (!mimeMatch) {
    throw new Error('Invalid data URL');
  }
  const mime = mimeMatch[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], filename, { type: mime });
};

export const CameraView: React.FC<CameraViewProps> = ({ onClose, onPhotoTaken }) => {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const startCamera = useCallback(async () => {
    // Stop any existing stream before starting a new one
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    setCapturedImage(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setError(null);
    } catch (err) {
      console.error("Error accessing camera:", err);
      setError("Could not access the camera. Please check your browser permissions.");
    }
  }, []);

  useEffect(() => {
    startCamera();
    return () => {
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [startCamera]);

  const handleTakePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
      setIsFlashing(true);
      setTimeout(() => setIsFlashing(false), 300);

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      context?.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
      const dataUrl = canvas.toDataURL('image/jpeg');
      setCapturedImage(dataUrl);
      stream?.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  const handleRetake = () => {
    startCamera();
  };

  const handleSendPhoto = () => {
    if (capturedImage) {
      const photoFile = dataURLtoFile(capturedImage, `photo-${Date.now()}.jpg`);
      onPhotoTaken(photoFile);
    }
  };

  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col items-center justify-center animate-fade-in" role="dialog" aria-modal="true">
      <canvas ref={canvasRef} className="hidden" />

      {/* Main View Area */}
      <div className="w-full h-full flex items-center justify-center">
        {capturedImage ? (
          <img src={capturedImage} alt="Captured preview" className="max-w-full max-h-full object-contain animate-fade-in" />
        ) : (
          <video ref={videoRef} autoPlay playsInline className={`w-full h-full object-cover ${error ? 'hidden' : ''}`} />
        )}
      </div>

      {/* Flash Effect */}
      <div className={`absolute inset-0 bg-white transition-opacity duration-300 pointer-events-none ${isFlashing ? 'opacity-80' : 'opacity-0'}`} />

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-white text-center p-4 bg-black/80">
          <p className="text-lg font-semibold">Camera Error</p>
          <p>{error}</p>
          <button onClick={onClose} className="mt-4 px-4 py-2 bg-slate-700 rounded-lg">Close</button>
        </div>
      )}

      {/* Controls */}
      <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-center p-4">
        {capturedImage ? (
          <div className="flex items-center justify-between w-full max-w-xs">
            <button onClick={handleRetake} className="flex items-center gap-2 text-white font-semibold p-3 rounded-full bg-black/40 hover:bg-black/60 transition-colors" aria-label="Retake photo">
              <RefreshIcon className="w-6 h-6" />
              Retake
            </button>
            <button onClick={handleSendPhoto} className="p-4 rounded-full bg-sky-500 text-white flex items-center justify-center hover:bg-sky-600 transition-colors ring-4 ring-sky-500/30 shadow-lg" aria-label="Send photo">
              <SendIcon className="w-7 h-7" />
            </button>
          </div>
        ) : (
          <button 
            onClick={handleTakePhoto} 
            className="w-20 h-20 rounded-full bg-white/30 border-4 border-white backdrop-blur-sm disabled:opacity-50 transition-transform active:scale-95 shadow-lg" 
            aria-label="Take photo"
            disabled={!!error || !stream}
          />
        )}
      </div>
      
      <button onClick={onClose} className="absolute top-4 right-4 text-white bg-black/50 p-2 rounded-full hover:bg-black/75 transition-colors z-10" aria-label="Close camera">
        <CloseIcon className="w-6 h-6" />
      </button>
    </div>
  );
};
