import React from 'react';

/**
 * A custom SVG icon for the 'Creative Muse' persona (a paintbrush).
 */
export const CreativeMuseIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <path d="M14 2a2 2 0 0 1 2 2v2h-2V4h-2v2h-2V4h-2v2H8V4a2 2 0 0 1 2-2h4z" />
    <path d="M16 6h-8v6c0 2.21 1.79 4 4 4s4-1.79 4-4V6z" />
    <path d="M12 16v6" />
    <path d="M10 22h4" />
  </svg>
);
