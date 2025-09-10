// Add type definitions for the non-standard SpeechRecognition API to fix TypeScript errors.
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}
interface SpeechRecognitionResultList {
  [index: number]: SpeechRecognitionResult;
  length: number;
}
interface SpeechRecognitionResult {
  [index: number]: SpeechRecognitionAlternative;
  isFinal: boolean;
  length: number;
}
interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}
interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}
declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition;
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
}

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { SendIcon } from './icons/SendIcon';
import { MicrophoneIcon } from './icons/MicrophoneIcon';
import { CameraIcon } from './icons/CameraIcon';
import { CloseIcon } from './icons/CloseIcon';
import { saveRecognitionLang, loadRecognitionLang } from '../services/sttService';
import { Waveform } from './Waveform';
import type { Persona } from '../../personas';
import { StopIcon } from './icons/StopIcon';
import { RecordIcon } from './icons/RecordIcon';
import { TrashIcon } from './icons/TrashIcon';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import { PhotoIcon } from './icons/PhotoIcon';
import { CameraView } from './CameraView';
import { PaperclipIcon } from './icons/PaperclipIcon';
// Fix: Replaced deprecated GoogleGenerativeAI import with the shared 'ai' client instance.
import { ai } from '../services/geminiService';
import type { MusicTrack, Message } from '../types';
import { VoiceoverIcon } from './icons/VoiceoverIcon';
import { MusicIcon } from './icons/MusicIcon';
import { RefreshIcon } from './icons/RefreshIcon';

interface MessageInputProps {
  onSendMessage: (message?: string, images?: File[] | null, options?: { isTranscript?: boolean; audioData?: Message['audioData']; voiceover?: string; music?: MusicTrack | ''; }) => void;
  isLoading: boolean;
  onNotification: (message: string) => void;
  persona: Persona;
  lastBotMessageFailedId?: string;
  onRetryMessage?: (failedBotMessageId: string) => void;
  onNewChat: () => void;
  onResetChat: (skipConfirmation?: boolean) => void;
  onPersonaChange: (personaId: string) => void;
  personas: Persona[];
}

const generateWaveformData = async (audioBlob: Blob): Promise<number[]> => {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const arrayBuffer = await audioBlob.arrayBuffer();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
    const rawData = audioBuffer.getChannelData(0);
    const samples = 100;
    const blockSize = Math.floor(rawData.length / samples);
    const waveformData = [];
    for (let i = 0; i < samples; i++) {
      const blockStart = blockSize * i;
      let sum = 0;
      for (let j = 0; j < blockSize; j++) {
        sum += Math.abs(rawData[blockStart + j]);
      }
      waveformData.push(sum / blockSize);
    }
    const max = Math.max(...waveformData);
    return waveformData.map(d => d / max);
  } catch (error) {
    console.error("Error processing waveform data:", error);
    return new Array(100).fill(0.1);
  }
};

const MAX_IMAGES = 5;

