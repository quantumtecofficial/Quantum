import React from 'react';

/**
 * A custom SVG icon for the Quantum AI bot avatar.
 * It features a stylized 'Q' that evokes an atomic or orbital feel.
 */
export const QuantumAiIcon: React.FC<{ className?: string }> = ({ className }) => (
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
    <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />
    <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
    <path d="M14.12 14.12 18.5 18.5" />
  </svg>
);