import { GoogleGenAI, Chat } from "@google/genai";

// Ensure the API key is available from environment variables.
// This key is configured externally and should not be managed in the UI.
const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set.");
}

// Initialize the GoogleGenAI client with the API key.
export const ai = new GoogleGenAI({ apiKey: API_KEY });

/**
 * Initializes and returns a new chat session with the Gemini model.
 * @param {string} systemInstruction - The system instruction to configure the AI's persona.
 * @param {any[]} history - The past messages to provide context to the new chat session.
 * @returns {Chat} A chat instance configured with the provided system instruction.
 */
export const initializeChat = (systemInstruction: string, history: any[] = []): Chat => {
  // Create a new chat session with the 'gemini-2.5-flash' model.
  const chat = ai.chats.create({
    model: 'gemini-2.5-flash',
    history,
    // System instruction provides context to the AI about its role.
    config: {
      systemInstruction,
    },
  });
  return chat;
};