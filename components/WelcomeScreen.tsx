import React from 'react';
import type { Persona } from '../../personas';
import { ProductivityTipIcon } from './icons/ProductivityTipIcon';
import { CreativeMuseIcon } from './icons/CreativeMuseIcon';
import { CodeWizardIcon } from './icons/CodeWizardIcon';
import { ZenMasterIcon } from './icons/ZenMasterIcon';
import { SearchIcon } from './icons/SearchIcon';
import { FriendlyCompanionIcon } from './icons/FriendlyCompanionIcon';
import { PhotoIcon } from './icons/PhotoIcon';
import { VideoIcon } from './icons/VideoIcon';

interface WelcomeScreenProps {
  persona: Persona;
  onSendMessage: (message: string) => void;
}

const promptStarters: Record<string, { text: string; icon: JSX.Element }[]> = {
  'quantum-ai': [
    { text: "Explain quantum computing in simple terms", icon: <FriendlyCompanionIcon className="w-5 h-5 text-sky-500" /> },
    { text: "Give me an idea for a healthy dinner", icon: <ProductivityTipIcon className="w-5 h-5 text-green-500" /> },
    { text: "Help me draft a professional email", icon: <CodeWizardIcon className="w-5 h-5 text-slate-500" /> },
    { text: "Suggest a creative plot for a short story", icon: <CreativeMuseIcon className="w-5 h-5 text-purple-500" /> },
    { text: "Who developed Quantum AI?", icon: <FriendlyCompanionIcon className="w-5 h-5 text-sky-500" /> },
    { text: "Are you free to use?", icon: <FriendlyCompanionIcon className="w-5 h-5 text-sky-500" /> },
  ],
  'image-creator': [
    { text: "A photo of an astronaut riding a horse on Mars", icon: <PhotoIcon className="w-5 h-5 text-pink-500" /> },
    { text: "A cute cat wearing sunglasses, digital art", icon: <PhotoIcon className="w-5 h-5 text-pink-500" /> },
    { text: "A vibrant synthwave cityscape at night", icon: <PhotoIcon className="w-5 h-5 text-pink-500" /> },
    { text: "Logo for a coffee shop called 'The Daily Grind'", icon: <PhotoIcon className="w-5 h-5 text-pink-500" /> },
  ],
  'video-ai': [
    { text: "A cinematic drone shot of a futuristic city", icon: <VideoIcon className="w-5 h-5 text-red-500" /> },
    { text: "A corgi DJing at an outdoor rave, 4k", icon: <VideoIcon className="w-5 h-5 text-red-500" /> },
    { text: "Time-lapse of a flower blooming", icon: <VideoIcon className="w-5 h-5 text-red-500" /> },
    { text: "A hamster exploring a maze made of books", icon: <VideoIcon className="w-5 h-5 text-red-500" /> },
  ],
  'web-surfer': [
    { text: "What are the latest headlines in tech?", icon: <SearchIcon className="w-5 h-5 text-blue-500" /> },
    { text: "Who won the game last night?", icon: <SearchIcon className="w-5 h-5 text-blue-500" /> },
    { text: "Find me a recipe for lemon meringue pie", icon: <SearchIcon className="w-5 h-5 text-blue-500" /> },
    { text: "What's the weather forecast for this weekend?", icon: <SearchIcon className="w-5 h-5 text-blue-500" /> },
  ],
  'creative-muse': [
    { text: "Give me a writing prompt for a fantasy novel", icon: <CreativeMuseIcon className="w-5 h-5 text-purple-500" /> },
    { text: "Suggest a color palette for a calming website", icon: <CreativeMuseIcon className="w-5 h-5 text-purple-500" /> },
    { text: "Help me brainstorm names for my new band", icon: <CreativeMuseIcon className="w-5 h-5 text-purple-500" /> },
    { text: "Write a short poem about the changing seasons", icon: <CreativeMuseIcon className="w-5 h-5 text-purple-500" /> },
  ],
  'code-wizard': [
    { text: "Write a Python script to organize files by type", icon: <CodeWizardIcon className="w-5 h-5 text-indigo-500" /> },
    { text: "Explain the difference between let, const, and var in JS", icon: <CodeWizardIcon className="w-5 h-5 text-indigo-500" /> },
    { text: "How do I set up a basic React component?", icon: <CodeWizardIcon className="w-5 h-5 text-indigo-500" /> },
    { text: "Debug this piece of code for me", icon: <CodeWizardIcon className="w-5 h-5 text-indigo-500" /> },
  ],
   'zen-master': [
    { text: "Share a mindfulness exercise for focus", icon: <ZenMasterIcon className="w-5 h-5 text-amber-500" /> },
    { text: "Give me a quote about overcoming adversity", icon: <ZenMasterIcon className="w-5 h-5 text-amber-500" /> },
    { text: "How can I practice gratitude daily?", icon: <ZenMasterIcon className="w-5 h-5 text-amber-500" /> },
    { text: "Suggest a calming activity to de-stress", icon: <ZenMasterIcon className="w-5 h-5 text-amber-500" /> },
  ]
};

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ persona, onSendMessage }) => {
  const prompts = promptStarters[persona.id] || promptStarters['quantum-ai'];

  return (
    <div className="flex flex-col items-center justify-center h-full text-center animate-fade-in-slide-up overflow-hidden">
      <img 
        src={persona.avatarUrl} 
        alt={persona.name} 
        className="w-20 h-20 rounded-full mb-4 shadow-lg"
      />
      <h1 className="text-2xl sm:text-3xl font-bold text-[rgb(var(--foreground))]">
        Hello! I'm {persona.name}.
      </h1>
      <p className="text-[rgb(var(--muted-foreground))] mt-2 text-base sm:text-lg">How can I help you today?</p>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mt-8 max-w-2xl w-full px-2 sm:px-0">
        {prompts.map((prompt, index) => (
          <button
            key={index}
            onClick={() => onSendMessage(prompt.text)}
            className="text-left p-3 sm:p-4 bg-[rgb(var(--card))] border border-[rgb(var(--border))] rounded-lg hover:bg-[rgb(var(--accent))] hover:shadow-md transform hover:-translate-y-0.5 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--ring))] focus:ring-offset-2 focus:ring-offset-[rgb(var(--background))]"
          >
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 mt-0.5">{prompt.icon}</div>
              <p className="text-sm sm:text-base font-semibold text-[rgb(var(--card-foreground))]">{prompt.text}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};