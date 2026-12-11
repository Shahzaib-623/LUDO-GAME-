import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, LogIn, UserPlus, Users } from 'lucide-react';
import { soundManager } from '../audio/soundManager';
import { useAuth } from '../context/AuthContext';

const AVATARS = ['👑', '🦁', '🦊', '🐼', '🚀', '🎲'];

export function AuthScreen() {
  const navigate = useNavigate();
  const { login, register, loginAsGuest } = useAuth();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState('👑');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    soundManager.play('uiClick');
    setBusy(true);
    setError(null);
    try {
      if (tab === 'login') {
        await login(username, password);
      } else {
        await register(username, password, avatar);
      }
      navigate('/menu');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async () => {
    soundManager.play('uiClick');
    setBusy(true);
    setError(null);
    try {
      await loginAsGuest(username.trim() || undefined, avatar);
      navigate('/menu');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Guest login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen max-w-[460px] mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <div>
        <h1 className="text-3xl font-bold">Account &amp; sign in</h1>
        <p className="text-[var(--mute)]">Save your wins, leaderboard rank, and match history.</p>
      </div>

      <div className="arena-card p-5 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={tab === 'login'}
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className="arena-opt cursor-pointer"
          >
            Sign in
          </button>
          <button
            type="button"
            aria-pressed={tab === 'register'}
            onClick={() => {
              setTab('register');
              setError(null);
            }}
            className="arena-opt cursor-pointer"
          >
            Sign up
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div>
            <label htmlFor="auth-user" className="text-xs text-[var(--mute)]">
              Username
            </label>
            <input
              id="auth-user"
              type="text"
              required
              minLength={3}
              maxLength={20}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. LudoMaster"
              className="mt-1 w-full min-h-[46px] rounded-[14px] bg-[var(--card2)] border-2 border-[var(--line)] px-3 text-sm focus:border-[var(--yellow)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-pass" className="text-xs text-[var(--mute)]">
              Password
            </label>
            <input
              id="auth-pass"
              type="password"
              required
              minLength={6}
              maxLength={64}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="mt-1 w-full min-h-[46px] rounded-[14px] bg-[var(--card2)] border-2 border-[var(--line)] px-3 text-sm focus:border-[var(--yellow)] focus:outline-none"
            />
          </div>

          {tab === 'register' && (
            <div className="space-y-1.5">
              <span className="text-xs text-[var(--mute)]">Avatar</span>
              <div className="flex gap-2">
                {AVATARS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    aria-pressed={avatar === av}
                    onClick={() => setAvatar(av)}
                    className="arena-opt w-11 min-h-[44px] text-xl grid place-items-center cursor-pointer"
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-[#ff4d6d]/15 border border-[#ff4d6d]/50 p-3 text-sm text-[#ff8fa3]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="arena-btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : tab === 'login' ? (
              <LogIn className="w-4 h-4" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            {tab === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[var(--line)]" />
          <span className="px-3 text-xs uppercase text-[var(--mute)]">or</span>
          <div className="flex-grow border-t border-[var(--line)]" />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGuest()}
          className="arena-btn w-full flex items-center justify-center gap-2 cursor-pointer"
        >
          <Users className="w-4 h-4 text-[#1fcf8f]" />
          Continue as guest
        </button>
      </div>

      <button
        type="button"
        onClick={() => navigate('/menu')}
        className="arena-btn px-6 self-start cursor-pointer"
      >
        Back
      </button>
    </main>
  );
}
