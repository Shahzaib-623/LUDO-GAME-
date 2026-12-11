import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';

export function ProfileScreen() {
  const navigate = useNavigate();
  const { user, logout, refreshProfile } = useAuth();
  const { settings } = useSettings();

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const stats = user?.stats ?? { gamesPlayed: 0, wins: 0, losses: 0, captures: 0 };
  const winRate = stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;

  return (
    <main className="min-h-screen max-w-[540px] mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Profile</h1>
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="arena-btn px-5 cursor-pointer"
        >
          Back
        </button>
      </div>

      <div className="arena-card p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-[#ffc233] text-[#14183a] grid place-items-center text-3xl font-bold">
            {user?.avatar ?? settings.playerAvatar}
          </div>
          <div>
            <h2 className="text-2xl font-bold">{user?.username ?? settings.playerName}</h2>
            <div className="flex items-center gap-1.5 text-sm text-[var(--mute)]">
              <ShieldCheck className="w-4 h-4 text-[#1fcf8f]" />
              {user ? (user.isGuest ? 'Guest session' : 'Registered account') : 'Not signed in'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Games played', value: stats.gamesPlayed },
            { label: 'Wins', value: stats.wins },
            { label: 'Losses', value: stats.losses },
            { label: 'Win rate', value: `${winRate}%` },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-[14px] bg-[var(--card2)] border border-[var(--line)] p-3.5"
            >
              <div className="text-xs text-[var(--mute)]">{item.label}</div>
              <div className="text-2xl font-bold text-[#ffc233] mt-0.5">{item.value}</div>
            </div>
          ))}
        </div>

        <div className="rounded-[14px] bg-[var(--card2)] border border-[var(--line)] p-3.5 flex items-center justify-between">
          <span className="text-sm text-[var(--mute)]">Total captures</span>
          <span className="text-xl font-bold">{stats.captures}</span>
        </div>

        {user ? (
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="arena-btn flex-1 cursor-pointer"
            >
              Switch account
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/menu');
              }}
              className="min-h-[48px] flex-1 rounded-[14px] bg-[#c92f52] text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/auth')}
            className="arena-btn-primary w-full flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" /> Sign in / register
          </button>
        )}
      </div>
    </main>
  );
}
