import { useMemo } from 'react';
import { motion } from 'framer-motion';

interface ConfettiPiece {
  id: number;
  left: number;
  delay: number;
  duration: number;
  color: string;
  rotate: number;
}

const CONFETTI_COLORS = ['#ff4d6d', '#1fcf8f', '#ffc233', '#2fa8ff', '#8a63ff'];

export function ConfettiBurst() {
  const pieces = useMemo<ConfettiPiece[]>(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        id: i,
        left: ((i * 23) % 100) + (i % 3) * 0.5,
        delay: (i % 7) * 0.14,
        duration: 2.2 + (i % 5) * 0.35,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? '#ffc233',
        rotate: (i * 47) % 360,
      })),
    [],
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-40 motion-reduce:hidden"
    >
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ y: '-8vh', x: `${p.left}vw`, rotate: p.rotate, opacity: 1 }}
          animate={{ y: '108vh', rotate: p.rotate + 540, opacity: [1, 1, 0] }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            ease: 'linear',
          }}
          style={{ backgroundColor: p.color }}
          className="absolute w-2.5 h-3.5 rounded-[2px]"
        />
      ))}
    </div>
  );
}
