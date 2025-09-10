import React, { useRef, useEffect, useState } from 'react';
import type { Message as MessageType, UserProfile } from '../types';
import { Sender } from '../types';
import type { Persona } from '../../personas';
import { MarkdownRenderer } from './MarkdownRenderer';
import { LinkIcon } from './icons/LinkIcon';
import { CopyIcon } from './icons/CopyIcon';
import { RefreshIcon } from './icons/RefreshIcon';
import { EmojiIcon } from './icons/EmojiIcon';
import { EmojiPicker } from './EmojiPicker';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import { StopIcon } from './icons/StopIcon';
import { VideoPlayer } from './VideoPlayer';
import { SpeakerOnIcon } from './icons/SpeakerOnIcon';

interface MessageProps {
  message: MessageType;
  searchQuery: string;
  activePersona: Persona;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  onViewImage: (url: string) => void;
  onRetry?: () => void;
  onCopy?: () => void;
  onReact: (emoji: string) => void;
  isSpeaking: boolean;
  speakingProgress: number;
  onToggleSpeak: () => void;
  isTtsEnabled: boolean;
  userProfile: UserProfile;
}

const useTypingAnimation = (text = '', isStreaming: boolean, onComplete: () => void) => {
  const [displayedText, setDisplayedText] = useState('');
  
  useEffect(() => {
    if (!isStreaming) {
      setDisplayedText(text);
      return;
    }

    setDisplayedText('');
    let index = 0;
    const intervalId = setInterval(() => {
      if (index < text.length) {
        setDisplayedText(prev => prev + text.charAt(index));
        index++;
      } else {
        clearInterval(intervalId);
        onComplete();
      }
    }, 20); // Adjust speed as needed

    return () => clearInterval(intervalId);
  }, [text, isStreaming, onComplete]);

  return displayedText;
};