export const MessageInput: React.FC<MessageInputProps> = ({ 
  onSendMessage, 
  isLoading, 
  onNotification,
  persona,
  lastBotMessageFailedId,
  onRetryMessage,
  onNewChat,
  onResetChat,
  onPersonaChange,
  personas,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [showActions, setShowActions] = useState(false);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [voiceover, setVoiceover] = useState('');
  const [music, setMusic] = useState<MusicTrack | ''>('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [voiceMode, setVoiceMode] = useState<'idle' | 'transcribing' | 'recording' | 'transcribing-audio'>('idle');
  const [isCameraViewOpen, setIsCameraViewOpen] = useState(false);
  
  const [isListening, setIsListening] = useState(false);
  const [isSpeechPaused, setIsSpeechPaused] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [manualTranscript, setManualTranscript] = useState('');
  const [isManuallyEditing, setIsManuallyEditing] = useState(false);
  const [recognitionLang, setRecognitionLang] = useState(loadRecognitionLang());
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const transcriptTextAreaRef = useRef<HTMLTextAreaElement>(null);
  const isSpeechRecognitionSupported = typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudio, setRecordedAudio] = useState<{ url: string; blob: Blob; duration: number } | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const isMediaRecorderSupported = typeof window !== 'undefined' && !!window.MediaRecorder;
  const audioStreamRef = useRef<MediaStream | null>(null);
  
  const [isTranscribingAudio, setIsTranscribingAudio] = useState(false);
  const [isSendingVoiceNote, setIsSendingVoiceNote] = useState(false);

  const cleanupAudioStream = useCallback(() => {
    if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach(track => track.stop());
        audioStreamRef.current = null;
    }
  }, []);

  const resetVoiceState = useCallback(() => {
    setIsListening(false);
    if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch(e) {/* ignore */}
        recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);

    setVoiceMode('idle');
    setIsSpeechPaused(false);
    setFinalTranscript('');
    setInterimTranscript('');
    setManualTranscript('');
    setIsManuallyEditing(false);
    setRecordedAudio(null);
    setRecordingDuration(0);
    audioChunksRef.current = [];
    cleanupAudioStream();
    setIsSendingVoiceNote(false);
  }, [cleanupAudioStream]);

  const requestMicrophoneStream = useCallback(async (): Promise<MediaStream | null> => {
    if (audioStreamRef.current) {
        return audioStreamRef.current;
    }
    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const hasMicrophone = devices.some(device => device.kind === 'audioinput');
        if (!hasMicrophone) {
            onNotification("No microphone found. Please connect a microphone and try again.");
            return null;
        }

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioStreamRef.current = stream;
        return stream;
    } catch (err: any) {
        console.error("Error accessing microphone:", err);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
             onNotification("Microphone access is denied. Please enable it in your browser settings.");
        } else if (err.name === 'NotFoundError') {
             onNotification("No microphone found. Please connect a microphone and try again.");
        } else {
             onNotification("Could not access the microphone. It might be in use by another application.");
        }
        resetVoiceState();
        return null;
    }
  }, [onNotification, resetVoiceState]);

  useEffect(() => {
    return () => {
        cleanupAudioStream();
    };
  }, [cleanupAudioStream]);

  // Fix: Moved handleSendTranscript before the useEffect that uses it to prevent a "used before declaration" error.
  const handleSendTranscript = useCallback(() => {
    const transcriptToSend = isManuallyEditing ? manualTranscript.trim() : (finalTranscript + ' ' + interimTranscript).trim();
    if (transcriptToSend) {
        onSendMessage(transcriptToSend, null, { isTranscript: true });
    }
    resetVoiceState();
  }, [finalTranscript, interimTranscript, manualTranscript, isManuallyEditing, onSendMessage, resetVoiceState]);

  useEffect(() => {
    if (voiceMode !== 'transcribing' || !isSpeechRecognitionSupported || !isListening) return;

    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = recognitionLang;
    recognitionRef.current = recognition;

    const processCommand = (transcript: string) => {
        const lowerTranscript = transcript.toLowerCase().trim();
        const commands: { [key: string]: () => void } = {
          'send this message': handleSendTranscript,
          'cancel recording': resetVoiceState,
          'go back': resetVoiceState,
          'new chat': () => { onNewChat(); onNotification("Started a new chat."); },
          'clear conversation': () => { onResetChat(true); onNotification("Conversation cleared."); },
        };

        for (const command of Object.keys(commands)) {
          if (lowerTranscript.startsWith(command)) {
            commands[command]();
            return true;
          }
        }
        
        const personaMatch = lowerTranscript.match(/^switch to (.*)/);
        if (personaMatch) {
            const personaName = personaMatch[1].trim();
            const targetPersona = personas.find(p => p.name.toLowerCase() === personaName);
            if (targetPersona) {
                onPersonaChange(targetPersona.id);
                onNotification(`Switched to ${targetPersona.name}.`);
                return true;
            }
        }
        return false;
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      if (isManuallyEditing) return;
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (isSpeechPaused) setIsSpeechPaused(false);

      let final = '';
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const transcriptPart = event.results[i][0].transcript;
        if (event.results[i].isFinal) final += transcriptPart;
        else interim += transcriptPart;
      }
      
      const combinedTranscript = finalTranscript + final + interim;
      if (processCommand(combinedTranscript)) {
        resetVoiceState();
        return;
      }
      
      setFinalTranscript(prev => prev + final);
      setInterimTranscript(interim);
      
      if (event.results[event.results.length - 1].isFinal) {
        silenceTimerRef.current = window.setTimeout(() => setIsSpeechPaused(true), 2000);
      }
    };
    
    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error('Speech recognition error:', event.error);
      // Don't show notification for 'no-speech' as it's common.
      if (event.error === 'no-speech') return;
      
      let message = "An unknown speech recognition error occurred.";
      switch (event.error) {
          case 'not-allowed':
          case 'service-not-allowed':
              message = "Speech recognition is disabled. Please check your browser settings.";
              break;
          case 'audio-capture':
              message = "There was a problem with your microphone. It might be disconnected or used by another app.";
              break;
          case 'network':
              message = "A network error occurred during speech recognition.";
              break;
      }
      onNotification(message);
      resetVoiceState();
    };

    recognition.onend = () => {
       // Only restart if it was actively listening and not manually stopped.
       if (voiceMode === 'transcribing' && isListening) {
           try { recognitionRef.current?.start(); } catch(e) {/* Fails silently on rapid stop/start */}
       }
    };
    
    try {
        recognition.start();
    } catch(e) {
        console.error("Failed to start recognition:", e);
        if (e instanceof DOMException && e.name === 'InvalidStateError') {
            // Already started, ignore.
        } else {
            resetVoiceState();
        }
    }

    return () => {
        if (recognitionRef.current) {
            recognitionRef.current.onend = null; // Prevent restart on cleanup
            try { recognitionRef.current.stop(); } catch(e) {/* ignore */}
            recognitionRef.current = null;
        }
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    }
  }, [voiceMode, isSpeechRecognitionSupported, recognitionLang, isManuallyEditing, onNotification, resetVoiceState, isListening, onNewChat, onResetChat, onPersonaChange, personas, handleSendTranscript, finalTranscript]);
  
  const handleStartRecording = useCallback(async () => {
    if (!isMediaRecorderSupported) {
        onNotification("Voice note recording is not supported in your browser.");
        return;
    }
    const stream = await requestMicrophoneStream();
    if (!stream) return;
    
    audioChunksRef.current = [];
    setRecordedAudio(null);

    const recorder = new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;
    recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
    recorder.onstop = () => {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      const audioUrl = URL.createObjectURL(audioBlob);
      const audioData = { url: audioUrl, blob: audioBlob, duration: recordingDuration };
      setRecordedAudio(audioData);
      cleanupAudioStream();
    };

    recorder.start();
    setIsRecording(true);
    setRecordingDuration(0);
    recordingTimerRef.current = window.setInterval(() => setRecordingDuration(prev => prev + 1), 1000);
  }, [isMediaRecorderSupported, onNotification, recordingDuration, requestMicrophoneStream, cleanupAudioStream]);

  const handleStopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
  }, []);
  
  const handleStartTranscription = useCallback(async () => {
    if (isLoading) return;
    if (!isSpeechRecognitionSupported) {
      onNotification("Sorry, your browser doesn't support speech recognition.");
      return;
    }
    const stream = await requestMicrophoneStream();
    if (stream) {
      setVoiceMode('transcribing');
      setIsListening(true);
    }
  }, [isLoading, isSpeechRecognitionSupported, onNotification, requestMicrophoneStream]);
  
  const handleStartVoiceNote = useCallback(() => {
    if (isLoading) return;
    if (!isMediaRecorderSupported) {
      onNotification("Sorry, your browser doesn't support voice note recording.");
      return;
    }
    setShowActions(false);
    setVoiceMode('recording');
    handleStartRecording();
  }, [isLoading, isMediaRecorderSupported, onNotification, handleStartRecording]);

  const handleRecognitionLangChange = useCallback(() => {
    const newLang = recognitionLang === 'en-US' ? 'hi-IN' : 'en-US';
    setRecognitionLang(newLang);
    saveRecognitionLang(newLang);
  }, [recognitionLang]);

  const handleBeginManualEdit = () => {
    if (!isListening) return;
    const currentTranscript = (finalTranscript + ' ' + interimTranscript).trim();
    setIsManuallyEditing(true);
    setManualTranscript(currentTranscript);
    setIsListening(false); // This will stop recognition via the onend handler logic
    setTimeout(() => transcriptTextAreaRef.current?.focus(), 100);
  };
  
  const handleSendVoiceNote = useCallback(async () => {
    if (!recordedAudio) return;
    setIsSendingVoiceNote(true);

    try {
        const waveform = await generateWaveformData(recordedAudio.blob);
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64 = (reader.result as string).split(',')[1];
            const audioData = { base64, mimeType: recordedAudio.blob.type, duration: recordedAudio.duration, waveform };
            onSendMessage(undefined, null, { audioData });
            resetVoiceState();
        };
        reader.onerror = () => {
            onNotification("Failed to process voice note.");
            resetVoiceState();
        };
        reader.readAsDataURL(recordedAudio.blob);
    } catch (e) {
        console.error("Failed to generate waveform or send voice note:", e);
        onNotification("An error occurred while preparing the voice note.");
        resetVoiceState();
    }
}, [recordedAudio, onSendMessage, resetVoiceState, onNotification]);

  // Fix: Rewrote function to use modern, correct Gemini API patterns.
  const handleTranscribeAudio = useCallback(async () => {
    if (!recordedAudio) return;
    setIsTranscribingAudio(true);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () =>
          resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(recordedAudio.blob);
      });

      const audioPart = {
        inlineData: { data: base64, mimeType: recordedAudio.blob.type },
      };

      const result = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: [{ text: 'Transcribe this audio.' }, audioPart] },
      });

      const text = result.text;

      setVoiceMode('transcribing-audio');
      setManualTranscript(text);
      setIsManuallyEditing(true);
    } catch (error) {
      console.error('Error transcribing audio:', error);
      onNotification('Failed to transcribe audio. Please try again.');
    } finally {
      setIsTranscribingAudio(false);
    }
  }, [recordedAudio, onNotification]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
  }, []);

  const handlePhotoTaken = useCallback((photoFile: File) => {
    onSendMessage('', [photoFile]);
    setIsCameraViewOpen(false);
  }, [onSendMessage]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 128)}px`;
    }
  }, [inputValue]);
  
  const removeImage = useCallback((indexToRemove: number) => {
    setImageFiles(prev => prev.filter((_, index) => index !== indexToRemove));
    setImagePreviews(prev => prev.filter((_, index) => index !== indexToRemove));
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);
  
  const clearAllImages = useCallback(() => {
    setImageFiles([]);
    setImagePreviews([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const handleSubmit = useCallback((e?: React.FormEvent) => {
    e?.preventDefault();
    if ((inputValue.trim() || imageFiles.length > 0) && !isLoading) {
      onSendMessage(inputValue, imageFiles, { voiceover, music });
      setInputValue('');
      clearAllImages();
      setVoiceover('');
      setMusic('');
      setShowActions(false);
    }
  }, [inputValue, imageFiles, isLoading, onSendMessage, clearAllImages, voiceover, music]);
  
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    const newFiles = Array.from(files);
    
    const maxAllowed = persona.isVideoGenerator ? 1 : MAX_IMAGES;
    const maxMessage = persona.isVideoGenerator 
        ? `You can only attach ${maxAllowed} image for video generation.` 
        : `You can only upload a maximum of ${maxAllowed} images.`;

    if (imageFiles.length + newFiles.length > maxAllowed) {
        onNotification(maxMessage);
        if (event.target) event.target.value = '';
        return;
    }

    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const validFiles = newFiles.filter(file => {
      if (!allowedMimeTypes.includes(file.type)) {
        onNotification(`File type not supported: ${file.name}. Please use JPG, PNG, GIF, or WebP.`);
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) {
      if (event.target) event.target.value = '';
      return;
    }

    setImageFiles(prev => [...prev, ...validFiles]);

    validFiles.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreviews(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });

    if (event.target) event.target.value = '';
  };

  const fullTranscript = (finalTranscript + ' ' + interimTranscript).trim();
  const formatDuration = (seconds: number) => new Date(seconds * 1000).toISOString().substr(14, 5);
  
  const renderLockedRecordUI = () => (
    <div className="flex flex-col h-full items-center justify-between">
        <div className="flex-grow flex flex-col items-center justify-center relative w-full">
            <div className="absolute inset-0 flex items-center justify-center -z-10">
                <Waveform audioStream={audioStreamRef.current} isPaused={!isRecording} />
            </div>
            {recordedAudio ? (
                <div className="w-full max-w-sm px-4">
                    <VoiceNotePlayer 
                      audioData={{ base64: recordedAudio.url, duration: recordedAudio.duration, mimeType: 'audio/webm', waveform: [] }} 
                      isUserMessage={true} 
                      isPreview={true} 
                      isLoading={isTranscribingAudio || isSendingVoiceNote}
                    />
                </div>
            ) : (
                <div className='relative flex items-center justify-center'>
                    <span className="text-2xl font-mono text-center text-red-500 bg-black/10 backdrop-blur-sm px-3 py-1 rounded-lg tabular-nums">{formatDuration(recordingDuration)}</span>
                </div>
            )}
        </div>
        <div className="flex items-center justify-between w-full">
            <button onClick={() => { handleStopRecording(); resetVoiceState(); }} className="p-3 text-sm font-semibold text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] rounded-full" aria-label="Delete recording"><TrashIcon className="w-6 h-6" /></button>
            <div className="flex-grow flex items-center justify-center gap-4">
                {isRecording ? (
                    <button onClick={handleStopRecording} className="w-16 h-16 rounded-full bg-red-500 text-white flex items-center justify-center transition-all duration-300 animate-pulse" aria-label="Stop recording"><StopIcon className="w-8 h-8" /></button>
                ) : recordedAudio ? (
                    <button onClick={handleTranscribeAudio} disabled={isTranscribingAudio || isSendingVoiceNote} className="px-4 py-2 text-sm font-semibold text-[rgb(var(--muted-foreground))] bg-[rgb(var(--secondary))] hover:bg-[rgb(var(--accent))] rounded-md disabled:opacity-50">
                        {isTranscribingAudio ? 'Transcribing...' : 'Transcribe'}
                    </button>
                ) : <div className="w-16 h-16"></div>}
            </div>
            <button onClick={handleSendVoiceNote} disabled={!recordedAudio || isTranscribingAudio || isSendingVoiceNote} className="bg-[rgb(var(--primary))] text-white rounded-full p-3 hover:bg-sky-600 disabled:opacity-50 transition-colors" aria-label="Send voice note"><SendIcon className="w-6 h-6" /></button>
        </div>
    </div>
  );
  
  const renderTranscriptionAudioUI = () => (
    <>
        <div className="flex-grow flex flex-col items-center justify-center relative">
            <textarea
                ref={transcriptTextAreaRef}
                value={manualTranscript}
                onChange={(e) => setManualTranscript(e.target.value)}
                className="w-full h-full bg-transparent text-center text-[rgb(var(--foreground))] text-lg p-4 resize-none focus:outline-none"
                aria-label="Edit transcript"
            />
        </div>
        <div className="flex items-center justify-between gap-4">
            <button onClick={resetVoiceState} className="px-4 py-2 text-sm font-semibold text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] rounded-md">Cancel</button>
            <div className="flex-grow"></div>
            <button
                onClick={() => onSendMessage(manualTranscript, null, { isTranscript: true })}
                disabled={!manualTranscript.trim()}
                className="bg-[rgb(var(--primary))] text-white rounded-full p-3 hover:bg-sky-600 disabled:opacity-50 transition-colors"
                aria-label="Send transcript"
            >
                <SendIcon className="w-6 h-6" />
            </button>
        </div>
    </>
  );

  const renderTranscriptionUI = () => (
    <>
        <div className="flex-grow flex flex-col items-center justify-center relative">
            <div className="absolute inset-0 flex items-center justify-center -z-10">
                <Waveform audioStream={audioStreamRef.current} isPaused={isSpeechPaused || isManuallyEditing} />
            </div>
             {isManuallyEditing ? (
                <textarea
                    ref={transcriptTextAreaRef}
                    value={manualTranscript}
                    onChange={(e) => setManualTranscript(e.target.value)}
                    className="w-full h-full bg-transparent text-center text-[rgb(var(--foreground))] text-lg p-4 resize-none focus:outline-none"
                    aria-label="Edit transcript"
                />
            ) : (
                <div onClick={handleBeginManualEdit} className="w-full text-center text-[rgb(var(--foreground))] text-lg p-4 cursor-text">
                    {fullTranscript ? (
                        <>
                            <span>{finalTranscript}</span>
                            <span className="text-[rgb(var(--muted-foreground))]">{interimTranscript}</span>
                            {!isListening && <p className="text-xs text-slate-400 mt-1 animate-fade-in">Tap to edit</p>}
                        </>
                    ) : (
                         <span className="text-[rgb(var(--muted-foreground))]">Listening...</span>
                    )}
                </div>
             )}
        </div>
        <div className="text-center text-xs text-[rgb(var(--muted-foreground))] pb-1 animate-fade-in">
          {'Commands: "Send message", "New chat", "Clear conversation"...'}
        </div>
        <div className="flex items-center justify-between gap-4">
            <button onClick={resetVoiceState} className="px-4 py-2 text-sm font-semibold text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] rounded-md">Cancel</button>
            <div className="flex-grow flex items-center justify-center">
                {!isManuallyEditing && (
                   <button
                     onClick={() => setIsListening(p => !p)}
                     className={`w-16 h-16 rounded-full text-white flex items-center justify-center transition-all duration-300 ${isListening ? 'bg-[rgb(var(--primary))] animate-pulse-glow' : 'bg-slate-500'}`}
                     aria-label={isListening ? 'Pause listening' : 'Resume listening'}
                   >
                       <MicrophoneIcon className="w-8 h-8"/>
                   </button>
                )}
            </div>
            <div className="flex items-center gap-2">
                <button onClick={handleRecognitionLangChange} className="px-3 py-1.5 text-sm font-bold text-[rgb(var(--muted-foreground))] bg-[rgb(var(--secondary))] hover:bg-[rgb(var(--accent))] rounded-md transition-colors">{recognitionLang === 'en-US' ? 'EN' : 'HI'}</button>
                <button
                    onClick={handleSendTranscript}
                    disabled={!fullTranscript && !manualTranscript}
                    className="bg-[rgb(var(--primary))] text-white rounded-full p-3 hover:bg-sky-600 disabled:opacity-50 transition-colors"
                    aria-label="Send voice message"
                >
                    <SendIcon className="w-6 h-6" />
                </button>
            </div>
        </div>
    </>
  );

  return (
    <>
      {isCameraViewOpen && <CameraView onClose={() => setIsCameraViewOpen(false)} onPhotoTaken={handlePhotoTaken} />}
      <footer className="bg-[rgb(var(--card))] p-2 md:p-3 border-t border-[rgb(var(--border))]">
        {lastBotMessageFailedId && onRetryMessage ? (
          <div className="max-w-4xl mx-auto pt-1 md:pt-2 flex items-center justify-center gap-4 animate-slide-in-up">
            <p className="text-sm text-red-600 dark:text-red-400 font-semibold">
              Your last message failed to send.
            </p>
            <button
              onClick={() => onRetryMessage(lastBotMessageFailedId)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 dark:bg-sky-500/20 rounded-lg hover:bg-sky-500/20 dark:hover:bg-sky-500/30 transition-colors"
            >
              <RefreshIcon className="w-4 h-4" />
              Retry
            </button>
          </div>
        ) : voiceMode !== 'idle' ? (
          <div className="flex flex-col h-48 max-w-4xl mx-auto pt-1 md:pt-2 animate-slide-in-up" aria-label="Voice input panel">
              {voiceMode === 'recording' ? renderLockedRecordUI() : voiceMode === 'transcribing-audio' ? renderTranscriptionAudioUI() : renderTranscriptionUI()}
          </div>
        ) : (
          <div className="animate-slide-in-up">
              <form onSubmit={handleSubmit} className="max-w-4xl mx-auto pt-1 md:pt-2" aria-label="Message composition form">
                {imagePreviews.length > 0 && (
                  <div className="image-preview-scrollbar flex overflow-x-auto gap-3 p-2 mb-2 bg-[rgb(var(--secondary))] rounded-lg">
                    {imagePreviews.map((preview, index) => (
                      <div key={index} className="relative flex-shrink-0 w-24 h-24">
                        <img src={preview} alt={`Selected preview ${index + 1}`} className="w-full h-full object-cover rounded-lg shadow-md" />
                        <button
                          onClick={() => removeImage(index)}
                          disabled={isLoading}
                          className="absolute top-1.5 right-1.5 bg-black/50 text-white rounded-full p-1 hover:bg-black/75 focus:outline-none focus:ring-2 focus:ring-white transition-all disabled:opacity-50"
                          aria-label={`Remove image ${index + 1}`}
                        >
                          <CloseIcon className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {persona.isVideoGenerator && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-2 animate-fade-in">
                      <div className="relative">
                          <VoiceoverIcon className="w-5 h-5 absolute top-1/2 -translate-y-1/2 left-3 text-[rgb(var(--muted-foreground))]" />
                          <textarea
                              rows={1}
                              value={voiceover}
                              onChange={(e) => setVoiceover(e.target.value)}
                              placeholder="Add a voiceover..."
                              className="w-full bg-[rgb(var(--secondary))] text-[rgb(var(--foreground))] placeholder-[rgb(var(--muted-foreground))] rounded-lg py-2.5 pl-10 pr-4 focus:outline-none transition duration-200 focus:ring-2 focus:ring-[rgb(var(--ring))] resize-none max-h-24 text-sm"
                              disabled={isLoading}
                              aria-label="Voiceover text"
                          />
                      </div>
                      <div className="relative">
                          <MusicIcon className="w-5 h-5 absolute top-1/2 -translate-y-1/2 left-3 text-[rgb(var(--muted-foreground))]" />
                          <select
                              value={music}
                              onChange={(e) => setMusic(e.target.value as MusicTrack | '')}
                              className="w-full bg-[rgb(var(--secondary))] text-[rgb(var(--foreground))] rounded-lg py-2.5 pl-10 pr-4 focus:outline-none transition duration-200 focus:ring-2 focus:ring-[rgb(var(--ring))] appearance-none text-sm"
                              disabled={isLoading}
                              aria-label="Background music"
                          >
                              <option value="">No music</option>
                              <option value="uplifting">Uplifting</option>
                              <option value="cinematic">Cinematic</option>
                              <option value="chill">Chill</option>
                          </select>
                      </div>
                  </div>
                )}
                <div className="flex items-end gap-1.5 sm:gap-2">
                  <div className="relative">
                    {showActions && (
                      <div className="absolute bottom-full mb-2 flex flex-col gap-2">
                         <button
                            type="button"
                            onClick={handleStartVoiceNote}
                            disabled={isLoading || !!persona.isVideoGenerator}
                            className="p-3 rounded-full bg-[rgb(var(--secondary))] hover:bg-[rgb(var(--accent))] text-[rgb(var(--muted-foreground))] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[rgb(var(--card))] disabled:opacity-50 shadow-md animate-fade-in-slide-up"
                            style={{ animationDelay: '50ms' }}
                            aria-label="Record a voice note"
                         >
                            <RecordIcon className="w-6 h-6" />
                         </button>
                         <button
                            type="button"
                            onClick={() => {
                              if (!isLoading) {
                                  setIsCameraViewOpen(true);
                                  setShowActions(false);
                              }
                            }}
                            disabled={isLoading}
                            className="p-3 rounded-full bg-[rgb(var(--secondary))] hover:bg-[rgb(var(--accent))] text-[rgb(var(--muted-foreground))] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[rgb(var(--card))] disabled:opacity-50 shadow-md animate-fade-in-slide-up"
                            style={{ animationDelay: '100ms' }}
                            aria-label="Take a photo"
                        >
                            <CameraIcon className="w-6 h-6" />
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                              if (!isLoading) fileInputRef.current?.click();
                              setShowActions(false);
                            }}
                            disabled={isLoading}
                            className="p-3 rounded-full bg-[rgb(var(--secondary))] hover:bg-[rgb(var(--accent))] text-[rgb(var(--muted-foreground))] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[rgb(var(--card))] disabled:opacity-50 shadow-md animate-fade-in-slide-up"
                            style={{ animationDelay: '150ms' }}
                            aria-label="Attach an image from gallery"
                        >
                            <PhotoIcon className="w-6 h-6" />
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowActions(prev => !prev)}
                      disabled={isLoading || !!persona.isImageGenerator}
                      className={`flex-shrink-0 p-3 rounded-full transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[rgb(var(--card))] disabled:opacity-50 ${
                          showActions ? 'bg-[rgb(var(--primary))] text-white' : 'bg-[rgb(var(--secondary))] hover:bg-[rgb(var(--accent))] text-[rgb(var(--muted-foreground))]'
                      } ${!!persona.isImageGenerator ? 'cursor-not-allowed' : ''}`}
                      aria-label={showActions ? "Close attachments menu" : "Open attachments menu"}
                    >
                      {showActions ? <CloseIcon className="w-6 h-6" /> : <PaperclipIcon className="w-6 h-6" />}
                    </button>
                  </div>
                  <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept="image/png, image/jpeg, image/gif, image/webp"
                      className="hidden"
                      multiple
                  />
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={inputValue}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder={isLoading ? 'Quantum AI is thinking...' : persona.isVideoGenerator ? 'Describe a video (add an image to start)...' : persona.isImageGenerator ? 'Describe the image you want to create...' : (imageFiles.length > 0 ? 'Add a caption...' : 'Type your message...')}
                    className="flex-grow bg-[rgb(var(--secondary))] text-[rgb(var(--foreground))] placeholder-[rgb(var(--muted-foreground))] rounded-2xl py-3 px-4 md:px-5 focus:outline-none transition duration-200 focus:ring-2 focus:ring-[rgb(var(--ring))] resize-none max-h-32"
                    disabled={isLoading}
                    aria-label="Message input"
                  />
                  <button
                    type="button"
                    onClick={handleStartTranscription}
                    disabled={isLoading || !!persona.isImageGenerator || !!persona.isVideoGenerator}
                    className={`flex-shrink-0 p-3 rounded-full transition duration-200 bg-[rgb(var(--secondary))] hover:bg-[rgb(var(--accent))] text-[rgb(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[rgb(var(--card))] disabled:opacity-50 ${!!persona.isImageGenerator || !!persona.isVideoGenerator ? 'cursor-not-allowed' : ''}`}
                    aria-label="Transcribe message with voice"
                  >
                    <MicrophoneIcon className="w-6 h-6"/>
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading || (!inputValue.trim() && imageFiles.length === 0)}
                    className="flex-shrink-0 bg-[rgb(var(--primary))] text-white rounded-full p-3 hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed transition duration-200 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--ring))] focus:ring-offset-2 focus:ring-offset-[rgb(var(--card))]"
                    aria-label="Send message"
                  >
                    {isLoading ? (
                      <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <SendIcon className="w-6 h-6" />
                    )}
                  </button>
                </div>
              </form>
          </div>
        )}
      </footer>
    </>
  );
};