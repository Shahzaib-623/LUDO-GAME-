import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Shuffle, X } from 'lucide-react';
import type { MatchmakingMatchedPayload } from '@ludo/shared';
import { soundManager } from '../audio/soundManager';
import { useSettings } from '../context/SettingsContext';
import { getOnlinePlayerId, getSocket } from '../services/socketClient';

export function MatchmakingScreen() {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const playerId = getOnlinePlayerId();

  const [maxPlayers, setMaxPlayers] = useState<2 | 4>(2);
  const [searching, setSearching] = useState(false);
  const [position, setPosition] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const socket = getSocket();

    const onMatched = (payload: MatchmakingMatchedPayload) => {
      setSearching(false);
      soundManager.play('tokenLeave');
      navigate(`/online/${payload.room.code}`, {
        state: {
          room: payload.room,
          gameState: payload.gameState,
          turnDeadlineMs: payload.turnDeadlineMs ?? null,
        },
      });
    };

    socket.on('matchmaking:matched', onMatched);
    return () => {
      socket.off('matchmaking:matched', onMatched);
      socket.emit('matchmaking:leave', { playerId });
    };
  }, [navigate, playerId]);

  const startSearch = () => {
    soundManager.play('uiClick');
    setError(null);
    setSearching(true);

    getSocket().emit(
      'matchmaking:join',
      {
        playerId,
        playerName: settings.playerName || 'Player',
        playerAvatar: settings.playerAvatar,
        maxPlayers,
      },
      (res) => {
        if (!res.ok) {
          setSearching(false);
          setError(res.error);
          return;
        }
        if (res.data.queued) {
          setPosition(res.data.position);
        }
      },
    );
  };

  const cancelSearch = () => {
    soundManager.play('uiClick');
    getSocket().emit('matchmaking:leave', { playerId }, () => {
      setSearching(false);
      setPosition(null);
    });
  };

  return (
    <main className="min-h-screen max-w-[460px] mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <div>
        <h1 className="text-3xl font-bold">Quick match</h1>
        <p className="text-[var(--mute)]">Get matched with players online automatically.</p>
      </div>

      <div className="arena-card p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold mb-2">Match size</h2>
          <div className="grid grid-cols-2 gap-3">
            {([2, 4] as const).map((size) => (
              <button
                key={size}
                type="button"
                disabled={searching}
                aria-pressed={maxPlayers === size}
                onClick={() => setMaxPlayers(size)}
                className="arena-opt px-4 cursor-pointer disabled:opacity-50"
              >
                {size} players
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-[#ff4d6d]/15 border border-[#ff4d6d]/50 p-3 text-sm text-[#ff8fa3]">
            {error}
          </div>
        )}

        {searching ? (
          <div className="space-y-3 text-center pt-1">
            <div className="flex items-center justify-center gap-2 text-[#ffc233] font-semibold">
              <Loader2 className="w-5 h-5 animate-spin" />
              Searching for {maxPlayers}-player match...
              {position ? ` (#${position} in queue)` : ''}
            </div>
            <button
              type="button"
              onClick={cancelSearch}
              className="arena-btn w-full flex items-center justify-center gap-2 cursor-pointer"
            >
              <X className="w-4 h-4" /> Cancel search
            </button>
          </div>
        ) : (
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate('/menu')}
              className="arena-btn px-5 cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              onClick={startSearch}
              className="arena-btn-primary flex-1 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Shuffle className="w-5 h-5" /> Find match
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
