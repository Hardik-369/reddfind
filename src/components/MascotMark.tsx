import { Bot } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

export type MascotPose = 'idle' | 'happy' | 'wave' | 'magic' | 'starry' | 'strong' | 'alert';

export const MASCOT_LOGO_SRC = '/assets/mascot/idle.png';

const POSE_SRC: Record<MascotPose, string> = {
  idle: '/assets/mascot/idle.png',
  happy: '/assets/mascot/happy.png',
  wave: '/assets/mascot/wave.png',
  magic: '/assets/mascot/magic.png',
  starry: '/assets/mascot/starry.png',
  strong: '/assets/mascot/strong.png',
  alert: '/assets/mascot/alert.png',
};

const AUTO_SEQUENCE: MascotPose[] = ['idle', 'wave', 'idle', 'happy', 'magic', 'starry', 'idle', 'strong'];
const CLICK_SEQUENCE: MascotPose[] = ['happy', 'magic', 'strong', 'starry', 'wave', 'alert'];

const POSE_LABELS: Record<MascotPose, string> = {
  idle: 'ReddFind mascot',
  happy: 'ReddFind mascot cheering',
  wave: 'ReddFind mascot waving hello',
  magic: 'ReddFind mascot finding hidden leads',
  starry: 'ReddFind mascot amazed',
  strong: 'ReddFind mascot powering up',
  alert: 'ReddFind mascot spotted an alert',
};

interface MascotMarkProps {
  sizeClassName?: string;
  alt?: string;
  mood?: MascotPose;
}

export function MascotMark({
  sizeClassName = 'w-10 h-10',
  alt,
  mood,
}: MascotMarkProps) {
  const prefersReducedMotion = useReducedMotion();
  const [autoIndex, setAutoIndex] = useState(0);
  const [clickPose, setClickPose] = useState<MascotPose | null>(null);
  const [clickSeqIndex, setClickSeqIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [hopCount, setHopCount] = useState(0);
  const [failed, setFailed] = useState(false);
  const clickTimeoutRef = useRef<number | null>(null);

  // Preload every pose frame once so autonomous transitions never flicker
  useEffect(() => {
    const preloaded: HTMLImageElement[] = [];
    for (const src of Object.values(POSE_SRC)) {
      const img = new window.Image();
      img.src = src;
      preloaded.push(img);
    }
    return () => {
      preloaded.length = 0;
    };
  }, []);

  // Autonomous pose cycling without user intervention
  useEffect(() => {
    if (prefersReducedMotion || mood || hovered || clickPose) {
      return;
    }
    const timer = window.setInterval(() => {
      setAutoIndex((prev) => (prev + 1) % AUTO_SEQUENCE.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, mood, hovered, clickPose]);

  useEffect(() => {
    return () => {
      if (clickTimeoutRef.current !== null) {
        window.clearTimeout(clickTimeoutRef.current);
      }
    };
  }, []);

  const activePose: MascotPose =
    mood ?? clickPose ?? (hovered ? 'wave' : AUTO_SEQUENCE[autoIndex]);

  const handleInteract = () => {
    const nextPose = CLICK_SEQUENCE[clickSeqIndex % CLICK_SEQUENCE.length];
    setClickSeqIndex((prev) => prev + 1);
    setClickPose(nextPose);
    setHopCount((prev) => prev + 1);

    if (clickTimeoutRef.current !== null) {
      window.clearTimeout(clickTimeoutRef.current);
    }
    clickTimeoutRef.current = window.setTimeout(() => {
      setClickPose(null);
      clickTimeoutRef.current = null;
    }, 2200);
  };

  return (
    <motion.button
      type="button"
      onClick={handleInteract}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      aria-label={alt || POSE_LABELS[activePose]}
      title="Click mascot to react"
      whileHover={prefersReducedMotion ? undefined : { scale: 1.12, rotate: -5 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.88, y: 2 }}
      transition={{ type: 'spring', stiffness: 420, damping: 20 }}
      className={`relative inline-flex items-center justify-center p-0 m-0 bg-transparent border-0 shadow-none appearance-none select-none shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rf-accent)] ${sizeClassName}`}
    >
      <motion.span
        className="w-full h-full inline-flex items-center justify-center pointer-events-none"
        animate={
          prefersReducedMotion
            ? undefined
            : {
                y: [0, -3, 0],
                rotate: [-2.5, 2.5, -2.5],
                scale: [1, 1.03, 1],
              }
        }
        transition={
          prefersReducedMotion
            ? undefined
            : {
                duration: 2.6,
                repeat: Infinity,
                ease: 'easeInOut',
              }
        }
      >
        {failed ? (
          <Bot className="w-4/5 h-4/5 text-[var(--rf-accent)]" aria-hidden="true" />
        ) : (
          <motion.img
            key={`${activePose}-${hopCount}`}
            src={POSE_SRC[activePose]}
            alt={alt || POSE_LABELS[activePose]}
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            initial={
              prefersReducedMotion
                ? undefined
                : { scale: 0.9, y: 3, opacity: 0.88 }
            }
            animate={
              prefersReducedMotion
                ? undefined
                : { scale: 1, y: 0, opacity: 1 }
            }
            transition={{ type: 'spring', stiffness: 440, damping: 22 }}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
        )}
      </motion.span>
    </motion.button>
  );
}
