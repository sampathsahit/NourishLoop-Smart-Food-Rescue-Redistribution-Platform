import React from 'react';

interface NourishLogoProps {
  compact?: boolean;
  className?: string;
}

export const NourishLogo: React.FC<NourishLogoProps> = ({ compact = false, className = '' }) => {
  return (
    <span className={`inline-flex items-center gap-3 select-none ${className}`}>
      <span className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E5C66A]/45 bg-[#02422A]/80 shadow-[0_0_24px_rgba(229,198,106,0.16)]">
        <svg viewBox="0 0 40 40" className="h-6 w-6" aria-hidden="true">
          <defs>
            <linearGradient id="nlLeafGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF1C7" />
              <stop offset="55%" stopColor="#E5C66A" />
              <stop offset="100%" stopColor="#47884C" />
            </linearGradient>
          </defs>
          <path
            d="M20 33C11 27 7 20 8 11c5 1 9 3.5 12 8 3-4.5 7-7 12-8 1 9-3 16-12 22Z"
            fill="none"
            stroke="url(#nlLeafGold)"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M20 32V16"
            stroke="#F5D98C"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="20" cy="11.5" r="2" fill="#E5C66A" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-lg font-semibold tracking-[0.06em] text-[#FFF1C7]">
            Nourish<span className="text-[#E5C66A]">Loop</span>
          </span>
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.24em] text-[#E5C66A]/75">
            Rescue Food · Restore Hope
          </span>
        </span>
      )}
    </span>
  );
};
