import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

interface LeaderboardEntry {
  id: string;
  username: string;
  avatar: string;
  isGuest: boolean;
  stats: {
    gamesPlayed: number;
    wins: number;
    losses: number;
    captures: number;
  };
}

export function LeaderboardScreen() {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/leaderboard')
      .then((res) => res.json() as Promise<{ leaderboard?: LeaderboardEntry[] }>)
      .then((data) => setEntries(data.leaderboard ?? []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen max-w-[560px] mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Leaderboard</h1>
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="arena-btn px-5 cursor-pointer"
        >
          Back
        </button>
      </div>

      <div className="space-y-2.5">
        {loading ? (
          <div className="arena-card py-10 flex justify-center text-[var(--mute)]">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : entries.length === 0 ? (
          <div className="arena-card p-8 text-center text-[var(--mute)]">
            No ranked players yet. Sign in and finish a match!
          </div>
        ) : (
          entries.map((entry, idx) => {
            const winRate =
              entry.stats.gamesPlayed > 0
                ? Math.round((entry.stats.wins / entry.stats.gamesPlayed) * 100)
                : 0;
            return (
              <div
                key={entry.id}
                className={`flex items-center gap-3 p-3 rounded-[14px] bg-[var(--card2)] border ${
                  idx === 0 ? 'border-[#ffc233]' : 'border-[var(--line)]'
                }`}
              >
                <b className="w-8 text-center text-xl">
                  {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                </b>
                <span className="w-11 h-11 rounded-full bg-[#252f66] grid place-items-center text-xl shrink-0">
                  {entry.avatar}
                </span>
                <div className="grow min-w-0">
                  <div className="font-bold truncate">{entry.username}</div>
                  <div className="text-xs text-[var(--mute)]">
                    {entry.stats.wins} wins, {winRate}% • {entry.stats.captures} captures
                  </div>
                </div>
                <span className="text-sm font-bold text-[#1fcf8f]">{entry.stats.wins}W</span>
              </div>
            );
          })
        )}
      </div>
    </main>
  );
}
