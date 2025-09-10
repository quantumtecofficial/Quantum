import React from 'react';
import type { Persona } from '../../personas';

interface TypingIndicatorProps {
  activePersona: Persona;
}

export const TypingIndicator: React.FC<TypingIndicatorProps> = ({ activePersona }) => {
  return (
    <div className="flex items-end gap-2 animate-fade-in-slide-left">
      <div className="flex-shrink-0 w-8 h-8">
        <img
          src={activePersona.avatarUrl}
          alt={`${activePersona.name} avatar`}
          className="w-full h-full rounded-full object-cover bg-[rgb(var(--secondary))]"
        />
      </div>
      <div className="flex items-center bg-[rgb(var(--card))] text-[rgb(var(--card-foreground))] border border-[rgb(var(--border))] rounded-2xl rounded-bl-lg px-4 py-3 shadow-sm">
        <div className="flex gap-1.5">
          <div
            className="h-2 w-2 bg-current rounded-full"
            style={{ animation: 'typing-dot-bounce 1.4s infinite ease-in-out both', animationDelay: '0s' }}
          ></div>
          <div
            className="h-2 w-2 bg-current rounded-full"
            style={{ animation: 'typing-dot-bounce 1.4s infinite ease-in-out both', animationDelay: '0.2s' }}
          ></div>
          <div
            className="h-2 w-2 bg-current rounded-full"
            style={{ animation: 'typing-dot-bounce 1.4s infinite ease-in-out both', animationDelay: '0.4s' }}
          ></div>
        </div>
      </div>
    </div>
  );
};