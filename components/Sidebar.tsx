import React, { useState, useRef, useEffect } from 'react';
import type { Conversation, UserProfile } from '../types';
import { PlusIcon } from './icons/PlusIcon';
import { TrashIcon } from './icons/TrashIcon';
import type { Persona } from '../../personas';
import { defaultPersona } from '../../personas';
import { SettingsIcon } from './icons/SettingsIcon';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onNewChat: () => void;
  onSwitchChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onRenameChat: (id: string, newTitle: string) => void;
  isOpen: boolean;
  onClose: () => void;
  personas: Persona[];
  userProfile: UserProfile;
  onOpenProfileSettings: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeConversationId,
  onNewChat,
  onSwitchChat,
  onDeleteChat,
  onRenameChat,
  isOpen,
  onClose,
  personas,
  userProfile,
  onOpenProfileSettings,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartPos = useRef({ x: 0, y: 0 });

  const [swipedId, setSwipedId] = useState<string | null>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const swipeStartRef = useRef(0);

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
        if (swipedId && itemRefs.current[swipedId] && !itemRefs.current[swipedId]?.contains(event.target as Node)) {
            setSwipedId(null);
        }
    };
    document.addEventListener('click', handleClickOutside, true);
    return () => document.removeEventListener('click', handleClickOutside, true);
  }, [swipedId]);


  const handleSaveRename = (id: string) => {
    if (editingText.trim() && editingText.trim() !== conversations.find(c => c.id === id)?.title) {
        onRenameChat(id, editingText.trim());
    }
    setEditingId(null);
    setEditingText('');
  };
  
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, id: string) => {
      if (e.key === 'Enter') {
          handleSaveRename(id);
      } else if (e.key === 'Escape') {
          setEditingId(null);
          setEditingText('');
      }
  };
  
  const handleTouchStart = (e: React.TouchEvent, convoId: string, convoTitle: string) => {
    if (swipedId && swipedId !== convoId) {
        setSwipedId(null);
    }

    touchStartPos.current = { x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY };
    longPressTimer.current = setTimeout(() => {
      longPressTimer.current = null;
      setEditingId(convoId);
      setEditingText(convoTitle);
    }, 500);
  };
  
  const handleTouchMove = (e: React.TouchEvent) => {
    const dx = Math.abs(e.targetTouches[0].clientX - touchStartPos.current.x);
    const dy = Math.abs(e.targetTouches[0].clientY - touchStartPos.current.y);
    if (dx > 10 || dy > 10) {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
        longPressTimer.current = null;
      }
    }
  };

  const handleTouchEnd = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleSwipeStart = (e: React.TouchEvent, id: string) => {
      if (editingId) return;
      if (swipedId && swipedId !== id) {
          setSwipedId(null);
      }
      swipeStartRef.current = e.targetTouches[0].clientX;
      const item = itemRefs.current[id];
      if (item) item.style.transition = 'none';
  };

  const handleSwipeMove = (e: React.TouchEvent, id: string) => {
      if (editingId) return;
      const item = itemRefs.current[id];
      if (!item) return;
      
      const deltaX = e.targetTouches[0].clientX - swipeStartRef.current;
      if (deltaX < 0 && deltaX > -100) {
        item.style.transform = `translateX(${deltaX}px)`;
      }
  };

  const handleSwipeEnd = (id: string) => {
      if (editingId) return;
      const item = itemRefs.current[id];
      if (!item) return;
      
      item.style.transition = 'transform 0.3s ease';
      const transformMatrix = new WebKitCSSMatrix(window.getComputedStyle(item).transform);
      const currentX = transformMatrix.m41;

      if (currentX < -44) {
          setSwipedId(id);
      } else {
          setSwipedId(null);
      }
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-30 md:hidden animate-fade-in"
          onClick={onClose}
        ></div>
      )}
      <aside
        className={`sidebar absolute md:relative flex flex-col w-64 bg-[rgb(var(--card))] border-r border-[rgb(var(--border))] z-40 h-full transform transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0`}
      >
        <div className="p-4 border-b border-[rgb(var(--border))]">
          <button
            onClick={onNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-base font-bold text-sky-700 dark:text-sky-300 bg-sky-500/10 rounded-lg hover:bg-sky-500/20 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 focus:ring-offset-[rgb(var(--card))]"
          >
            <PlusIcon className="w-5 h-5" />
            New Chat
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-2 space-y-1">
          <ul>
            {conversations.map(convo => {
              const persona = personas.find(p => p.id === convo.personaId) || defaultPersona;
              const isEditing = editingId === convo.id;
              const isSwiped = swipedId === convo.id;
              const isActive = activeConversationId === convo.id && !isEditing;
              
              return (
                <li key={convo.id} className="relative rounded-lg overflow-hidden">
                    <button 
                        onClick={() => onDeleteChat(convo.id)}
                        className="absolute inset-y-0 right-0 w-22 h-full flex items-center justify-center text-white px-4 bg-[rgb(var(--destructive))]"
                        aria-label={`Delete chat: ${convo.title}`}
                        tabIndex={isSwiped ? 0 : -1}
                    >
                        <TrashIcon className="w-5 h-5 mr-2"/> Delete
                    </button>
                    <div
                        ref={el => { itemRefs.current[convo.id] = el; }}
                        onTouchStart={(e) => handleSwipeStart(e, convo.id)}
                        onTouchMove={(e) => handleSwipeMove(e, convo.id)}
                        onTouchEnd={() => handleSwipeEnd(convo.id)}
                        style={{ 
                            transform: isSwiped ? 'translateX(-88px)' : 'translateX(0)',
                            transition: 'transform 0.3s ease',
                        }}
                        className={`relative z-10 w-full bg-[rgb(var(--card))] group ${isActive ? '' : 'hover:bg-[rgb(var(--accent))]'}`}
                    >
                        <div
                            onDoubleClick={() => {
                                setEditingId(convo.id);
                                setEditingText(convo.title);
                            }}
                            onTouchStart={(e) => handleTouchStart(e, convo.id, convo.title)}
                            onTouchMove={handleTouchMove}
                            onTouchEnd={handleTouchEnd}
                            onClick={(e) => {
                                if (!isEditing && longPressTimer.current === null && !swipedId) {
                                e.preventDefault();
                                onSwitchChat(convo.id);
                                } else if (swipedId) {
                                    setSwipedId(null);
                                }
                            }}
                            className={`relative flex items-center justify-between p-3 text-sm font-medium rounded-lg transition-colors cursor-pointer w-full ${
                                isActive
                                ? 'bg-sky-500/10 text-sky-800 dark:text-sky-200'
                                : 'text-[rgb(var(--foreground))]'
                            }`}
                        >
                            {isActive && (
                                <div className="absolute left-0 top-2 bottom-2 w-1 bg-sky-500 rounded-full" aria-hidden="true" />
                            )}
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                                <img src={persona.avatarUrl} alt={`${persona.name} persona icon`} className="w-6 h-6 rounded-full flex-shrink-0" />
                                {isEditing ? (
                                <input
                                    ref={inputRef}
                                    type="text"
                                    value={editingText}
                                    onChange={(e) => setEditingText(e.target.value)}
                                    onBlur={() => handleSaveRename(convo.id)}
                                    onKeyDown={(e) => handleKeyDown(e, convo.id)}
                                    className="w-full bg-white dark:bg-slate-900 border border-sky-400 rounded px-1 py-0.5 -ml-1 text-sm focus:outline-none focus:ring-1 focus:ring-sky-500"
                                />
                                ) : (
                                <span className="truncate flex-1 pr-2" title={convo.title}>{convo.title}</span>
                                )}
                            </div>
                            <button
                                onClick={(e) => {
                                e.stopPropagation();
                                onDeleteChat(convo.id);
                                }}
                                className="p-1 rounded-md text-[rgb(var(--muted-foreground))] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-[rgb(var(--accent))] hover:text-[rgb(var(--foreground))] transition-all hidden md:block"
                                aria-label={`Delete chat: ${convo.title}`}
                            >
                                <TrashIcon className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="p-2 border-t border-[rgb(var(--border))]">
          <button
              onClick={onOpenProfileSettings}
              className="w-full flex items-center gap-3 p-2 text-sm font-semibold text-[rgb(var(--foreground))] rounded-lg hover:bg-[rgb(var(--accent))] transition-colors mb-1"
              aria-label="Open profile settings"
          >
              <img src={userProfile.avatarUrl} alt={userProfile.name} className="w-7 h-7 rounded-full" />
              <span className="truncate flex-1 text-left">{userProfile.name}</span>
              <SettingsIcon className="w-5 h-5 text-[rgb(var(--muted-foreground))]" />
          </button>
          <div className="text-center text-xs text-[rgb(var(--muted-foreground))]">
            Quantum AI by <strong>Protkarsh</strong>
          </div>
        </div>
      </aside>
    </>
  );
};
