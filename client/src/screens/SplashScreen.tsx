import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ENGINE_VERSION } from '@ludo/shared';
import { soundManager } from '../audio/soundManager';

const LETTERS = [
  { ch: 'L', color: '#ff4d6d', tilt: '-5deg' },
  { ch: 'U', color: '#1fcf8f', tilt: '5deg' },
  { ch: 'D', color: '#ffc233', tilt: '-5deg' },
  { ch: 'O', color: '#2fa8ff', tilt: '5deg' },
];

export function SplashScreen() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      navigate('/menu', { replace: true });
    }, 1700);
    return () => window.clearTimeout(timer);
  }, [navigate]);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="max-w-sm w-full space-y-6"
      >
        <div className="flex justify-center gap-2" aria-label="Ludo">
          {LETTERS.map((item) => (
            <span
              key={item.ch}
              style={{ backgroundColor: item.color, transform: `rotate(${item.tilt})` }}
              className="w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-[20px] grid place-items-center text-4xl font-bold text-[#14183a] shadow-[0_8px_0_rgba(0,0,0,0.3)]"
            >
              {item.ch}
            </span>
          ))}
        </div>

        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Ludo Arena</h1>
          <p className="text-sm text-[var(--mute)]">Roll, race, capture, win • v{ENGINE_VERSION}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundManager.play('uiClick');
            navigate('/menu');
          }}
          className="arena-btn-primary w-full px-6 cursor-pointer text-lg"
        >
          Tap to Start
        </button>
      </motion.div>
    </main>
  );
}
