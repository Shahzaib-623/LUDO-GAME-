import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, LogIn } from 'lucide-react';
import { soundManager } from '../audio/soundManager';
import { useSettings } from '../context/SettingsContext';
import { getOnlinePlayerId, getSocket } from '../services/socketClient';

export function JoinRoomScreen() {
  const navigate = useNavigate();
  const { code: routeCode } = useParams<{ code?: string }>();
  const { settings } = useSettings();

  const [code, setCode] = useState((routeCode ?? '').toUpperCase());
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitJoin = useCallback(
    (targetCode: string) => {
      const normalized = targetCode.trim().toUpperCase();
      if (normalized.length < 4) {
        setError('Enter a valid 6-character room code');
        return;
      }

      soundManager.play('uiClick');
      setJoining(true);
      setError(null);

      getSocket().emit(
        'room:join',
        {
          code: normalized,
          playerId: getOnlinePlayerId(),
          playerName: settings.playerName || 'Player',
          playerAvatar: settings.playerAvatar,
        },
        (res) => {
          setJoining(false);
          if (!res.ok) {
            setError(res.error);
            return;
          }
          if (res.data.gameState && res.data.room.status === 'playing') {
            navigate(`/online/${res.data.room.code}`, {
              state: { room: res.data.room, gameState: res.data.gameState },
            });
          } else {
            navigate(`/lobby/${res.data.room.code}`, { state: { room: res.data.room } });
          }
        },
      );
    },
    [navigate, settings.playerAvatar, settings.playerName],
  );

  useEffect(() => {
    if (routeCode && routeCode.trim().length >= 4) {
      submitJoin(routeCode);
    }
  }, [routeCode, submitJoin]);

  return (
    <main className="min-h-screen max-w-[460px] mx-auto p-4 sm:p-6 flex flex-col justify-center space-y-5">
      <div>
        <h1 className="text-3xl font-bold">Join online room</h1>
        <p className="text-[var(--mute)]">Enter a 6-character code shared by the host.</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitJoin(code);
        }}
        className="arena-card p-5 space-y-4"
      >
        <div className="space-y-1.5">
          <label htmlFor="room-code" className="text-xs font-semibold uppercase text-[var(--mute)]">
            Room code
          </label>
          <input
            id="room-code"
            type="text"
            maxLength={8}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="K7M2QP"
            className="w-full min-h-[56px] rounded-[14px] bg-[var(--card2)] border-2 border-[var(--line)] px-4 text-center text-3xl font-bold tracking-[0.25em] uppercase text-[#ffc233] focus:border-[var(--yellow)] focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl bg-[#ff4d6d]/15 border border-[#ff4d6d]/50 p-3 text-sm text-[#ff8fa3]">
            {error}
          </div>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => navigate('/menu')}
            className="arena-btn px-5 cursor-pointer"
          >
            Back
          </button>
          <button
            type="submit"
            disabled={joining}
            className="arena-btn-primary flex-1 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {joining ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
            {joining ? 'Joining...' : 'Join room'}
          </button>
        </div>
      </form>
    </main>
  );
}
