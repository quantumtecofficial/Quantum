import React, { useState, useEffect } from 'react';
import type { UserProfile } from '../types';
import { defaultAvatars } from '../services/profileService';
import { CloseIcon } from './icons/CloseIcon';

interface ProfileSettingsProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserProfile: UserProfile;
  onSave: (newProfile: UserProfile) => void;
}

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({ isOpen, onClose, currentUserProfile, onSave }) => {
  const [name, setName] = useState(currentUserProfile.name);
  const [selectedAvatar, setSelectedAvatar] = useState(currentUserProfile.avatarUrl);

  useEffect(() => {
    if (isOpen) {
      setName(currentUserProfile.name);
      setSelectedAvatar(currentUserProfile.avatarUrl);
    }
  }, [isOpen, currentUserProfile]);

  if (!isOpen) {
    return null;
  }

  const handleSave = () => {
    onSave({ name: name.trim() || 'You', avatarUrl: selectedAvatar });
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center animate-fade-in p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-settings-title"
    >
      <div
        className="bg-[rgb(var(--popover))] w-full max-w-md rounded-2xl shadow-xl p-6 animate-fade-in-slide-up"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-6">
          <h2 id="profile-settings-title" className="text-xl font-bold text-[rgb(var(--popover-foreground))]">
            Profile Settings
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-[rgb(var(--muted-foreground))] hover:bg-[rgb(var(--accent))]"
            aria-label="Close settings"
          >
            <CloseIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="space-y-6">
          <div>
            <label htmlFor="profile-name" className="block text-sm font-medium text-[rgb(var(--muted-foreground))] mb-2">
              Your Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full bg-[rgb(var(--secondary))] text-[rgb(var(--foreground))] rounded-lg py-2.5 px-4 focus:outline-none transition duration-200 focus:ring-2 focus:ring-[rgb(var(--ring))]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[rgb(var(--muted-foreground))] mb-2">
              Choose Avatar
            </label>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
              {defaultAvatars.map((avatarUrl, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedAvatar(avatarUrl)}
                  className={`relative aspect-square rounded-full transition-all duration-200 focus:outline-none ${
                    selectedAvatar === avatarUrl ? 'ring-2 ring-offset-2 ring-[rgb(var(--ring))] ring-offset-[rgb(var(--popover))]' : 'hover:scale-105'
                  }`}
                  aria-label={`Select avatar ${index + 1}`}
                >
                  <img src={avatarUrl} alt={`Avatar option ${index + 1}`} className="w-full h-full rounded-full" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-8">
          <button
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold text-[rgb(var(--muted-foreground))] bg-[rgb(var(--secondary))] rounded-lg hover:bg-[rgb(var(--accent))] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-5 py-2.5 text-sm font-semibold bg-[rgb(var(--primary))] text-[rgb(var(--primary-foreground))] rounded-lg hover:bg-sky-600 dark:hover:bg-sky-500 transition-colors"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};