import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  animate,
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';

export const EASE_PRO = [0.22, 1, 0.36, 1] as const;

export const SPRING_TAB = {
  type: 'spring',
  stiffness: 480,
  damping: 32,
  mass: 0.8,
} as const;

export const SPRING_CARD = {
  type: 'spring',
  stiffness: 340,
  damping: 22,
} as const;

export const SPRING_SNAPPY = {
  type: 'spring',
  stiffness: 520,
  damping: 28,
} as const;

/**
 * Ambient living aurora backdrop behind the entire app canvas.
 * Purely GPU-composited slow orbital drift; respects reduced motion.
 */
export function MotionAmbientBackdrop() {
  const prefersReduced = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Subtle architectural dot matrix fading radially */}
      <div className="ambient-grid absolute inset-0 opacity-45" />

      {/* Warm saffron-orange floating aura */}
      <motion.div
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, 56, -24, 0],
                y: [0, 32, -18, 0],
                scale: [1, 1.09, 0.96, 1],
              }
        }
        transition={{
          duration: 22,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -top-36 -right-24 h-[440px] w-[440px] rounded-full bg-radial from-orange-400/14 via-amber-300/6 to-transparent blur-3xl will-change-transform"
      />

      {/* Deep royal-blue floating aura */}
      <motion.div
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, -48, 30, 0],
                y: [0, -34, 24, 0],
                scale: [1, 1.07, 0.95, 1],
              }
        }
        transition={{
          duration: 26,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -bottom-44 -left-28 h-[500px] w-[500px] rounded-full bg-radial from-blue-800/12 via-sky-500/6 to-transparent blur-3xl will-change-transform"
      />

      {/* Soft center-horizon warm luminescence */}
      <motion.div
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, 28, -28, 0],
                y: [0, -22, 16, 0],
              }
        }
        transition={{
          duration: 30,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-1/3 left-1/2 -translate-x-1/2 h-[340px] w-[540px] rounded-full bg-radial from-indigo-400/7 via-orange-200/5 to-transparent blur-3xl will-change-transform"
      />
    </div>
  );
}

/**
 * Top hairline scroll progress ribbon reacting with spring inertia.
 */
