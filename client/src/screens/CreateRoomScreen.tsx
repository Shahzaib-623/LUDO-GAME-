import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, Loader2 } from 'lucide-react';
import type { RulesConfig } from '@ludo/shared';
import { soundManager } from '../audio/soundManager';
import { useSettings } from '../context/SettingsContext';
import { getOnlinePlayerId, getSocket } from '../services/socketClient';

export function CreateRoomScreen() {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [maxPlayers, setMaxPlayers] = useState<2 | 3 | 4>(4);
  const [rules, setRules] = useState<RulesConfig>(settings.defaultRules);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = () => {
    if (creating) return;
    soundManager.play('uiClick');
    setCreating(true);
    setError(null);

    getSocket().emit(
      'room:create',
      {
        playerId: getOnlinePlayerId(),
        playerName: settings.playerName || 'Host',
        playerAvatar: settings.playerAvatar,
        maxPlayers,
        rules,
      },
      (res) => {
        setCreating(false);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        navigate(`/lobby/${res.data.room.code}`, { state: { room: res.data.room } });
      },
    );
  };

  return (
    <main className="min-h-screen max-w-[540px] mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <div>
        <h1 className="text-3xl font-bold">Create private room</h1>
        <p className="text-[var(--mute)]">Share a code or invite link with friends.</p>
      </div>

      <div className="arena-card p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold mb-2">Room size</h2>
          <div className="flex flex-wrap gap-2">
            {([2, 3, 4] as const).map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={maxPlayers === count}
                onClick={() => setMaxPlayers(count)}
                className="arena-opt px-4 cursor-pointer"
              >
                {count} players
              </button>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-lg font-bold mb-2">Rules</h2>
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'forfeitOnThreeSixes' as const, label: 'Three 6s lose turn' },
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

      {error && (
        <div className="rounded-xl bg-[#ff4d6d]/15 border border-[#ff4d6d]/50 p-3 text-sm text-[#ff8fa3]">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="arena-btn px-6 cursor-pointer"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleCreate}
          disabled={creating}
          className="arena-btn-primary px-6 flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {creating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Globe className="w-5 h-5" />}
          {creating ? 'Creating...' : 'Create room'}
        </button>
      </div>
    </main>
  );
}