const escapeRegExp = (str: string) => {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const getHighlightedText = (text: string, highlight: string): React.ReactNode => {
  const trimmedHighlight = highlight.trim();
  if (!trimmedHighlight) {
    return text;
  }
  
  const escapedHighlight = escapeRegExp(trimmedHighlight);
  const parts = text.split(new RegExp(`(${escapedHighlight})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === trimmedHighlight.toLowerCase() ? (
          <mark key={i}>{part}</mark>
        ) : (
          part
        )
      )}
    </>
  );
};

export const Message: React.FC<MessageProps> = ({ 
  message, 
  searchQuery, 
  activePersona, 
  isFirstInGroup, 
  isLastInGroup,
  onViewImage,
  onRetry,
  onCopy,
  onReact,
  isSpeaking,
  speakingProgress,
  onToggleSpeak,
  isTtsEnabled,
  userProfile,
}) => {
  const [showHoverActions, setShowHoverActions] = useState(false);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isAnimationComplete, setIsAnimationComplete] = useState(!message.isStreaming);
  const animatedText = useTypingAnimation(message.text, !!message.isStreaming, () => setIsAnimationComplete(true));
  const longPressTimer = useRef<number | null>(null);
  const touchStartPos = useRef({ x: 0, y: 0 });

  const hasContent = !!(message.text || (message.imageData && message.imageData.length > 0) || (message.videoData && message.videoData.length > 0) || message.audioData);
  if (message.isStreaming && !hasContent && message.sender === Sender.Bot) {
    return null; // Don't render empty streaming bubbles; TypingIndicator handles this state.
  }

  const isUserMessage = message.sender === Sender.User || !!message.isTranscript;
  
  const images = message.imageData?.map(img => `data:${img.mimeType};base64,${img.base64}`) || [];
  const imageCount = images.length;
    
  const baseBubbleStyles = 'relative max-w-full break-words overflow-hidden transition-all duration-200 shadow-sm';
  let bubbleClasses = baseBubbleStyles;
  
  if (isUserMessage) {
    bubbleClasses += ' bg-sky-500 text-white';
    bubbleClasses += isFirstInGroup && isLastInGroup ? ' rounded-2xl rounded-br-lg' :
                     isFirstInGroup ? ' rounded-t-2xl rounded-bl-2xl rounded-br-lg' :
                     isLastInGroup ? ' rounded-b-2xl rounded-tl-2xl rounded-br-lg' :
                     ' rounded-l-2xl rounded-r-lg';
  } else {
    bubbleClasses += ' bg-[rgb(var(--card))] text-[rgb(var(--card-foreground))] border border-[rgb(var(--border))]';
    bubbleClasses += isFirstInGroup && isLastInGroup ? ' rounded-2xl rounded-bl-lg' :
                     isFirstInGroup ? ' rounded-t-2xl rounded-br-2xl rounded-bl-lg' :
                     isLastInGroup ? ' rounded-b-2xl rounded-tr-2xl rounded-bl-lg' :
                     ' rounded-r-2xl rounded-l-lg';
  }
  
  if (message.isError) {
    bubbleClasses = `${baseBubbleStyles} bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20 rounded-2xl rounded-bl-lg`;
  }

  const formattedTime = message.timestamp.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

  const animationClass = isUserMessage ? 'animate-fade-in-slide-right' : 'animate-fade-in-slide-left';

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartPos.current = { x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY };
    longPressTimer.current = window.setTimeout(() => {
      e.preventDefault();
      setIsActionsMenuOpen(true);
    }, 500); // 500ms for long press
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const dx = Math.abs(e.targetTouches[0].clientX - touchStartPos.current.x);
    const dy = Math.abs(e.targetTouches[0].clientY - touchStartPos.current.y);
    if (dx > 10 || dy > 10) { // If user moves finger, it's a scroll
      if (longPressTimer.current) clearTimeout(longPressTimer.current);
    }
  };

  const handleTouchEnd = () => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  };
  
  const closeAllPopups = () => {
      setIsActionsMenuOpen(false);
      setIsPickerOpen(false);
  }

  const renderActions = () => {
    if (isSpeaking) {
      return (
        <button onClick={onToggleSpeak} className="p-1.5 rounded-full text-[rgb(var(--muted-foreground))] bg-sky-500/10 hover:bg-sky-500/20 text-sky-600" aria-label="Stop speaking">
          <StopIcon className="w-5 h-5" />
        </button>
      );
    }
    return (
      <>
        {isTtsEnabled && message.sender === Sender.Bot && message.text && (
          <button onClick={onToggleSpeak} className="p-1.5 rounded-full text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] hover:text-[rgb(var(--foreground))]" aria-label="Read message aloud">
            <SpeakerOnIcon className="w-5 h-5" />
          </button>
        )}
        <div className="relative">
            <button onClick={() => setIsPickerOpen(p => !p)} className="p-1.5 rounded-full text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] hover:text-[rgb(var(--foreground))]" aria-label="Add reaction"><EmojiIcon className="w-5 h-5" /></button>
            {isPickerOpen && <EmojiPicker onSelectEmoji={(emoji) => { onReact(emoji); setIsPickerOpen(false); }} onClose={() => setIsPickerOpen(false)} />}
        </div>
        {onCopy && (
            <button onClick={onCopy} className="p-1.5 rounded-full text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] hover:text-[rgb(var(--foreground))]" aria-label="Copy text"><CopyIcon className="w-5 h-5" /></button>
        )}
        {onRetry && (
            <button onClick={onRetry} className="p-1.5 rounded-full text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] hover:text-[rgb(var(--foreground))]" aria-label="Retry sending"><RefreshIcon className="w-5 h-5" /></button>
        )}
      </>
    );
  };
  
  const renderMobileActions = () => {
    if (isSpeaking) {
       return (
         <button onClick={() => { onToggleSpeak(); closeAllPopups(); }} className="p-2 rounded-full hover:bg-[rgb(var(--accent))]" aria-label="Stop speaking">
           <StopIcon className="w-5 h-5 text-sky-600" />
         </button>
       );
    }
    return (
      <>
        {isTtsEnabled && message.sender === Sender.Bot && message.text && (
            <button onClick={() => { onToggleSpeak(); closeAllPopups(); }} className="p-2 rounded-full hover:bg-[rgb(var(--accent))]" aria-label="Read message aloud">
                <SpeakerOnIcon className="w-5 h-5" />
            </button>
        )}
        <div className="relative">
          <button onClick={() => setIsPickerOpen(p => !p)} className="p-2 rounded-full hover:bg-[rgb(var(--accent))]" aria-label="Add reaction">
              <EmojiIcon className="w-5 h-5" />
          </button>
          {isPickerOpen && <EmojiPicker onSelectEmoji={(emoji) => { onReact(emoji); closeAllPopups(); }} onClose={() => setIsPickerOpen(false)} />}
        </div>
        {onCopy && (
            <button onClick={() => { onCopy(); closeAllPopups(); }} className="p-2 rounded-full hover:bg-[rgb(var(--accent))]" aria-label="Copy text">
                <CopyIcon className="w-5 h-5" />
            </button>
        )}
        {onRetry && (
            <button onClick={() => { onRetry(); closeAllPopups(); }} className="p-2 rounded-full hover:bg-[rgb(var(--accent))]" aria-label="Retry sending">
                <RefreshIcon className="w-5 h-5" />
            </button>
        )}
      </>
    );
  };

  return (
    <div 
      className={`group relative flex items-start max-w-[90%] sm:max-w-md lg:max-w-3xl ${animationClass} ${isUserMessage ? 'ml-auto' : ''}`}
      onMouseEnter={() => setShowHoverActions(true)}
      onMouseLeave={() => setShowHoverActions(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* --- Desktop Hover Actions --- */}
      <div className={`
        absolute top-1/2 -translate-y-1/2 hidden md:flex items-center gap-1 transition-opacity duration-200 z-10
        ${isUserMessage ? 'left-0 -translate-x-full pr-2' : 'right-0 translate-x-full pl-2'}
        ${showHoverActions || isSpeaking ? 'opacity-100' : 'opacity-0'}
      `}>
        {renderActions()}
        <span className="text-xs text-[rgb(var(--muted-foreground))] whitespace-nowrap hidden sm:block">{formattedTime}</span>
      </div>

      {/* --- Mobile Long-Press Actions Menu --- */}
      {isActionsMenuOpen && (
         <>
            <div className="fixed inset-0 z-20" onClick={closeAllPopups} />
            <div 
                className={`absolute z-30 flex items-center gap-1 p-1 bg-[rgb(var(--popover))] border border-[rgb(var(--border))] rounded-full shadow-lg ${isUserMessage ? 'bottom-0 right-12' : 'bottom-0 left-12'} animate-fade-in-slide-up`}
            >
                {renderMobileActions()}
            </div>
        </>
      )}

      <div className={`flex w-full items-end gap-2 ${isUserMessage ? 'flex-row-reverse' : 'flex-row'}`}>
        <div className="flex-shrink-0 w-8 h-8">
            {isLastInGroup && (
                isUserMessage ? (
                    <img
                        src={userProfile.avatarUrl}
                        alt={userProfile.name}
                        className="w-full h-full rounded-full object-cover bg-[rgb(var(--secondary))]"
                    />
                ) : (
                    <img
                        src={activePersona.avatarUrl}
                        alt={`${activePersona.name} avatar`}
                        className="w-full h-full rounded-full object-cover bg-[rgb(var(--secondary))]"
                    />
                )
            )}
        </div>
        <div className='flex flex-col flex-grow min-w-0'>
          <div className={bubbleClasses}>
            {imageCount > 0 && (
              <div
                className={`grid gap-1.5 p-1 ${
                  imageCount === 1
                    ? 'grid-cols-1'
                    : imageCount === 2 || imageCount === 4
                    ? 'grid-cols-2'
                    : imageCount === 3
                    ? 'grid-cols-2 grid-rows-2'
                    : imageCount >= 5
                    ? 'grid-cols-[repeat(6,1fr)] grid-rows-2'
                    : ''
                }`}
              >
                {images.map((url, index) => {
                  let itemClasses = '';
                  if (imageCount === 3) {
                    if (index === 0) itemClasses = 'row-span-2';
                  } else if (imageCount >= 5) {
                    // For 5+ images: 2 on top (3-col span each), 3 on bottom (2-col span each)
                    if (index < 2) itemClasses = 'col-span-3';
                    else itemClasses = 'col-span-2';
                  }

                  return (
                    <div
                      key={index}
                      className={`cursor-pointer relative overflow-hidden rounded-lg group/image bg-[rgb(var(--secondary))] ${
                        imageCount === 1 ? '' : 'aspect-square'
                      } ${itemClasses}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewImage(url);
                      }}
                    >
                      <img
                        src={url}
                        alt={`User content ${index + 1}`}
                        className={`transition-transform duration-300 group-hover/image:scale-105 ${
                          imageCount === 1
                            ? 'w-full h-auto max-h-80 object-contain rounded-lg'
                            : 'absolute inset-0 w-full h-full object-contain'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            )}
             {message.videoData && message.videoData.length > 0 && (
                <div className="p-1">
                   <VideoPlayer message={message} />
                </div>
            )}
            {message.audioData ? (
              <VoiceNotePlayer audioData={message.audioData} isUserMessage={isUserMessage} />
            ) : (message.isStreaming && !isAnimationComplete) ? (
                <div className="px-3 py-1">
                  <div className="prose prose-sm max-w-none text-[rgb(var(--foreground))]">
                      <p>{animatedText}<span className="inline-block w-2 h-4 bg-current rounded-sm ml-0.5 cursor-blink"></span></p>
                  </div>
                </div>
            ) : (
                message.text && (
                  <MarkdownRenderer text={getHighlightedText(message.text, searchQuery) as string} />
                )
            )}
             {isSpeaking && (
                <div className="absolute bottom-0 left-0 h-1 bg-sky-500/50" style={{ width: `${speakingProgress}%`, transition: 'width 0.2s linear' }} />
             )}
          </div>
          {message.reactions && message.reactions.length > 0 && (
            <div className={`flex gap-1 mt-1.5 ${isUserMessage ? 'justify-end' : 'ml-10'}`}>
              {message.reactions.map((emoji, index) => (
                <button 
                  key={index}
                  onClick={() => onReact(emoji)}
                  className="px-2 py-0.5 bg-sky-500/10 text-sky-700 dark:text-sky-300 rounded-full text-xs border border-sky-500/20 hover:bg-sky-500/20 transition-colors"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
           {message.groundingMetadata && message.groundingMetadata.length > 0 && (
            <div className={`mt-2 text-xs text-[rgb(var(--muted-foreground))] ${isUserMessage ? 'mr-10' : 'ml-10'}`}>
                <h4 className="font-bold mb-1 flex items-center gap-1.5"><LinkIcon className="w-3.5 h-3.5" /> Sources:</h4>
                <ul className="space-y-1">
                    {message.groundingMetadata.map((source, index) => (
                        <li key={index} className="truncate">
                            <a 
                                href={source.uri} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-sky-600 dark:text-sky-400 hover:underline"
                                title={source.title}
                            >
                                {index + 1}. {source.title}
                            </a>
                        </li>
                    ))}
                </ul>
            </div>
           )}
        </div>
      </div>
    </div>
  );
};