import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { GameState, RoomInfo } from '@ludo/shared';
import { soundManager } from '../audio/soundManager';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { useGameSession } from '../context/GameSessionContext';
import { getOnlinePlayerId, getSocket } from '../services/socketClient';
import { COLOR_THEMES } from '../utils/colors';

const MEDALS = ['🥇', '🥈', '🥉', '4'];

export function ResultsScreen() {
  const navigate = useNavigate();
  const { lastResult } = useGameSession();
  const [rematchStatus, setRematchStatus] = useState<{ votes: number; required: number } | null>(
    null,
  );
  const [votedRematch, setVotedRematch] = useState(false);

  useEffect(() => {
    if (lastResult) {
      soundManager.play('win');
    }
  }, [lastResult]);

  useEffect(() => {
    const roomCode = lastResult?.onlineRoomCode;
    if (!roomCode) return;

    const socket = getSocket();
    const onRematchUpdated = (payload: { votes: number; required: number }) => {
      setRematchStatus(payload);
    };
    const onGameStarted = (payload: {
      room: RoomInfo;
      gameState: GameState;
      turnDeadlineMs?: number | null;
    }) => {
      if (payload.room.code === roomCode) {
        navigate(`/online/${roomCode}`, { state: payload });
      }
    };

    socket.on('rematch:updated', onRematchUpdated);
    socket.on('game:started', onGameStarted);
    return () => {
      socket.off('rematch:updated', onRematchUpdated);
      socket.off('game:started', onGameStarted);
    };
  }, [lastResult?.onlineRoomCode, navigate]);

  if (!lastResult) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center p-6 space-y-4">
        <p className="text-[var(--mute)]">No completed match found.</p>
        <button
          type="button"
          onClick={() => navigate('/menu')}
          className="arena-btn-primary px-6 cursor-pointer"
        >
          Main menu
        </button>
      </main>
    );
  }

  const winnerColor = lastResult.rankings[0];
  const winner = lastResult.players.find((p) => p.color === winnerColor);
  const totalCaptures = Object.values(lastResult.capturesByColor).reduce((a, b) => a + b, 0);

  const handleRematch = () => {
    soundManager.play('uiClick');
    if (lastResult.onlineRoomCode) {
      setVotedRematch(true);
      getSocket().emit(
        'game:rematch',
        { code: lastResult.onlineRoomCode, playerId: getOnlinePlayerId() },
        (res) => {
          if (res.ok && !res.data.started) {
            setRematchStatus({ votes: res.data.votes, required: res.data.required });
          }
        },
      );
    } else {
      navigate('/play');
    }
  };

  return (
    <main className="min-h-screen max-w-[560px] mx-auto p-4 sm:p-6 flex flex-col justify-center relative">
      <ConfettiBurst />

      <div className="relative z-10 space-y-4">
        <div className="text-center space-y-1">
          <h1 className="text-4xl font-bold">
            {winner ? `${winner.name} wins!` : 'Match complete'}
          </h1>
          <p className="text-[var(--mute)]">
            Match lasted {lastResult.durationSeconds}s across {lastResult.totalTurns} turns with{' '}
            {totalCaptures} captures.
          </p>
        </div>

        <div className="space-y-2">
          {lastResult.rankings.map((color, idx) => {
            const player = lastResult.players.find((p) => p.color === color);
            const theme = COLOR_THEMES[color];
            const captures = lastResult.capturesByColor[color] ?? 0;
            return (
              <div
                key={color}
                className={`flex items-center gap-3 p-3 rounded-[14px] bg-[var(--card2)] border ${
                  idx === 0 ? 'border-[#ffc233]' : 'border-[var(--line)]'
                }`}
              >
                <b className="w-8 text-center text-xl">{MEDALS[idx] ?? idx + 1}</b>
                <span
                  style={{ backgroundColor: theme.hex }}
                  className="w-11 h-11 rounded-full grid place-items-center font-bold text-[#14183a] shrink-0"
                >
                  {theme.symbol}
                </span>
                <b className="grow truncate">{player?.name ?? theme.name}</b>
                <span className="text-sm text-[var(--mute)]">{captures} captures</span>
              </div>
            );
          })}
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            disabled={votedRematch}
            onClick={handleRematch}
            className="arena-btn-primary flex-1 disabled:opacity-60 cursor-pointer"
          >
            {rematchStatus
              ? `Rematch (${rematchStatus.votes}/${rematchStatus.required})`
              : votedRematch
                ? 'Voted...'
                : 'Play again'}
          </button>
          <button
            type="button"
            onClick={() => {
              soundManager.play('uiClick');
              navigate('/menu');
            }}
            className="arena-btn flex-1 cursor-pointer"
          >
            Main menu
          </button>
        </div>
      </div>
    </main>
  );
}
