import React, { useState } from 'react';

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel = 'Vibe & Fit Denim',
}: ResilientImageProps) {
  const [errored, setErrored] = useState(false);

  if (!src || errored) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F4F4F4] via-[#EAE8E4] to-[#D8C8B5]/40 text-[#171717] p-6 select-none ${className}`}
      >
        <svg
          viewBox="0 0 64 64"
          className="w-10 h-10 text-[#243B5A] mb-2 opacity-80"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M18 10h28l4 44H36l-4-24-4 24H14L18 10z" />
          <path d="M18 18h28" />
        </svg>
        <span className="text-xs font-medium tracking-wide text-[#171717]/70 text-center">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
}
