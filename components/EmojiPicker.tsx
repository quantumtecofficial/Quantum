import React, { useEffect, useRef } from 'react';

interface EmojiPickerProps {
  onSelectEmoji: (emoji: string) => void;
  onClose?: () => void;
}

const reactions = ['👍', '❤️', '😂', '🎉', '🤔', '😢'];

export const EmojiPicker: React.FC<EmojiPickerProps> = ({ onSelectEmoji, onClose }) => {
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        onClose?.();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div
      ref={pickerRef}
      className="absolute bottom-full mb-2 bg-[rgb(var(--popover))] border border-[rgb(var(--border))] rounded-full shadow-lg p-1 flex gap-1 animate-fade-in-slide-up"
    >
      {reactions.map(emoji => (
        <button
          key={emoji}
          onClick={() => onSelectEmoji(emoji)}
          className="text-xl p-1 rounded-full hover:bg-[rgb(var(--accent))] transition-transform transform hover:scale-125"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
};