import React, { useRef, useEffect, useState } from 'react';
import { MenuIcon } from './icons/MenuIcon';
import { SearchIcon } from './icons/SearchIcon';
import { CloseIcon } from './icons/CloseIcon';
import { ResetIcon } from './icons/ResetIcon';
import { SpeakerOnIcon } from './icons/SpeakerOnIcon';
import { SpeakerOffIcon } from './icons/SpeakerOffIcon';
import { SettingsIcon } from './icons/SettingsIcon';
import type { Persona } from '../../personas';
import { MoonIcon } from './icons/MoonIcon';
import { SunIcon } from './icons/SunIcon';

interface HeaderProps {
  onToggleSidebar: () => void;
  isSearchActive: boolean;
  searchQuery: string;
  onToggleSearch: (active: boolean) => void;
  onSearch: (query: string) => void;
  onResetChat: () => void;
  personas: Persona[];
  activePersona: Persona;
  onPersonaChange: (personaId: string) => void;
  isTtsEnabled: boolean;
  onToggleTts: () => void;
  availableVoices: SpeechSynthesisVoice[];
  selectedVoiceURI: string | null;
  onVoiceChange: (uri: string) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({ 
  onToggleSidebar, 
  isSearchActive,
  searchQuery,
  onToggleSearch,
  onSearch,
  onResetChat,
  personas,
  activePersona,
  onPersonaChange,
  isTtsEnabled,
  onToggleTts,
  availableVoices,
  selectedVoiceURI,
  onVoiceChange,
  theme,
  onToggleTheme,
  zoomLevel,
  onZoomIn,
  onZoomOut,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isPersonaMenuOpen, setIsPersonaMenuOpen] = useState(false);
  const personaMenuRef = useRef<HTMLDivElement>(null);
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const settingsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isSearchActive) {
      searchInputRef.current?.focus();
    }
  }, [isSearchActive]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (personaMenuRef.current && !personaMenuRef.current.contains(event.target as Node)) {
        setIsPersonaMenuOpen(false);
      }
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(event.target as Node)) {
        setIsSettingsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="bg-[rgb(var(--card))] shadow-sm p-2 md:p-3 flex items-center justify-between z-10 flex-shrink-0 gap-2 border-b border-[rgb(var(--border))]">
      <div className={`flex items-center flex-1 min-w-0 gap-1 md:gap-2 ${isSearchActive ? 'hidden sm:flex' : 'flex'}`}>
        <button 
          onClick={onToggleSidebar}
          className="md:hidden p-2 rounded-full text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--ring))] focus:ring-offset-2 transition-all mr-1"
          aria-label="Toggle conversation history"
        >
          <MenuIcon className="h-6 w-6" />
        </button>

        <div className="relative" ref={personaMenuRef}>
            <button 
                onClick={() => setIsPersonaMenuOpen(prev => !prev)}
                className="p-1.5 rounded-lg hover:bg-[rgb(var(--accent))] transition-colors"
                aria-haspopup="true"
                aria-expanded={isPersonaMenuOpen}
                aria-label={`Current persona: ${activePersona.name}. Click to change.`}
            >
                <div 
                  key={activePersona.id} 
                  className="flex items-center gap-2 animate-switch-persona"
                >
                  <img src={activePersona.avatarUrl} alt="" className="h-7 w-7 sm:h-8 sm:w-8 rounded-full" />
                  <span className="hidden sm:inline text-base font-bold text-[rgb(var(--foreground))]">{activePersona.name}</span>
                </div>
            </button>
            {isPersonaMenuOpen && (
                <div className="absolute top-full mt-2 w-56 bg-[rgb(var(--popover))] rounded-lg shadow-xl border border-[rgb(var(--border))] animate-fade-in-slide-up origin-top-left z-20">
                    <ul>
                        {personas.map(persona => (
                            <li key={persona.id}>
                                <button
                                    onClick={() => {
                                        onPersonaChange(persona.id);
                                        setIsPersonaMenuOpen(false);
                                    }}
                                    className="w-full text-left flex items-center gap-3 px-4 py-2 text-[rgb(var(--popover-foreground))] hover:bg-[rgb(var(--accent))] disabled:opacity-50 disabled:bg-[rgb(var(--muted))]"
                                    disabled={persona.id === activePersona.id}
                                >
                                    <img src={persona.avatarUrl} alt="" className="w-7 h-7 rounded-full" />
                                    <span>{persona.name}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
      </div>

      <div className={`flex items-center gap-1 ${isSearchActive ? 'flex-1 sm:flex-none' : ''}`}>
        {isSearchActive ? (
          <div className="flex items-center gap-2 animate-fade-in-slide-up w-full">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search conversation..."
              className="w-full bg-[rgb(var(--secondary))] text-[rgb(var(--foreground))] rounded-md py-1.5 px-3 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--ring))]"
            />
            <button
              onClick={() => onToggleSearch(false)}
              className="p-2 rounded-full text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--ring))]"
              aria-label="Close search"
            >
              <CloseIcon className="h-6 w-6" />
            </button>
          </div>
        ) : (
          <>
            <button
              onClick={() => onToggleSearch(true)}
              className="p-2 rounded-full text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--ring))]"
              aria-label="Search conversation"
            >
              <SearchIcon className="h-6 w-6" />
            </button>
        
            <div className="relative" ref={settingsMenuRef}>
              <button
                onClick={() => setIsSettingsMenuOpen(prev => !prev)}
                className="p-2 rounded-full text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--ring))]"
                aria-label="Settings"
                title="Settings"
              >
                <SettingsIcon className="h-6 w-6" />
              </button>
              {isSettingsMenuOpen && (
                <div className="absolute top-full right-0 mt-2 w-[calc(100vw-2rem)] max-w-sm sm:w-72 bg-[rgb(var(--popover))] rounded-lg shadow-xl border border-[rgb(var(--border))] animate-fade-in-slide-up origin-top-right z-20 p-2">
                    <div className="p-2">
                      <h3 className="text-sm font-semibold text-[rgb(var(--foreground))] mb-4">Settings</h3>
                      <div className='space-y-4'>
                        <div className="flex items-center justify-between">
                          <label className="text-sm text-[rgb(var(--muted-foreground))]">Theme</label>
                          <div className="flex items-center gap-2">
                            <SunIcon className={`w-5 h-5 transition-colors ${theme === 'light' ? 'text-yellow-500' : 'text-[rgb(var(--muted-foreground))]'}`} />
                            <button
                              onClick={onToggleTheme}
                              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${theme === 'dark' ? 'bg-sky-500' : 'bg-slate-300'}`}
                              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${theme === 'dark' ? 'translate-x-6' : 'translate-x-1'}`}
                              />
                            </button>
                            <MoonIcon className={`w-5 h-5 transition-colors ${theme === 'dark' ? 'text-sky-400' : 'text-[rgb(var(--muted-foreground))]'}`} />
                          </div>
                        </div>

                        <div className="flex items-center justify-between">
                          <label className="text-sm text-[rgb(var(--muted-foreground))]">Text Size</label>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={onZoomOut}
                              disabled={zoomLevel <= 50}
                              className="w-6 h-6 rounded-full bg-[rgb(var(--secondary))] text-[rgb(var(--foreground))] flex items-center justify-center font-bold text-lg hover:bg-[rgb(var(--accent))] disabled:opacity-50 transition-colors"
                              aria-label="Zoom out"
                            >
                              -
                            </button>
                            <span className="text-sm font-semibold w-10 text-center tabular-nums">{zoomLevel}%</span>
                            <button
                              onClick={onZoomIn}
                              disabled={zoomLevel >= 150}
                              className="w-6 h-6 rounded-full bg-[rgb(var(--secondary))] text-[rgb(var(--foreground))] flex items-center justify-center font-bold text-lg hover:bg-[rgb(var(--accent))] disabled:opacity-50 transition-colors"
                              aria-label="Zoom in"
                            >
                              +
                            </button>
                          </div>
                        </div>
                        
                        <div className="flex items-center justify-between">
                          <label htmlFor="tts-toggle" className="text-sm text-[rgb(var(--muted-foreground))]">Voice Output</label>
                          <button
                            id="tts-toggle"
                            onClick={onToggleTts}
                            className="p-1 rounded-full text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--ring))]"
                            aria-label={isTtsEnabled ? 'Disable voice output' : 'Enable voice output'}
                          >
                            {isTtsEnabled ? <SpeakerOnIcon className="h-5 w-5 text-sky-500" /> : <SpeakerOffIcon className="h-5 w-5" />}
                          </button>
                        </div>

                        {isTtsEnabled && availableVoices.length > 0 && (
                          <div className="animate-fade-in">
                              <label htmlFor="voice-select" className="block text-sm text-[rgb(var(--muted-foreground))] mb-1.5">Speaking Voice</label>
                              <select
                                id="voice-select"
                                value={selectedVoiceURI || ''}
                                onChange={(e) => onVoiceChange(e.target.value)}
                                className="w-full p-2 text-sm text-[rgb(var(--foreground))] bg-[rgb(var(--secondary))] border border-[rgb(var(--border))] rounded-md focus:outline-none focus:ring-2 focus:ring-[rgb(var(--ring))]"
                              >
                                {availableVoices.map(voice => (
                                  <option key={voice.voiceURI} value={voice.voiceURI}>
                                    {voice.name} ({voice.lang})
                                  </option>
                                ))}
                              </select>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="border-t border-[rgb(var(--border))] my-2"></div>
                    <button
                      onClick={() => {
                        onResetChat();
                        setIsSettingsMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-3 text-left p-2 text-sm rounded-md text-[rgb(var(--popover-foreground))] hover:bg-[rgb(var(--accent))]"
                      aria-label="Reset current chat"
                    >
                      <ResetIcon className="w-5 h-5" />
                      <span>Clear Conversation</span>
                    </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </header>
  );
};
