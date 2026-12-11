import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Play, User } from 'lucide-react';
import type { AIDifficulty, PlayerConfig } from '@ludo/shared';
import { soundManager } from '../audio/soundManager';
import { useGameSession } from '../context/GameSessionContext';
import { COLOR_THEMES } from '../utils/colors';

export function SelectPlayersScreen() {
  const navigate = useNavigate();
  const { setup, setSetup } = useGameSession();
  const [players, setPlayers] = useState<PlayerConfig[]>(setup.players);

  const updatePlayer = (idx: number, patch: Partial<PlayerConfig>) => {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const handleStart = () => {
    soundManager.play('uiClick');
    const cleaned = players.map((p, idx) => ({
      ...p,
      name: p.name.trim() || `Player ${idx + 1}`,
    }));
    setSetup({ ...setup, players: cleaned });
    navigate('/play');
  };

  return (
    <main className="min-h-screen max-w-[600px] mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <div>
        <h1 className="text-3xl font-bold">Select players</h1>
        <p className="text-[var(--mute)]">Customize names, seats, and AI difficulty.</p>
      </div>

      <div className="space-y-3">
        {players.map((player, idx) => {
          const theme = COLOR_THEMES[player.color];
          return (
            <div key={player.id} className="arena-card p-4 space-y-3">
              <div className="flex items-center gap-3">
                <span
                  style={{ backgroundColor: theme.hex }}
                  className="w-9 h-9 rounded-full grid place-items-center text-[#14183a] font-bold"
                >
                  {theme.symbol}
                </span>
                <span className="font-bold">{theme.name}</span>

                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={player.isAI}
                    onClick={() => updatePlayer(idx, { isAI: !player.isAI })}
                    className="arena-opt px-3 min-h-[38px] text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    {player.isAI ? (
                      <Bot className="w-3.5 h-3.5" />
                    ) : (
                      <User className="w-3.5 h-3.5" />
                    )}
                    {player.isAI ? 'AI' : 'Human'}
                  </button>

                  {player.isAI && (
                    <select
                      aria-label={`${theme.name} AI difficulty`}
                      value={player.aiDifficulty ?? setup.aiDifficulty}
                      onChange={(e) =>
                        updatePlayer(idx, { aiDifficulty: e.target.value as AIDifficulty })
                      }
                      className="rounded-xl bg-[var(--card2)] border border-[var(--line)] text-xs px-2.5 py-2"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  )}
                </div>
              </div>

              <input
                type="text"
                maxLength={20}
                value={player.name}
                onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                placeholder={`Player ${idx + 1} name`}
                aria-label={`${theme.name} player name`}
                className="w-full min-h-[44px] rounded-[14px] bg-[var(--card2)] border-2 border-[var(--line)] px-3 text-sm focus:border-[var(--yellow)] focus:outline-none"
              />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/mode')}
          className="arena-btn px-6 cursor-pointer"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleStart}
          className="arena-btn-primary px-8 flex items-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" /> Start game
        </button>
      </div>
    </main>
  );
}
