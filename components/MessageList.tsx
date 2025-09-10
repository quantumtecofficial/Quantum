import React, { useRef, useEffect, useState } from 'react';
import type { Message as MessageType, UserProfile } from '../types';
import { Message } from './Message';
import type { Persona } from '../../personas';
import { WelcomeScreen } from './WelcomeScreen';
import { ArrowDownIcon } from './icons/ArrowDownIcon';
import { Sender } from '../types';
import { TypingIndicator } from './TypingIndicator';

interface MessageListProps {
  messages: MessageType[];
  searchQuery: string;
  activePersona: Persona;
  onSendMessage: (message?: string, images?: File[], options?: any) => void;
  onViewImage: (url: string) => void;
  onRetryMessage: (failedBotMessageId: string) => void;
  onReactToMessage: (messageId: string, emoji: string) => void;
  speakingMessageId: string | null;
  speakingProgress: number;
  onToggleSpeakMessage: (messageId: string, text: string) => void;
  isTtsEnabled: boolean;
  userProfile: UserProfile;
}

export const MessageList: React.FC<MessageListProps> = ({ 
  messages, 
  searchQuery, 
  activePersona, 
  onSendMessage, 
  onViewImage,
  onRetryMessage,
  onReactToMessage,
  speakingMessageId,
  speakingProgress,
  onToggleSpeakMessage,
  isTtsEnabled,
  userProfile,
}) => {
  const mainRef = useRef<HTMLElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const scrollToBottom = (behavior: 'smooth' | 'auto' = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
    setShowScrollButton(false);
  };

  const lastMessage = messages[messages.length - 1];
  const isBotStreaming = lastMessage?.sender === Sender.Bot && !!lastMessage.isStreaming;

  // The typing indicator should appear when:
  // 1. The AI is preparing a text response but hasn't sent any part of it yet (the message is still empty).
  // 2. The AI is actively generating an image or video. In this case, the indicator appears
  //    alongside the "Generating..." text message for better user feedback during long operations.
  const showTypingIndicator = isBotStreaming && (
    (!lastMessage.text && !lastMessage.imageData && !lastMessage.videoData && !lastMessage.audioData) ||
    activePersona.isImageGenerator || 
    activePersona.isVideoGenerator
  );


  useEffect(() => {
    // Scroll instantly if the user sent a new message or AI is typing
    const behavior = (lastMessage?.sender === Sender.User || lastMessage?.isStreaming) ? 'smooth' : 'auto';
    scrollToBottom(behavior);
  }, [messages, showTypingIndicator]);
  
  useEffect(() => {
    const mainEl = mainRef.current;
    if (!mainEl) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = mainEl;
      const isScrolledUp = scrollHeight - scrollTop > clientHeight + (clientHeight / 2);
      setShowScrollButton(isScrolledUp);
    };

    mainEl.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      mainEl.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const isNewChat = messages.length <= 1;

  return (
    <main ref={mainRef} className="relative flex-grow overflow-y-auto p-3 sm:p-4 md:p-6">
      {isNewChat ? (
        <WelcomeScreen persona={activePersona} onSendMessage={onSendMessage} />
      ) : (
        <div className="space-y-1">
          {messages.map((msg, index) => {
             if (msg.id === 'initial-message') return null;

             const prevMessage = messages[index - 1];
             const nextMessage = messages[index + 1];
 
             const isFirstInGroup = !prevMessage || prevMessage.sender !== msg.sender || prevMessage.id === 'initial-message';
             const isLastInGroup = !nextMessage || nextMessage.sender !== msg.sender || nextMessage.isStreaming;
             
             const handleRetry = msg.isError ? () => onRetryMessage(msg.id) : undefined;
             const handleCopy = msg.sender === Sender.Bot && !msg.isError && msg.text ? () => navigator.clipboard.writeText(msg.text!) : undefined;

            return (
              <Message 
                key={msg.id} 
                message={msg} 
                searchQuery={searchQuery} 
                activePersona={activePersona}
                isFirstInGroup={isFirstInGroup}
                isLastInGroup={isLastInGroup}
                onViewImage={onViewImage}
                onRetry={handleRetry}
                onCopy={handleCopy}
                onReact={(emoji) => onReactToMessage(msg.id, emoji)}
                isSpeaking={msg.id === speakingMessageId}
                speakingProgress={speakingProgress}
                onToggleSpeak={() => msg.text && onToggleSpeakMessage(msg.id, msg.text)}
                isTtsEnabled={isTtsEnabled}
                userProfile={userProfile}
              />
            );
          })}
          {showTypingIndicator && <TypingIndicator activePersona={activePersona} />}
        </div>
      )}
      <div ref={messagesEndRef} />
      
      {showScrollButton && (
        <button
          onClick={() => scrollToBottom()}
          className="absolute bottom-6 right-6 z-10 p-2 bg-[rgb(var(--card))] rounded-full shadow-lg text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))] transition-all animate-fade-in-slide-up"
          aria-label="Scroll to latest messages"
        >
          <ArrowDownIcon className="w-6 h-6" />
        </button>
      )}
    </main>
  );
};