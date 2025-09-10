import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Chat } from '@google/genai';
import { Header } from './components/Header';
import { MessageList } from './components/MessageList';
import { MessageInput } from './components/MessageInput';
import { Sidebar } from './components/Sidebar';
import { ai, initializeChat } from './services/geminiService';
import { speak, cancel, getAvailableVoices, saveSelectedVoiceURI, loadSelectedVoiceURI, saveTtsEnabledState, loadTtsEnabledState } from './services/ttsService';
import { loadUserProfile, saveUserProfile, defaultProfile } from './services/profileService';
import type { Message, Conversation, MusicTrack, UserProfile } from './types';
import { Sender } from './types';
import { personas, defaultPersona, Persona } from './personas';
import { Notification } from './components/Notification';
import { ImageLightbox } from './components/ImageLightbox';
import { ProfileSettings } from './components/ProfileSettings';

const CONVERSATIONS_KEY = 'quantum-ai-conversations';
const THEME_KEY = 'quantum-ai-theme';
const ZOOM_KEY = 'quantum-ai-zoom';

const defaultInitialMessage: Message = {
  id: 'initial-message',
  text: "Hello! I'm Quantum AI, developed by Protkarsh. How can I assist you today?",
  sender: Sender.Bot,
  timestamp: new Date(),
};

const createNewConversation = (): Conversation => {
  const newId = `convo-${Date.now()}`;
  return {
    id: newId,
    title: 'New Chat',
    messages: [defaultInitialMessage],
    personaId: defaultPersona.id,
  };
};

const loadConversations = (): { conversations: Conversation[]; activeId: string } => {
  try {
    const savedData = localStorage.getItem(CONVERSATIONS_KEY);
    if (savedData) {
      const conversations: Conversation[] = JSON.parse(savedData).map((convo: any) => ({
        ...convo,
        personaId: convo.personaId || defaultPersona.id,
        messages: convo.messages.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp),
          reactions: msg.reactions || [],
        })),
      }));
      if (conversations.length > 0) {
        return { conversations, activeId: conversations[0].id };
      }
    }
  } catch (error) {
    console.error("Failed to load conversations from localStorage", error);
  }

  const newConversation = createNewConversation();
  return { conversations: [newConversation], activeId: newConversation.id };
};

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      resolve((reader.result as string).split(',')[1]);
    };
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
};

const getHistoryForGemini = (conversation: Conversation) => {
    return conversation.messages
        .slice(1)
        .filter(msg => !msg.isError && !msg.isStreaming)
        .map(msg => {
            const parts: any[] = [];
            if (msg.imageData) {
                msg.imageData.forEach(img => {
                    parts.push({
                        inlineData: {
                            mimeType: img.mimeType,
                            data: img.base64
                        }
                    });
                });
            }
            if (msg.audioData) {
                parts.push({
                    inlineData: {
                        mimeType: msg.audioData.mimeType,
                        data: msg.audioData.base64
                    }
                });
            }
            if (msg.text) {
                parts.push({ text: msg.text });
            }
            
            if (parts.length === 0) return null;

            return {
                role: msg.sender === Sender.User ? 'user' as const : 'model' as const,
                parts,
            };
        }).filter((item): item is NonNullable<typeof item> => item !== null);
};


