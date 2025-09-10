/**
 * Enum to represent the sender of a message.
 * This helps in distinguishing between messages from the user and the bot.
 */
export enum Sender {
  User = 'user',
  Bot = 'bot',
}

export type MusicTrack = 'uplifting' | 'cinematic' | 'chill';

/**
 * Interface representing a user's profile.
 */
export interface UserProfile {
  name: string;
  avatarUrl: string;
}

/**
 * Interface representing a single chat message.
 * Each message has a unique ID, the text content, the sender, a timestamp,
 * and optional flags for error states or attached image/audio data.
 */
export interface Message {
  id: string;
  text?: string;
  sender: Sender;
  timestamp: Date;
  isError?: boolean;
  isTranscript?: boolean;
  isStreaming?: boolean;
  imageData?: {
    base64: string;
    mimeType: string;
  }[];
  videoData?: {
    uri: string;
    mimeType: string;
  }[];
  audioData?: {
    base64: string;
    mimeType: string;
    duration: number;
    waveform?: number[];
  };
  groundingMetadata?: {
    uri: string;
    title: string;
  }[];
  reactions?: string[];
  voiceover?: string;
  music?: MusicTrack | null;
}

/**
 * Interface representing a single conversation thread.
 * Each conversation has a unique ID, a title, an array of messages,
 * and an associated persona ID.
 */
export interface Conversation {
    id: string;
    title: string;
    messages: Message[];
    personaId: string;
}