import React from 'react';

/**
 * A custom SVG icon for the Quantum ai bot avatar, depicting a friendly robot.
 */
export const AiPersonIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {/* Head */}
    <rect x="4" y="4" width="16" height="16" rx="2" />
    {/* Eyes */}
    <circle cx="9" cy="10" r="1" />
    <circle cx="15" cy="10" r="1" />
    {/* Mouth */}
    <path d="M9 15h6" />
    {/* Antenna */}
    <line x1="12" y1="4" x2="12" y2="2" />
    <line x1="10" y1="2" x2="14" y2="2" />
  </svg>
);
