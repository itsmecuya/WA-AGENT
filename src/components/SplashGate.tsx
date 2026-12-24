import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { AppMark } from './AppMark';

interface SplashGateProps {
  ready: boolean;
  onComplete: () => void;
}

export const SplashGate: React.FC<SplashGateProps> = ({ ready, onComplete }) => {
  const prefersReducedMotion = useReducedMotion();
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (prefersReducedMotion) {
      const quickTimer = window.setTimeout(() => setExiting(true), 120);
      return () => window.clearTimeout(quickTimer);
    }

    const minDisplayTimer = window.setTimeout(() => {
      setExiting(true);
    }, 1450);
    return () => window.clearTimeout(minDisplayTimer);
  }, [ready, prefersReducedMotion]);

  useEffect(() => {
    if (!exiting) return;
    const finishTimer = window.setTimeout(
      () => onComplete(),
      prefersReducedMotion ? 60 : 360
    );
    return () => window.clearTimeout(finishTimer);
  }, [exiting, onComplete, prefersReducedMotion]);

  return (
    <AnimatePresence>
      {!exiting && (
        <motion.div
          key="autoreadstory-splash"
          initial={{ opacity: 1 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, scale: 1.03 }
          }
          transition={{ duration: prefersReducedMotion ? 0.06 : 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[var(--md-surface-dim)] px-6"
          role="status"
          aria-label="Initializing WA AGENT bridge"
        >
          {!prefersReducedMotion && (
            <>
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0.55, scale: 0.5 }}
                animate={{ opacity: 0, scale: 2.3 }}
                transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1], repeat: Infinity, repeatDelay: 0.25 }}
                className="pointer-events-none absolute h-44 w-44 rounded-full border border-[var(--md-primary)]/45"
              />
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0.4, scale: 0.5 }}
                animate={{ opacity: 0, scale: 1.85 }}
                transition={{
                  duration: 1.5,
                  delay: 0.35,
                  ease: [0.16, 1, 0.3, 1],
                  repeat: Infinity,
                  repeatDelay: 0.25,
                }}
                className="pointer-events-none absolute h-44 w-44 rounded-full border border-[var(--md-primary)]/40"
              />
            </>
          )}

          <motion.div
            aria-hidden="true"
            initial={prefersReducedMotion ? { opacity: 0.2 } : { opacity: 0.08, scale: 0.7 }}
            animate={
              prefersReducedMotion
                ? { opacity: 0.2 }
                : { opacity: [0.14, 0.28, 0.18], scale: [0.85, 1.15, 1.05] }
            }
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute h-96 w-96 rounded-full bg-[var(--md-primary-container)]/20 blur-3xl"
          />

          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.78, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.05 : 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex flex-col items-center text-center"
          >
            <motion.div
              initial={prefersReducedMotion ? undefined : { rotate: -8 }}
              animate={prefersReducedMotion ? undefined : { rotate: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="relative rounded-2xl p-1"
            >
              <AppMark size={96} glow className="rounded-2xl" />
            </motion.div>

            <motion.h1
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: prefersReducedMotion ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 font-display text-3xl font-extrabold tracking-tight text-[var(--md-on-surface)] sm:text-4xl"
            >
              WA <span className="text-[var(--md-primary)]">AGENT</span>
            </motion.h1>

            <motion.p
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: prefersReducedMotion ? 0 : 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="mt-1.5 text-xs font-medium tracking-wide text-[var(--md-on-surface-variant)]"
            >
              wa.agent.cuya · @ITSME.CUYA
            </motion.p>

            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: prefersReducedMotion ? 0 : 0.4 }}
              className="mt-7 flex flex-col items-center gap-2.5"
            >
              <div className="h-1.5 w-48 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.1]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--md-primary)] to-[var(--md-tertiary)]"
                  initial={{ width: prefersReducedMotion ? '100%' : '0%' }}
                  animate={{ width: '100%' }}
                  transition={{
                    duration: prefersReducedMotion ? 0.05 : 1.1,
                    delay: prefersReducedMotion ? 0 : 0.25,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                />
              </div>
              <span className="text-xs text-[var(--md-on-surface-variant)]">
                Memuat antarmuka WA AGENT…
              </span>
            </motion.div>
          </motion.div>

          <button
            type="button"
            onClick={() => setExiting(true)}
            className="absolute bottom-6 right-6 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]/95 px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60 hover:text-[var(--md-on-surface)]"
          >
            Lewati Intro
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