export function MotionScrollRibbon() {
  const rawProgress = useMotionValue(0);
  const scaleX = useSpring(rawProgress, {
    stiffness: 260,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const mainEl = document.getElementById('app-main-scroll');
    const updateProgress = () => {
      if (mainEl && mainEl.scrollHeight > mainEl.clientHeight + 2) {
        const max = mainEl.scrollHeight - mainEl.clientHeight;
        rawProgress.set(max > 0 ? Math.min(1, Math.max(0, mainEl.scrollTop / max)) : 0);
        return;
      }
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      rawProgress.set(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    mainEl?.addEventListener('scroll', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
      mainEl?.removeEventListener('scroll', updateProgress);
    };
  }, [rawProgress]);

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-[calc(3.25rem+env(safe-area-inset-top,0px))] sm:top-[calc(3.5rem+env(safe-area-inset-top,0px))] left-0 right-0 h-[2.5px] z-40 origin-left bg-gradient-to-r from-[#1E3A8A] via-[#F97316] to-amber-400 pointer-events-none"
    />
  );
}

/**
 * Smooth unclip reveal for display headings.
 */
export function MotionSplitHeading({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="overflow-hidden">
      <motion.div
        initial={{ opacity: 0, y: '45%' }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.48, ease: EASE_PRO }}
        className={className}
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Page layout container. Route-level enter/exit transitions are orchestrated in App.tsx.
 */
export function MotionPage({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

/**
 * Orchestrated staggered entrance for grids and lists.
 */
export function MotionStaggerList({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.06,
            delayChildren: 0.04,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Interactive 3D perspective tilt card with dynamic cursor spotlight & illuminated rim.
 * Runs exclusively via GPU motion values (zero React re-renders on mousemove).
 */
export function MotionCardItem({
  children,
  className = '',
  hoverLift = true,
  tilt = true,
}: {
  children: ReactNode;
  className?: string;
  hoverLift?: boolean;
  tilt?: boolean;
}) {
  const cardRef = useRef<HTMLElement | null>(null);
  const mouseX = useMotionValue(50);
  const mouseY = useMotionValue(50);
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, { stiffness: 280, damping: 24 });
  const rotateY = useSpring(rawRotateY, { stiffness: 280, damping: 24 });

  const spotlightBg = useMotionTemplate`radial-gradient(300px circle at ${mouseX}% ${mouseY}%, rgba(249, 115, 22, 0.13), rgba(30, 58, 138, 0.06) 45%, transparent 75%)`;
  const rimGlowBg = useMotionTemplate`radial-gradient(220px circle at ${mouseX}% ${mouseY}%, rgba(249, 115, 22, 0.36), rgba(30, 58, 138, 0.22) 55%, transparent 80%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!tilt || e.pointerType !== 'mouse' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    mouseX.set(px);
    mouseY.set(py);
    rawRotateY.set(((px - 50) / 50) * 5);
    rawRotateX.set(((50 - py) / 50) * 5);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    mouseX.set(50);
    mouseY.set(50);
  };

  return (
    <motion.article
      ref={cardRef}
      layout
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        tilt
          ? {
              transformPerspective: 950,
              rotateX,
              rotateY,
            }
          : undefined
      }
      variants={{
        hidden: { opacity: 0, y: 24, scale: 0.955, filter: 'blur(4px)' },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          transition: { duration: 0.45, ease: EASE_PRO },
        },
      }}
      whileHover={hoverLift ? { y: -7, transition: SPRING_CARD } : undefined}
      whileTap={hoverLift ? { scale: 0.985 } : undefined}
      className={`relative ${className}`}
    >
      {tilt && (
        <>
          <motion.div
            aria-hidden="true"
            style={{ background: spotlightBg }}
            className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          />
          <motion.div
            aria-hidden="true"
            style={{
              background: rimGlowBg,
              WebkitMask:
                'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
              padding: '1.5px',
            }}
            className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          />
        </>
      )}
      {children}
    </motion.article>
  );
}

/**
 * Animated numeric counter for metrics, prices, and counts.
 */
export function MotionCounter({
  value,
  formatter,
  className = '',
}: {
  value: number;
  formatter?: (val: number) => string;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(0);

  useEffect(() => {
    const startVal = prevRef.current;
    prevRef.current = value;
    const controls = animate(startVal, value, {
      duration: 0.68,
      ease: EASE_PRO,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value]);

  return (
    <span className={`tabular-nums ${className}`}>
      {formatter ? formatter(display) : display}
    </span>
  );
}

export function MotionModal({
  open,
  onClose,
  labelledBy,
  maxWidthClass = 'max-w-lg',
  compact = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  maxWidthClass?: string;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[3px] ${
            compact ? 'p-0 sm:p-3' : 'p-0 sm:p-4'
          }`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 40, filter: 'blur(4px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.96, y: 28, filter: 'blur(2px)' }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className={`w-full ${maxWidthClass} bg-white shadow-2xl overflow-y-auto ${
              compact
                ? 'rounded-t-3xl sm:rounded-2xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:p-4 max-h-[90vh] sm:max-h-[94vh]'
                : 'rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:p-6 max-h-[88vh] sm:max-h-[90vh]'
            }`}
          >
            <div
              aria-hidden="true"
              className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3"
            />
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Celebratory success badge with expanding double shockwave ring.
 */
export function MotionSuccessBadge({ children }: { children: ReactNode }) {
  return (
    <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
      <motion.span
        aria-hidden="true"
        initial={{ scale: 0.6, opacity: 0.7 }}
        animate={{ scale: 1.9, opacity: 0 }}
        transition={{ duration: 0.9, ease: EASE_PRO, delay: 0.1 }}
        className="absolute inset-0 rounded-2xl border-2 border-emerald-400"
      />
      <motion.span
        aria-hidden="true"
        initial={{ scale: 0.7, opacity: 0.5 }}
        animate={{ scale: 1.5, opacity: 0 }}
        transition={{ duration: 0.7, ease: EASE_PRO, delay: 0.22 }}
        className="absolute inset-0 rounded-2xl bg-emerald-200/50"
      />
      <motion.div
        initial={{ scale: 0.35, rotate: -14, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.05 }}
        className="relative w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center ring-8 ring-emerald-50/70"
      >
        {children}
      </motion.div>
    </div>
  );
}
