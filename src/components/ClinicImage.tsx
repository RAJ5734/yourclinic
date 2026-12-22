import { useState } from 'react';

interface ClinicImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackIcon: string;
  fallbackLabel?: string;
}

export function ClinicImage({
  src,
  alt,
  className = '',
  fallbackIcon,
  fallbackLabel,
}: ClinicImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-surface-container text-primary select-none ${className}`}
      >
        <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
          {fallbackIcon}
        </span>
        {fallbackLabel ? (
          <span className="font-label text-label-sm mt-1 px-2 text-center truncate max-w-full">
            {fallbackLabel}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        console.warn(`ClinicImage failed to load src: ${src}`);
        setFailed(true);
      }}
      className={className}
    />
  );
}
