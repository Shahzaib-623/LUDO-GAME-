import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BookOpen, History, Settings, Trophy, User, Volume2, VolumeX, X } from 'lucide-react';
import { soundManager } from '../audio/soundManager';
import { useAuth } from '../context/AuthContext';
import { useGameSession } from '../context/GameSessionContext';
import { useSettings } from '../context/SettingsContext';

const HERO_TILES = [
  { ch: 'L', color: '#ff4d6d', tilt: '-5deg' },
  { ch: 'U', color: '#1fcf8f', tilt: '5deg' },
  { ch: 'D', color: '#ffc233', tilt: '-5deg' },
  { ch: 'O', color: '#2fa8ff', tilt: '5deg' },
];

export function MainMenuScreen() {
  const navigate = useNavigate();
  const { setup, setSetup } = useGameSession();
  const { settings, updateSettings } = useSettings();
  const { user } = useAuth();
  const [showRules, setShowRules] = useState(false);

  const goToMode = (mode: 'ai' | 'local') => {
    soundManager.play('uiClick');
    setSetup({
      ...setup,
      mode,
      rules: { ...settings.defaultRules },
    });
    navigate('/mode');
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-full max-w-[440px] space-y-6 text-center"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              soundManager.play('uiClick');
              navigate(user ? '/profile' : '/auth');
            }}
            className="inline-flex items-center gap-2.5 pr-4 pl-1.5 py-1.5 rounded-full bg-[var(--card2)] border border-[var(--line)] hover:brightness-110 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-full bg-[#ffc233] text-[#14183a] font-bold grid place-items-center text-lg">
              {user?.avatar ?? settings.playerAvatar}
            </span>
            <span className="text-sm font-semibold">{user?.username ?? settings.playerName}</span>
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
            aria-label={settings.soundEnabled ? 'Mute audio' : 'Unmute audio'}
            className="arena-btn w-12 px-0 grid place-items-center cursor-pointer"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* Hero Logo */}
        <div className="pt-2 space-y-2">
          <div className="flex justify-center gap-2" aria-label="Ludo">
            {HERO_TILES.map((t) => (
              <span
                key={t.ch}
                style={{ backgroundColor: t.color, transform: `rotate(${t.tilt})` }}
                className="w-[64px] h-[64px] sm:w-[74px] sm:h-[74px] rounded-[20px] grid place-items-center text-[38px] sm:text-[44px] font-bold text-[#14183a] shadow-[0_8px_0_rgba(0,0,0,0.3)]"
              >
                {t.ch}
              </span>
            ))}
          </div>
          <p className="text-[var(--mute)] text-base">Roll, race, capture, win.</p>
        </div>

        {/* Primary Play Stack */}
        <div className="grid gap-3">
          <button
            type="button"
            onClick={() => goToMode('ai')}
            className="arena-btn-primary min-h-[58px] text-[19px] w-full cursor-pointer"
          >
            Play vs computer
          </button>

          <button
            type="button"
            onClick={() => goToMode('local')}
            className="arena-btn min-h-[56px] text-[18px] w-full cursor-pointer"
          >
            Play on this device
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                soundManager.play('uiClick');
                navigate('/create-room');
              }}
              className="arena-btn px-4 cursor-pointer"
            >
              Create room
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.play('uiClick');
                navigate('/join-room');
              }}
              className="arena-btn px-4 cursor-pointer"
            >
              Join room
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              soundManager.play('uiClick');
              navigate('/matchmaking');
            }}
            className="arena-opt w-full font-semibold cursor-pointer"
          >
            Quick match online
          </button>
        </div>

        {/* Bottom Utility Row */}
        <div className="grid grid-cols-4 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              soundManager.play('uiClick');
              navigate('/profile');
            }}
            className="arena-btn px-2 text-xs flex flex-col items-center justify-center gap-1 py-2 cursor-pointer"
          >
            <User className="w-4 h-4 text-[#1fcf8f]" />
            Profile
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.play('uiClick');
              navigate('/leaderboard');
            }}
            className="arena-btn px-2 text-xs flex flex-col items-center justify-center gap-1 py-2 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-[#ffc233]" />
            Ranks
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.play('uiClick');
              navigate('/history');
            }}
            className="arena-btn px-2 text-xs flex flex-col items-center justify-center gap-1 py-2 cursor-pointer"
          >
            <History className="w-4 h-4 text-[#2fa8ff]" />
            History
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.play('uiClick');
              navigate('/settings');
            }}
            className="arena-btn px-2 text-xs flex flex-col items-center justify-center gap-1 py-2 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#8a63ff]" />
            Settings
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            soundManager.play('uiClick');
            setShowRules(true);
          }}
          className="inline-flex items-center gap-1.5 text-sm text-[var(--mute)] hover:text-white cursor-pointer"
        >
          <BookOpen className="w-4 h-4" /> How to play
        </button>
      </motion.div>

      {/* How to Play Modal */}
      {showRules && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="How to Play Ludo"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="arena-card w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">How to play</h2>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Close rules"
                className="arena-btn w-10 min-h-[40px] grid place-items-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2 text-sm text-[var(--mute)] list-disc pl-5">
              <li>
                Roll a <strong className="text-white">6</strong> to move a token out of its yard.
              </li>
              <li>
                Rolling a <strong className="text-white">6</strong> or{' '}
                <strong className="text-white">capturing</strong> an opponent gives an extra turn.
              </li>
              <li>Three consecutive 6s forfeit your turn (configurable).</li>
              <li>
                Start cells and Star (★) cells are <strong className="text-white">safe</strong>.
              </li>
              <li>Reach the center finish with an exact roll. First to finish all 4 wins!</li>
              <li>Shortcuts: press R to roll, 1–4 to move tokens.</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="arena-btn-primary w-full cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
