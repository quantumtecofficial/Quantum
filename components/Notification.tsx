import React from 'react';
import { CloseIcon } from './icons/CloseIcon';
import { InfoIcon } from './icons/InfoIcon';

interface NotificationProps {
  message: string | null;
  onClose: () => void;
}

export const Notification: React.FC<NotificationProps> = ({ message, onClose }) => {
  if (!message) {
    return null;
  }

  return (
    <div 
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md p-4 bg-yellow-100 border border-yellow-300 rounded-lg shadow-lg flex items-start gap-3 animate-slide-down-fade-in"
      role="alert"
    >
      <div className="flex-shrink-0 text-yellow-600 pt-0.5">
        <InfoIcon className="w-5 h-5" />
      </div>
      <div className="flex-grow text-sm text-yellow-800">
        <p className="font-bold text-yellow-900">Permission Required</p>
        <p>{message}</p>
      </div>
      <button 
        onClick={onClose} 
        className="p-1 rounded-full text-yellow-700 hover:bg-yellow-200 focus:outline-none focus:ring-2 focus:ring-yellow-500"
        aria-label="Close notification"
      >
        <CloseIcon className="w-5 h-5" />
      </button>
    </div>
  );
};
