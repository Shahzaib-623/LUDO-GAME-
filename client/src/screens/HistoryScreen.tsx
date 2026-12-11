import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import type { PlayerColor } from '@ludo/shared';
import { COLOR_THEMES } from '../utils/colors';

interface MatchHistoryItem {
  id: string;
  roomCode: string;
  mode: 'online' | 'ai' | 'local';
  players: Array<{
    playerId: string;
    name: string;
    color: string;
    rank: number;
    captures: number;
    isAI: boolean;
  }>;
  winnerName: string;
  winnerColor: string;
  totalTurns: number;
  durationSeconds: number;
  createdAt: string;
}

export function HistoryScreen() {
  const navigate = useNavigate();
  const [matches, setMatches] = useState<MatchHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/history')
      .then((res) => res.json() as Promise<{ matches?: MatchHistoryItem[] }>)
      .then((data) => setMatches(data.matches ?? []))
      .catch(() => setMatches([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen max-w-[560px] mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Game history</h1>
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="arena-btn px-5 cursor-pointer"
        >
          Back
        </button>
      </div>

      <div className="space-y-2.5 max-h-[72vh] overflow-y-auto">
        {loading ? (
          <div className="arena-card py-10 flex justify-center text-[var(--mute)]">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : matches.length === 0 ? (
          <div className="arena-card p-8 text-center text-[var(--mute)]">
            No completed matches recorded yet.
          </div>
        ) : (
          matches.map((m) => {
            const wTheme =
              COLOR_THEMES[(m.winnerColor as PlayerColor) ?? 'red'] ?? COLOR_THEMES.red;
            return (
              <div
                key={m.id}
                className="rounded-[14px] bg-[var(--card2)] border border-[var(--line)] p-3.5 space-y-2"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    style={{ backgroundColor: wTheme.hex }}
                    className="w-3 h-3 rounded-full shrink-0"
                  />
                  <b className="grow">
                    {m.mode === 'online'
                      ? 'Online'
                      : m.mode === 'ai'
                        ? 'Vs computer'
                        : 'Same device'}
                    , {m.players.length} players
                  </b>
                  <span className="text-xs text-[var(--mute)]">
                    {m.totalTurns} turns, {m.durationSeconds}s
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {m.players
                    .slice()
                    .sort((a, b) => a.rank - b.rank)
                    .map((p) => (
                      <span
                        key={`${m.id}-${p.color}`}
                        className="text-xs px-2.5 py-0.5 rounded-full bg-[#1b2250] border border-[var(--line)]"
                      >
                        #{p.rank} {p.name}
                      </span>
                    ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </main>
  );
}
