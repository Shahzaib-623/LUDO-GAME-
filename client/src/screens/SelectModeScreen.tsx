import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PLAYER_COLORS,
  type AIDifficulty,
  type PlayerConfig,
  type RulesConfig,
} from '@ludo/shared';
import { soundManager } from '../audio/soundManager';
import { useGameSession, type LocalGameMode } from '../context/GameSessionContext';
import { useSettings } from '../context/SettingsContext';

export function SelectModeScreen() {
  const navigate = useNavigate();
  const { setup, setSetup } = useGameSession();
  const { settings } = useSettings();

  const [mode, setMode] = useState<LocalGameMode>(setup.mode);
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(setup.playerCount);
  const [difficulty, setDifficulty] = useState<AIDifficulty>(setup.aiDifficulty);
  const [rules, setRules] = useState<RulesConfig>(setup.rules);

  const handleContinue = () => {
    soundManager.play('uiClick');
    const colors =
      playerCount === 2
        ? ([PLAYER_COLORS[0], PLAYER_COLORS[2]] as const)
        : PLAYER_COLORS.slice(0, playerCount);

    const players: PlayerConfig[] = colors.map((color, idx) => {
      const isAI = mode === 'ai' && idx > 0;
      return {
        id: `p-${idx + 1}`,
        name:
          idx === 0
            ? settings.playerName || 'Player 1'
            : isAI
              ? `Bot ${color.charAt(0).toUpperCase() + color.slice(1)}`
              : `Player ${idx + 1}`,
        color,
        isAI,
        aiDifficulty: difficulty,
      };
    });

    setSetup({ mode, playerCount, aiDifficulty: difficulty, players, rules });
    navigate('/players');
  };

  return (
    <main className="min-h-screen max-w-[920px] mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <div>
        <h1 className="text-3xl font-bold">Set up your game</h1>
        <p className="text-[var(--mute)]">
          Choose how you want to play. You can change the rules before starting.
        </p>
      </div>

      {/* Mode Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          aria-pressed={mode === 'ai'}
          onClick={() => setMode('ai')}
          className="arena-opt p-4 text-left h-auto cursor-pointer"
        >
          <b className="block text-lg">Vs computer</b>
          <span className="text-sm text-[var(--mute)]">Practise alone against 1 to 3 bots</span>
        </button>

        <button
          type="button"
          aria-pressed={mode === 'local'}
          onClick={() => setMode('local')}
          className="arena-opt p-4 text-left h-auto cursor-pointer"
        >
          <b className="block text-lg">Same device</b>
          <span className="text-sm text-[var(--mute)]">Pass the phone between 2 to 4 players</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="arena-card p-5 space-y-4">
          <div>
            <h2 className="text-lg font-bold mb-2">How many players?</h2>
            <div className="flex flex-wrap gap-2">
              {([2, 3, 4] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={playerCount === count}
                  onClick={() => setPlayerCount(count)}
                  className="arena-opt px-4 cursor-pointer"
                >
                  {count} players
                </button>
              ))}
            </div>
          </div>

          {mode === 'ai' && (
            <div>
              <h2 className="text-lg font-bold mb-2">Computer level</h2>
              <div className="flex flex-wrap gap-2">
                {(['easy', 'medium', 'hard'] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={difficulty === level}
                    onClick={() => setDifficulty(level)}
                    className="arena-opt px-4 capitalize cursor-pointer"
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="arena-card p-5 space-y-3">
          <h2 className="text-lg font-bold">Rules</h2>
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'extraTurnOnSix' as const, label: 'Extra turn on 6' },
              { key: 'extraTurnOnCapture' as const, label: 'Extra turn on capture' },
              { key: 'forfeitOnThreeSixes' as const, label: 'Three 6s lose the turn' },
              { key: 'autoMoveSingle' as const, label: 'Auto-move when only one choice' },
              { key: 'extraTurnOnFinish' as const, label: 'Extra turn on finish' },
              { key: 'allowBlocks' as const, label: 'Allow stacked blocks' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={rules[item.key]}
                onClick={() => setRules((r) => ({ ...r, [item.key]: !r[item.key] }))}
                className="arena-opt px-4 text-sm cursor-pointer"
              >
                {rules[item.key] ? '✓ ' : ''}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="arena-btn px-6 cursor-pointer"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleContinue}
          className="arena-btn-primary px-8 cursor-pointer"
        >
          Configure players
        </button>
      </div>
    </main>
  );
}
