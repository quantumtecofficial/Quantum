/**
 * A service for managing Speech-to-Text (STT) settings.
 */

const RECOGNITION_LANG_KEY = 'quantum-ai-recognition-lang';

/**
 * Saves the user's selected recognition language to localStorage.
 * @param {string} langCode - The language code (e.g., 'en-US', 'hi-IN').
 */
export const saveRecognitionLang = (langCode: string) => {
    try {
        localStorage.setItem(RECOGNITION_LANG_KEY, langCode);
    } catch (error) {
        console.error("Failed to save recognition language to localStorage", error);
    }
};

/**
 * Loads the user's selected recognition language from localStorage.
 * @returns {string} The saved language code, defaulting to 'en-US' if not set or on error.
 */
export const loadRecognitionLang = (): string => {
    try {
        const savedLang = localStorage.getItem(RECOGNITION_LANG_KEY);
        // Default to 'en-US' if nothing is saved.
        return savedLang || 'en-US';
    } catch (error) {
        console.error("Could not load recognition language from localStorage", error);
        // Default to 'en-US' if localStorage access fails.
        return 'en-US';
    }
};
