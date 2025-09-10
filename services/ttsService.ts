/**
 * A simple Text-to-Speech service using the browser's SpeechSynthesis API.
 */

// Holds the current utterance to allow for cancellation.
let utteranceQueue: SpeechSynthesisUtterance[] = [];
let totalUtterances = 0;
let currentCallbacks: {
  onEnd?: () => void;
  onProgress?: (progress: number) => void;
} = {};
const VOICE_URI_KEY = 'quantum-ai-selected-voice-uri';
const TTS_ENABLED_KEY = 'quantum-ai-tts-enabled';

// A "keep-alive" interval to prevent the speech synthesis engine from going silent on some browsers.
// This is a common workaround for a flaky API.
let keepAliveInterval: number | null = null;

const startKeepAlive = () => {
    // Clear any existing interval to avoid multiple running.
    if (keepAliveInterval) clearInterval(keepAliveInterval);
    
    keepAliveInterval = window.setInterval(() => {
        if (window.speechSynthesis) {
            // Calling resume() periodically can help keep the speech engine active
            // on browsers that might suspend it during long pauses.
            window.speechSynthesis.resume();
        }
    }, 5000); // Check every 5 seconds.
};

const stopKeepAlive = () => {
    if (keepAliveInterval) {
        clearInterval(keepAliveInterval);
        keepAliveInterval = null;
    }
};

// A promise that resolves with the list of available voices once loaded.
const voicesPromise = new Promise<SpeechSynthesisVoice[]>(resolve => {
    const checkVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
            resolve(voices);
            return true;
        }
        return false;
    };

    if (!checkVoices()) {
        window.speechSynthesis.onvoiceschanged = checkVoices;
    }
});

/**
 * Gets the list of available TTS voices from the browser.
 * @returns {Promise<SpeechSynthesisVoice[]>} A promise that resolves to an array of voices.
 */
export const getAvailableVoices = (): Promise<SpeechSynthesisVoice[]> => {
    return voicesPromise;
};

/**
 * Saves the user's selected voice URI to local storage.
 * @param {string} uri The voiceURI to save.
 */
export const saveSelectedVoiceURI = (uri: string) => {
    try {
        localStorage.setItem(VOICE_URI_KEY, uri);
    } catch (error) {
        console.error("Failed to save selected voice to localStorage", error);
    }
};

/**
 * Loads the user's selected voice URI from local storage.
 * @returns {string | null} The saved voiceURI or null if not found.
 */
export const loadSelectedVoiceURI = (): string | null => {
    try {
        return localStorage.getItem(VOICE_URI_KEY);
    } catch (error) {
        console.error("Failed to load selected voice from localStorage", error);
        return null;
    }
};

/**
 * Saves the user's TTS enabled/disabled preference to localStorage.
 * @param {boolean} isEnabled - The current state of the TTS feature.
 */
export const saveTtsEnabledState = (isEnabled: boolean) => {
    try {
        localStorage.setItem(TTS_ENABLED_KEY, JSON.stringify(isEnabled));
    } catch (error) {
        console.error("Failed to save TTS setting to localStorage", error);
    }
};

/**
 * Loads the user's TTS preference from localStorage.
 * @returns {boolean} The saved preference, defaulting to true if not set or on error.
 */
export const loadTtsEnabledState = (): boolean => {
    try {
        const savedState = localStorage.getItem(TTS_ENABLED_KEY);
        // Defaults to true if it's null or not a valid JSON boolean.
        return savedState ? JSON.parse(savedState) : true;
    } catch (error) {
        console.error("Could not load TTS state from localStorage", error);
        // Default to true if localStorage access fails.
        return true;
    }
};

const processAndSpeak = async (text: string, voiceURI: string | null) => {
  // The calling component is now responsible for ensuring speech is cancelled before starting new speech.
  // This avoids race conditions where the `speaking` flag hasn't updated yet.

  const availableVoices = await getAvailableVoices();
  let targetVoice: SpeechSynthesisVoice | undefined;

  const selectedURI = voiceURI || loadSelectedVoiceURI();
  if (selectedURI) {
    targetVoice = availableVoices.find(v => v.voiceURI === selectedURI);
  }
  if (!targetVoice) {
    targetVoice = availableVoices.find(voice => voice.localService && voice.lang.startsWith('en')) || availableVoices.find(voice => voice.lang.startsWith('en'));
  }
  
  const chunks = text.match(/[^.!?…]+[.!?…]?\s*/g)?.map(s => s.trim()).filter(Boolean) || [text];

  if (chunks.length === 0) {
    currentCallbacks.onEnd?.();
    return;
  }
  
  totalUtterances = chunks.length;
  utteranceQueue = chunks.map(chunk => {
    const utterance = new SpeechSynthesisUtterance(chunk);
    if (targetVoice) utterance.voice = targetVoice;
    utterance.rate = 1;
    utterance.pitch = 1;
    return utterance;
  });

  const speakNext = () => {
    if (utteranceQueue.length === 0) {
      currentCallbacks.onProgress?.(100);
      setTimeout(() => {
        currentCallbacks.onEnd?.();
        stopKeepAlive(); // Stop keep-alive when all speech is finished.
      }, 200);
      return;
    }

    const utterancesSpoken = totalUtterances - utteranceQueue.length;
    const progress = (utterancesSpoken / totalUtterances) * 100;
    currentCallbacks.onProgress?.(progress);
    
    const utterance = utteranceQueue.shift()!;
    utterance.onend = speakNext;
    utterance.onerror = (event) => {
      console.error(`Speech synthesis error:`, event.error);
      cancel(); 
    };
    window.speechSynthesis.speak(utterance);
  };
  
  speakNext();
};


/**
 * Speaks the given text aloud using the browser's TTS engine.
 * @param {string} text The text to be spoken.
 * @param {string | null} [voiceURI=null] The URI of the voice to use.
 * @param {object} callbacks - Callbacks for speech events.
 * @param {() => void} [callbacks.onStart] - Called when speech begins.
 * @param {(progress: number) => void} [callbacks.onProgress] - Called with progress 0-100.
 * @param {() => void} [callbacks.onEnd] - Called when speech finishes or is cancelled.
 */
export const speak = (
  text: string, 
  voiceURI: string | null = null, 
  callbacks: {
    onEnd?: () => void;
    onProgress?: (progress: number) => void;
    onStart?: () => void;
  }
) => {
  if (!window.speechSynthesis || !text.trim()) {
    callbacks.onEnd?.();
    return;
  }

  // The calling component (App.tsx) is now responsible for cancelling any previous speech.
  // This simplifies the service's responsibility and avoids race conditions from redundant cancel() calls.
  
  currentCallbacks = { onEnd: callbacks.onEnd, onProgress: callbacks.onProgress };
  
  callbacks.onStart?.();
  processAndSpeak(text, voiceURI);
  startKeepAlive(); // Start keep-alive when speech begins.
};


/**
 * Cancels any speech that is currently in progress and clears the utterance queue.
 */
export const cancel = () => {
  utteranceQueue = [];
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  if (currentCallbacks.onProgress) {
      currentCallbacks.onProgress(0);
  }
  if (currentCallbacks.onEnd) {
      currentCallbacks.onEnd();
  }
  currentCallbacks = {};
  stopKeepAlive(); // Stop keep-alive on manual cancellation.
};

// It can take a moment for voices to load on some browsers.
// This helps ensure they are available when speak() is first called.
if (window.speechSynthesis?.onvoiceschanged !== undefined) {
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}