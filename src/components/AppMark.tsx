import React, { useId } from 'react';
import { PulseStatusDot, type PulseStatusTone } from './StatusPrimitives';

interface AppMarkProps {
  size?: number;
  glow?: boolean;
  pulseActive?: boolean;
  pulseTone?: PulseStatusTone;
  className?: string;
}

export const AppMark: React.FC<AppMarkProps> = ({
  size = 32,
  glow = false,
  pulseActive = false,
  pulseTone = 'warning',
  className = '',
}) => {
  const gradId = useId();

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-[var(--md-outline)] bg-[var(--md-surface-dim)] ${
        glow
          ? 'shadow-[0_0_24px_var(--md-ambient-a),inset_0_1px_0_rgba(255,255,255,0.14)]'
          : 'shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
      } ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 40 40"
        width={Math.round(size * 0.78)}
        height={Math.round(size * 0.78)}
        fill="none"
      >
        <defs>
          <linearGradient id={gradId} x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" style={{ stopColor: 'var(--md-primary)' }} />
            <stop offset="55%" style={{ stopColor: 'var(--md-tertiary)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--md-primary-container)' }} />
          </linearGradient>
        </defs>
        {/* Segmented story ring */}
        <circle
          cx="20"
          cy="20"
          r="12"
          stroke={`url(#${gradId})`}
          strokeWidth="3.2"
          strokeDasharray="16 6"
          strokeLinecap="round"
        />
        {/* Eye / Read Story iris */}
        <path
          d="M11.5 20C13.8 15.8 16.7 14 20 14C23.3 14 26.2 15.8 28.5 20C26.2 24.2 23.3 26 20 26C16.7 26 13.8 24.2 11.5 20Z"
          style={{ stroke: 'var(--md-on-surface)' }}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <circle
          cx="20"
          cy="20"
          r="2.7"
          style={{ fill: pulseActive ? 'var(--md-primary)' : 'var(--md-tertiary)' }}
          className={pulseActive ? 'cuyara-mark-pulse' : undefined}
        />
      </svg>

      {pulseActive && (
        <PulseStatusDot
          active
          tone={pulseTone}
          size="sm"
          className="absolute right-0.5 top-0.5 ring-2 ring-[var(--md-surface-dim)] rounded-full"
        />
      )}
    </span>
  );
};
