import React from 'react';

/**
 * A custom SVG icon for a productivity tip (a lightbulb).
 */
export const ProductivityTipIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 19a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-6zM12 15V9" />
    <path d="M12 9a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
  </svg>
);