const App: React.FC = () => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activePersona, setActivePersona] = useState<Persona>(defaultPersona);
  const chatRef = useRef<Chat | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  const [isTtsEnabled, setIsTtsEnabled] = useState<boolean>(loadTtsEnabledState);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string | null>(loadSelectedVoiceURI());
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [speakingProgress, setSpeakingProgress] = useState(0);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem(THEME_KEY) as 'light' | 'dark') || 'light';
  });
  const [zoomLevel, setZoomLevel] = useState<number>(() => {
    try {
      const savedZoom = localStorage.getItem(ZOOM_KEY);
      const zoom = savedZoom ? parseInt(savedZoom, 10) : 80;
      return isNaN(zoom) ? 80 : zoom;
    } catch {
      return 80;
    }
  });
  const [userProfile, setUserProfile] = useState<UserProfile>(defaultProfile);
  const [isProfileSettingsOpen, setIsProfileSettingsOpen] = useState(false);

  const activeConversation = conversations.find(c => c.id === activeConversationId);
  const lastMessage = activeConversation?.messages[activeConversation.messages.length - 1];
  const lastBotMessageFailedId = (lastMessage && lastMessage.sender === Sender.Bot && lastMessage.isError)
      ? lastMessage.id
      : undefined;

  useEffect(() => {
    getAvailableVoices().then(voices => {
        const filteredVoices = voices.filter(
          voice => voice.lang.startsWith('en') || voice.lang.startsWith('hi')
        );
        setAvailableVoices(filteredVoices);
    });
  }, []);

  const showNotification = useCallback((message: string) => {
    setNotification(message);
    setTimeout(() => {
      setNotification(null);
    }, 3000);
  }, []);

  useEffect(() => {
    const { conversations: loadedConversations, activeId } = loadConversations();
    setConversations(loadedConversations);
    setActiveConversationId(activeId);
    setUserProfile(loadUserProfile());
  }, []);

  useEffect(() => {
    if (conversations.length > 0) {
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
    }
  }, [conversations]);
  
  useEffect(() => {
    saveTtsEnabledState(isTtsEnabled);
  }, [isTtsEnabled]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${zoomLevel}%`;
    localStorage.setItem(ZOOM_KEY, String(zoomLevel));
  }, [zoomLevel]);

  const handleToggleTheme = useCallback(() => {
    setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoomLevel(prev => Math.min(150, prev + 10));
  }, []);
  
  const handleZoomOut = useCallback(() => {
    setZoomLevel(prev => Math.max(50, prev - 10));
  }, []);

  useEffect(() => {
    if (activeConversation) {
      const persona = personas.find(p => p.id === activeConversation.personaId) || defaultPersona;
      setActivePersona(persona);
      if (!persona.useGoogleSearch && !persona.isImageGenerator && !persona.isVideoGenerator) {
        const history = getHistoryForGemini(activeConversation);
        chatRef.current = initializeChat(persona.systemInstruction, history);
      } else {
        chatRef.current = null;
      }
    }
  }, [activeConversationId, conversations, activeConversation]);
  
  const updateConversation = useCallback((conversationId: string, updater: (convo: Conversation) => Conversation) => {
      setConversations(prev => prev.map(c => (c.id === conversationId ? updater(c) : c)));
  }, []);
  
  const resetSearch = useCallback(() => {
    setIsSearchActive(false);
    setSearchQuery('');
  }, []);
  
  const handleToggleSearch = useCallback((active: boolean) => {
      setIsSearchActive(active);
      if (!active) setSearchQuery('');
  }, []);

  const handleSearch = useCallback((query: string) => {
      setSearchQuery(query);
  }, []);

  const handleSendMessage = useCallback(async (text: string = '', images?: File[] | null, options: { isTranscript?: boolean; audioData?: Message['audioData']; voiceover?: string; music?: MusicTrack | ''; _retriedImageData?: Message['imageData'] } = {}) => {
    const { isTranscript, audioData, voiceover, music, _retriedImageData } = options;
    const originatedFromVoice = !!audioData || !!isTranscript;
    if ((!text.trim() && (!images || images.length === 0) && !audioData && (!_retriedImageData || _retriedImageData.length === 0)) || !activeConversationId) return;
    
    resetSearch();
    cancel(); 
    
    let imageParts: any[] = [];
    if (images && images.length > 0) {
      imageParts = await Promise.all(images.map(file => fileToGenerativePart(file)));
    } else if (_retriedImageData && _retriedImageData.length > 0) {
      imageParts = _retriedImageData.map(img => ({
        inlineData: { data: img.base64, mimeType: img.mimeType }
      }));
    }
    
    if (activePersona.isImageGenerator) {
      if (!text.trim()) {
        showNotification("Please describe the image you want to create.");
        return;
      }
      const userMessage: Message = {
        id: `user-${Date.now()}`,
        text,
        sender: Sender.User,
        timestamp: new Date(),
      };
      updateConversation(activeConversationId, convo => {
        const isNewChat = convo.messages.length <= 1;
        return {
          ...convo,
          title: isNewChat ? text.trim().substring(0, 30) : convo.title,
          messages: [...convo.messages, userMessage],
        };
      });
      const botMessageId = `bot-${Date.now()}`;
      const botMessagePlaceholder: Message = {
        id: botMessageId,
        sender: Sender.Bot,
        timestamp: new Date(),
        isStreaming: true,
        text: '🎨 Generating your image...',
      };
      updateConversation(activeConversationId, convo => ({
        ...convo,
        messages: [...convo.messages, botMessagePlaceholder],
      }));
      try {
        const response = await ai.models.generateImages({
          model: 'imagen-4.0-generate-001',
          prompt: text,
          config: {
            numberOfImages: 1,
            outputMimeType: 'image/png',
            aspectRatio: '1:1',
          },
        });
        const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
        const imageData = [{ base64: base64ImageBytes, mimeType: 'image/png' }];
        updateConversation(activeConversationId, convo => ({
          ...convo,
          messages: convo.messages.map(msg =>
            msg.id === botMessageId ? { ...msg, imageData, isStreaming: false, text: undefined } : msg
          ),
        }));
      } catch (e: any) {
        console.error('Error generating image:', e);
        let errorMessage = 'Sorry, I couldn\'t create that image. Please try a different prompt.';
        const errorString = JSON.stringify(e);
        if (errorString.includes('RESOURCE_EXHAUSTED') || errorString.includes('quota exceeded')) {
            errorMessage = 'Image generation failed: Your API quota has been exceeded. Please check your Google AI Studio account for details.';
        }
        updateConversation(activeConversationId, convo => ({
          ...convo,
          messages: convo.messages.map(msg =>
            msg.id === botMessageId ? { ...msg, text: errorMessage, isError: true, isStreaming: false } : msg
          ),
        }));
      }
    } else if (activePersona.isVideoGenerator) {
        if (!text.trim()) {
            showNotification("Please describe the video you want to create.");
            return;
        }
        if (images && images.length > 1) {
            showNotification("You can only provide one image for video generation.");
            return;
        }
        const userMessage: Message = {
            id: `user-${Date.now()}`,
            text,
            sender: Sender.User,
            timestamp: new Date(),
            imageData: imageParts.length > 0 ? imageParts.map(part => ({
                base64: part.inlineData.data,
                mimeType: part.inlineData.mimeType,
            })) : undefined,
            voiceover: voiceover || undefined,
            music: music || undefined,
        };
        updateConversation(activeConversationId, convo => {
            const isNewChat = convo.messages.length <= 1;
            return {
                ...convo,
                title: isNewChat ? text.trim().substring(0, 30) : convo.title,
                messages: [...convo.messages, userMessage],
            };
        });
        const botMessageId = `bot-${Date.now()}`;
        const botMessagePlaceholder: Message = {
            id: botMessageId,
            sender: Sender.Bot,
            timestamp: new Date(),
            isStreaming: true,
            text: '🎬 Preparing to generate your video...',
            voiceover: voiceover || undefined,
            music: music || undefined,
        };
        updateConversation(activeConversationId, convo => ({
            ...convo,
            messages: [...convo.messages, botMessagePlaceholder],
        }));
        try {
            const generationParams: any = {
                model: 'veo-2.0-generate-001',
                prompt: text,
                config: { numberOfVideos: 1 }
            };
            if (imageParts.length > 0) {
                generationParams.image = {
                    imageBytes: imageParts[0].inlineData.data,
                    mimeType: imageParts[0].inlineData.mimeType
                };
            }

            const statusUpdates: string[] = [];
            statusUpdates.push("Initializing generation process...");
            if (imageParts.length > 0) {
                statusUpdates.push("Uploading and analyzing assets...");
            } else {
                statusUpdates.push("Analyzing your prompt...");
            }
            statusUpdates.push("Generating scene-by-scene storyboard...");
            if (voiceover) {
                statusUpdates.push("Synthesizing voiceover audio...");
            }
            statusUpdates.push("Rendering video frames (this can take a moment)...");
            if (music) {
                statusUpdates.push("Synchronizing background music...");
            }
            statusUpdates.push("Applying post-processing effects...");
            statusUpdates.push("Finalizing the video output...");

            let operation = await ai.models.generateVideos(generationParams);
            let updateIndex = 0;
            while (!operation.done) {
                await new Promise(resolve => setTimeout(resolve, 10000));
                updateConversation(activeConversationId, convo => ({
                    ...convo,
                    messages: convo.messages.map(msg =>
                        msg.id === botMessageId ? { ...msg, text: `🎬 ${statusUpdates[updateIndex % statusUpdates.length]}` } : msg
                    ),
                }));
                updateIndex++;
                operation = await ai.operations.getVideosOperation({ operation: operation });
            }
            const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
            if (!downloadLink) {
                throw new Error("Video generation succeeded but no download link was provided.");
            }
            updateConversation(activeConversationId, convo => ({
                ...convo,
                messages: convo.messages.map(msg =>
                    msg.id === botMessageId ? { ...msg, text: '⬇️ Downloading your video...' } : msg
                ),
            }));
            const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
            if (!videoResponse.ok) {
                throw new Error(`Failed to download video: ${videoResponse.statusText}`);
            }
            const videoBlob = await videoResponse.blob();
            
            // Re-create the blob with an explicit MIME type to prevent "no supported sources" error.
            const safeVideoBlob = new Blob([videoBlob], { type: 'video/mp4' });

            const videoUrlAsBase64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onerror = reject;
              reader.onload = () => {
                  resolve(reader.result as string);
              };
              reader.readAsDataURL(safeVideoBlob);
            });

            const videoData = [{ uri: videoUrlAsBase64, mimeType: safeVideoBlob.type }];
            updateConversation(activeConversationId, convo => ({
                ...convo,
                messages: convo.messages.map(msg =>
                    msg.id === botMessageId ? { ...msg, videoData, isStreaming: false, text: undefined } : msg
                ),
            }));
        } catch (e: any) {
            console.error('Error generating video:', e);
            let errorMessage = 'Sorry, I couldn\'t create that video. Please try a different prompt.';
            const errorString = JSON.stringify(e);
            if (errorString.includes('RESOURCE_EXHAUSTED') || errorString.includes('quota exceeded')) {
                errorMessage = 'Video generation failed: Your API quota has been exceeded. Please check your Google AI Studio account for details.';
            }
            updateConversation(activeConversationId, convo => ({
                ...convo,
                messages: convo.messages.map(msg =>
                    msg.id === botMessageId ? { ...msg, text: errorMessage, isError: true, isStreaming: false } : msg
                ),
            }));
        }
    } else {
      const userMessage: Message = {
        id: `user-${Date.now()}`,
        text: text,
        sender: Sender.User,
        timestamp: new Date(),
        isTranscript,
        imageData: imageParts.length > 0 ? imageParts.map(part => ({
          base64: part.inlineData.data,
          mimeType: part.inlineData.mimeType,
        })) : undefined,
        audioData: audioData,
      };

      const currentConvo = conversations.find(c => c.id === activeConversationId);
      if (!currentConvo) {
        console.error("handleSendMessage: Active conversation not found");
        return;
      }
      
      const isNewChat = currentConvo.messages.length <= 1;
      const newTitle = text.trim().substring(0, 30) || (imageParts.length > 0 ? `${imageParts.length} Images` : (audioData ? "Voice Note" : "New Chat"));
      
      const conversationForHistory: Conversation = {
        ...currentConvo,
        title: isNewChat ? newTitle : currentConvo.title,
        messages: [...currentConvo.messages, userMessage],
      };

      const botMessageId = `bot-${Date.now()}`;
      const botMessagePlaceholder: Message = {
        id: botMessageId,
        sender: Sender.Bot,
        timestamp: new Date(),
        isStreaming: true,
      };
      
      const conversationForStateUpdate: Conversation = {
          ...conversationForHistory,
          messages: [...conversationForHistory.messages, botMessagePlaceholder],
      };

      setConversations(prev => prev.map(c => c.id === activeConversationId ? conversationForStateUpdate : c));

      try {
        let stream;
        const messageParts: any[] = [];
        if (imageParts.length > 0) messageParts.push(...imageParts);
        if (audioData) {
            messageParts.push({ 
                inlineData: { data: audioData.base64, mimeType: audioData.mimeType } 
            });
        }
        if (text.trim()) messageParts.push({ text });
        
        const history = getHistoryForGemini(conversationForHistory);

        if (activePersona.useGoogleSearch) {
          stream = await ai.models.generateContentStream({
              model: 'gemini-2.5-flash',
              contents: history,
              config: { tools: [{ googleSearch: {} }] },
          });
        } else {
          stream = await ai.models.generateContentStream({
              model: 'gemini-2.5-flash',
              contents: history,
              config: { systemInstruction: activePersona.systemInstruction },
          });
        }
        
        let accumulatedText = '';
        let finalResponse: any = null;
        for await (const chunk of stream) {
          accumulatedText += chunk.text;
          finalResponse = chunk;
          updateConversation(activeConversationId, convo => ({
            ...convo,
            messages: convo.messages.map(msg =>
              msg.id === botMessageId ? { ...msg, text: accumulatedText } : msg
            ),
          }));
        }
        
        const groundingChunks = finalResponse?.candidates?.[0]?.groundingMetadata?.groundingChunks;
        const groundingMetadata = groundingChunks
          ?.map((chunk: any) => chunk.web)
          .filter((web: any) => web?.uri && web?.title);

        updateConversation(activeConversationId, convo => ({
          ...convo,
          messages: convo.messages.map(msg =>
            msg.id === botMessageId ? { ...msg, text: accumulatedText, groundingMetadata, isStreaming: false } : msg
          ),
        }));
        
        if (isTtsEnabled && originatedFromVoice && accumulatedText) {
          cancel(); // Always cancel before speaking to ensure a clean state.
          setTimeout(() => {
            speak(accumulatedText, selectedVoiceURI, {
              onStart: () => {
                setSpeakingMessageId(botMessageId);
                setSpeakingProgress(0);
              },
              onProgress: (progress) => {
                setSpeakingProgress(progress);
              },
              onEnd: () => {
                setSpeakingMessageId(null);
                setSpeakingProgress(0);
              }
            });
          }, 150);
        }
        
      } catch (e) {
        console.error('Error sending message:', e);
        const errorMessage = 'Sorry, something went wrong. Please try again.';
        updateConversation(activeConversationId, convo => ({
          ...convo,
          messages: convo.messages.map(msg =>
            msg.id === botMessageId ? { ...msg, text: errorMessage, isError: true, isStreaming: false } : msg
          ),
        }));
      }
    }
  }, [activeConversationId, conversations, resetSearch, selectedVoiceURI, activePersona, updateConversation, showNotification, isTtsEnabled]);
  
  const handleNewChat = useCallback(() => {
    cancel();
    resetSearch();
    const newConversation = createNewConversation();
    setConversations(prev => [newConversation, ...prev]);
    setActiveConversationId(newConversation.id);
    setIsSidebarOpen(false);
  }, [resetSearch]);

  const handleSwitchChat = useCallback((id: string) => {
    cancel();
    resetSearch();
    setActiveConversationId(id);
    setIsSidebarOpen(false);
  }, [resetSearch]);

  const handleDeleteChat = useCallback((id: string) => {
    if (window.confirm('Are you sure you want to delete this chat?')) {
      cancel();
      setConversations(prev => {
        const remaining = prev.filter(c => c.id !== id);
        if (activeConversationId === id) {
          if (remaining.length > 0) {
            setActiveConversationId(remaining[0].id);
          } else {
             const newConversation = createNewConversation();
             setActiveConversationId(newConversation.id);
             return [newConversation];
          }
        }
        return remaining;
      });
    }
  }, [activeConversationId]);
  
  const handleRenameChat = useCallback((id: string, newTitle: string) => {
    updateConversation(id, convo => ({ ...convo, title: newTitle }));
  }, [updateConversation]);
  
  const handlePersonaChange = useCallback((personaId: string) => {
    if (!activeConversationId) return;
    cancel();
    updateConversation(activeConversationId, convo => ({
        ...convo,
        personaId,
        messages: [defaultInitialMessage],
        title: 'New Chat',
    }));
  }, [activeConversationId, updateConversation]);

  const handleResetChat = useCallback((skipConfirmation = false) => {
    if (!activeConversationId) return;
    if (skipConfirmation || window.confirm('Are you sure you want to clear this conversation? All messages will be deleted.')) {
      cancel();
      resetSearch();
      updateConversation(activeConversationId, convo => ({
        ...convo,
        messages: [defaultInitialMessage],
        title: 'New Chat',
      }));
    }
  }, [activeConversationId, resetSearch, updateConversation]);
  
  const handleToggleTts = useCallback(() => {
    setIsTtsEnabled(prev => {
        const newState = !prev;
        if (!newState) {
            cancel(); 
        }
        return newState;
    });
  }, []);

  const handleVoiceChange = useCallback((uri: string) => {
    saveSelectedVoiceURI(uri);
    setSelectedVoiceURI(uri);
  }, []);
  
  const handleStopSpeaking = useCallback(() => {
    cancel();
  }, []);

  const handleToggleSpeakMessage = useCallback((messageId: string, text: string) => {
    if (speakingMessageId === messageId) {
        handleStopSpeaking();
    } else {
        if (speakingMessageId) {
            cancel();
        }
        
        setTimeout(() => {
            speak(text, selectedVoiceURI, {
                onStart: () => {
                    setSpeakingMessageId(messageId);
                    setSpeakingProgress(0);
                },
                onProgress: (progress) => {
                    setSpeakingProgress(progress);
                },
                onEnd: () => {
                    setSpeakingMessageId(null);
                    setSpeakingProgress(0);
                }
            });
        }, 100);
    }
  }, [speakingMessageId, selectedVoiceURI, handleStopSpeaking]);

  const handleViewImage = (url: string) => setViewingImage(url);
  const handleCloseImage = () => setViewingImage(null);

  const handleRetryMessage = useCallback((failedBotMessageId: string) => {
      if (!activeConversationId) return;

      const conversation = conversations.find(c => c.id === activeConversationId);
      if (!conversation) return;

      const failedMessageIndex = conversation.messages.findIndex(m => m.id === failedBotMessageId);
      if (failedMessageIndex < 1) return;

      const userPromptMessage = conversation.messages[failedMessageIndex - 1];
      if (userPromptMessage.sender !== Sender.User) return;

      updateConversation(activeConversationId, convo => ({
          ...convo,
          messages: convo.messages.filter(m => m.id !== failedBotMessageId)
      }));
      
      setTimeout(() => {
          handleSendMessage(userPromptMessage.text || '', null, {
            isTranscript: userPromptMessage.isTranscript,
            audioData: userPromptMessage.audioData,
            voiceover: userPromptMessage.voiceover,
            music: userPromptMessage.music || '',
            _retriedImageData: userPromptMessage.imageData,
          });
      }, 50);

  }, [activeConversationId, conversations, handleSendMessage, updateConversation]);

  const handleReactToMessage = useCallback((messageId: string, emoji: string) => {
    if (!activeConversationId) return;
    updateConversation(activeConversationId, convo => ({
      ...convo,
      messages: convo.messages.map(msg => {
        if (msg.id === messageId) {
          const reactions = msg.reactions || [];
          const existingReactionIndex = reactions.indexOf(emoji);
          if (existingReactionIndex > -1) {
            return { ...msg, reactions: reactions.filter(r => r !== emoji) };
          } else {
            return { ...msg, reactions: [...reactions, emoji] };
          }
        }
        return msg;
      }),
    }));
  }, [activeConversationId, updateConversation]);

  const handleProfileUpdate = (newProfile: UserProfile) => {
    setUserProfile(newProfile);
    saveUserProfile(newProfile);
    setIsProfileSettingsOpen(false);
    showNotification("Profile updated successfully!");
  };

  return (
    <>
      <div className="flex h-screen bg-[rgb(var(--background))] text-[rgb(var(--foreground))] font-sans overflow-hidden">
        <Sidebar
          conversations={conversations}
          activeConversationId={activeConversationId}
          onNewChat={handleNewChat}
          onSwitchChat={handleSwitchChat}
          onDeleteChat={handleDeleteChat}
          onRenameChat={handleRenameChat}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          personas={personas}
          userProfile={userProfile}
          onOpenProfileSettings={() => setIsProfileSettingsOpen(true)}
        />
        <div className="flex flex-col flex-1 h-screen">
          <Header
            onToggleSidebar={() => setIsSidebarOpen(prev => !prev)}
            isSearchActive={isSearchActive}
            searchQuery={searchQuery}
            onToggleSearch={handleToggleSearch}
            onSearch={handleSearch}
            onResetChat={handleResetChat}
            personas={personas}
            activePersona={activePersona}
            onPersonaChange={handlePersonaChange}
            isTtsEnabled={isTtsEnabled}
            onToggleTts={handleToggleTts}
            availableVoices={availableVoices}
            selectedVoiceURI={selectedVoiceURI}
            onVoiceChange={handleVoiceChange}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            zoomLevel={zoomLevel}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
          />
          <MessageList 
            messages={activeConversation?.messages || []} 
            key={activeConversationId} 
            searchQuery={searchQuery}
            activePersona={activePersona}
            onSendMessage={handleSendMessage}
            onViewImage={handleViewImage}
            onRetryMessage={handleRetryMessage}
            onReactToMessage={handleReactToMessage}
            speakingMessageId={speakingMessageId}
            speakingProgress={speakingProgress}
            onToggleSpeakMessage={handleToggleSpeakMessage}
            isTtsEnabled={isTtsEnabled}
            userProfile={userProfile}
          />
          <MessageInput
            onSendMessage={handleSendMessage}
            isLoading={!!activeConversation?.messages.some(m => m.isStreaming)}
            onNotification={showNotification}
            persona={activePersona}
            lastBotMessageFailedId={lastBotMessageFailedId}
            onRetryMessage={handleRetryMessage}
            onNewChat={handleNewChat}
            onResetChat={handleResetChat}
            onPersonaChange={handlePersonaChange}
            personas={personas}
          />
        </div>
      </div>
      <Notification message={notification} onClose={() => setNotification(null)} />
      <ImageLightbox imageUrl={viewingImage} onClose={handleCloseImage} />
      <ProfileSettings
        isOpen={isProfileSettingsOpen}
        onClose={() => setIsProfileSettingsOpen(false)}
        currentUserProfile={userProfile}
        onSave={handleProfileUpdate}
      />
    </>
  );
};

export default App;