import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Volume2, VolumeX } from 'lucide-react';
import {
  FINISH_PROGRESS,
  getAutoMove,
  getLegalMoves,
  getPathCoords,
  getTokenCoord,
  type GameState,
  type GridCoord,
  type MovedBroadcast,
  type PlayerColor,
  type RolledBroadcast,
  type RoomChatMessage,
  type RoomEmojiReaction,
  type RoomInfo,
} from '@ludo/shared';
import { soundManager } from '../audio/soundManager';
import { Dice3D } from '../components/Dice3D';
import { LudoBoard } from '../components/LudoBoard';
import { TimerRing } from '../components/TimerRing';
import { useGameSession } from '../context/GameSessionContext';
import { useSettings } from '../context/SettingsContext';
import { getOnlinePlayerId, getSocket } from '../services/socketClient';
import { COLOR_THEMES } from '../utils/colors';

const EMOJIS = ['😂', '👏', '😡', '👍'];
const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function OnlineGameScreen() {
  const { code = '' } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { setLastResult } = useGameSession();
  const { settings, updateSettings } = useSettings();
  const playerId = getOnlinePlayerId();

  const navState = location.state as {
    room?: RoomInfo;
    gameState?: GameState;
    turnDeadlineMs?: number | null;
  } | null;
  const [room, setRoom] = useState<RoomInfo | null>(navState?.room ?? null);
  const [gameState, setGameState] = useState<GameState | null>(navState?.gameState ?? null);
  const [turnDeadlineMs, setTurnDeadlineMs] = useState<number | null>(
    navState?.turnDeadlineMs ?? null,
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [rolling, setRolling] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [displayDice, setDisplayDice] = useState<number | null>(null);
  const [statusBanner, setStatusBanner] = useState('Online match synced');
  const [animatingToken, setAnimatingToken] = useState<{
    tokenId: string;
    coord: GridCoord;
  } | null>(null);
  const [captureFlashCoord, setCaptureFlashCoord] = useState<GridCoord | null>(null);
  const [chatMessages, setChatMessages] = useState<RoomChatMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [floatingEmoji, setFloatingEmoji] = useState<RoomEmojiReaction | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);

  const capturesRef = useRef<Record<PlayerColor, number>>({
    red: 0,
    green: 0,
    yellow: 0,
    blue: 0,
  });
  const startTimeRef = useRef<number>(Date.now());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const animateMoveBroadcast = useCallback(
    async (payload: MovedBroadcast) => {
      setIsAnimating(true);
      const tokenIdx = Number(payload.tokenId.split('-')[1] ?? 0);
      const path = getPathCoords(
        payload.moverColor,
        payload.fromProgress,
        payload.toProgress,
        tokenIdx,
      );

      if (payload.fromProgress < 0 && payload.toProgress === 0) {
        soundManager.play('tokenLeave');
      }

      for (const coord of path) {
        if (!mountedRef.current) return;
        setAnimatingToken({ tokenId: payload.tokenId, coord });
        if (payload.fromProgress >= 0) {
          soundManager.play('tokenStep');
        }
        await sleep(95);
      }

      if (!mountedRef.current) return;
      setAnimatingToken(null);

      if (payload.capturedTokenIds.length > 0) {
        capturesRef.current[payload.moverColor] =
          (capturesRef.current[payload.moverColor] ?? 0) + payload.capturedTokenIds.length;
        setCaptureFlashCoord(getTokenCoord(payload.moverColor, payload.toProgress, tokenIdx));
        soundManager.play('capture');
        window.setTimeout(() => {
          if (mountedRef.current) setCaptureFlashCoord(null);
        }, 480);
      } else if (payload.toProgress === FINISH_PROGRESS) {
        soundManager.play('finish');
      }

      setGameState(payload.state);
      setIsAnimating(false);

      if (payload.gameFinished) {
        setLastResult({
          rankings: payload.state.rankings,
          players: payload.state.players,
          totalTurns: payload.state.turnNumber,
          capturesByColor: { ...capturesRef.current },
          durationSeconds: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
          onlineRoomCode: payload.state.id,
        });
        navigate('/results');
        return;
      }

      const next = payload.state.players[payload.state.currentPlayerIndex];
      setStatusBanner(
        payload.extraTurn
          ? `${payload.moverColor.toUpperCase()} earned a bonus roll!`
          : `${next?.name ?? 'Next player'}'s turn`,
      );
    },
    [navigate, setLastResult],
  );

  useEffect(() => {
    const socket = getSocket();
    const normalized = code.trim().toUpperCase();

    if (!navState?.gameState && normalized) {
      socket.emit(
        'room:join',
        {
          code: normalized,
          playerId,
          playerName: settings.playerName || 'Player',
          playerAvatar: settings.playerAvatar,
        },
        (res) => {
          if (res.ok) {
            setRoom(res.data.room);
            if (res.data.gameState) {
              setGameState(res.data.gameState);
            }
          }
        },
      );
    }

    const onRoomUpdated = (updated: RoomInfo) => {
      if (updated.code === normalized) setRoom(updated);
    };

    const onRolled = async (payload: RolledBroadcast) => {
      if (payload.turnDeadlineMs !== undefined) setTurnDeadlineMs(payload.turnDeadlineMs);
      setRolling(true);
      soundManager.play('diceRoll');
      await sleep(350);
      if (!mountedRef.current) return;
      setRolling(false);
      setDisplayDice(payload.dice);
      setGameState(payload.state);
      if (payload.forfeitedOnThreeSixes) {
        setStatusBanner(`${payload.rollerColor.toUpperCase()} rolled three 6s — turn forfeited!`);
      } else if (payload.autoPassed) {
        setStatusBanner(`${payload.rollerColor.toUpperCase()} rolled ${payload.dice} — no moves.`);
      } else {
        setStatusBanner(`Rolled ${payload.dice}!`);
      }
    };

    const onMoved = (payload: MovedBroadcast) => {
      if (payload.turnDeadlineMs !== undefined) setTurnDeadlineMs(payload.turnDeadlineMs);
      void animateMoveBroadcast(payload);
    };

    const onChat = (msg: RoomChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-25), msg]);
    };

    const onEmoji = (reaction: RoomEmojiReaction) => {
      setFloatingEmoji(reaction);
      window.setTimeout(() => {
        if (mountedRef.current) setFloatingEmoji(null);
      }, 1800);
    };

    socket.on('room:updated', onRoomUpdated);
    socket.on('game:rolled', onRolled);
    socket.on('game:moved', onMoved);
    socket.on('room:chat', onChat);
    socket.on('room:emoji', onEmoji);

    return () => {
      socket.off('room:updated', onRoomUpdated);
      socket.off('game:rolled', onRolled);
      socket.off('game:moved', onMoved);
      socket.off('room:chat', onChat);
      socket.off('room:emoji', onEmoji);
    };
  }, [
    animateMoveBroadcast,
    code,
    navState?.gameState,
    playerId,
    settings.playerAvatar,
    settings.playerName,
  ]);

  useEffect(() => {
    if (!turnDeadlineMs) {
      setSecondsLeft(30);
      return;
    }
    const tick = () => {
      setSecondsLeft(Math.max(0, Math.ceil((turnDeadlineMs - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [turnDeadlineMs]);

  if (!gameState) {
    return (
      <main className="min-h-screen flex items-center justify-center text-[var(--mute)]">
        Connecting to room {code}...
      </main>
    );
  }

  const currentPlayer = gameState.players[gameState.currentPlayerIndex]!;
  const isMyTurn = currentPlayer.id === playerId;
  const pendingAutoMove =
    isMyTurn && gameState.turnPhase === 'awaiting_move' ? getAutoMove(gameState) : null;
  const canRoll = isMyTurn && gameState.turnPhase === 'awaiting_roll' && !rolling && !isAnimating;
  const canMove =
    isMyTurn &&
    gameState.turnPhase === 'awaiting_move' &&
    !rolling &&
    !isAnimating &&
    !pendingAutoMove;
  const legalMoves = canMove ? getLegalMoves(gameState) : [];
  const activeTheme = COLOR_THEMES[currentPlayer.color];

  const handleRoll = () => {
    if (!canRoll) return;
    getSocket().emit('game:roll', { code: gameState.id, playerId }, (res) => {
      if (!res.ok) setStatusBanner(res.error);
    });
  };

  const handleMove = (tokenId: string) => {
    if (!canMove) return;
    getSocket().emit('game:move', { code: gameState.id, playerId, tokenId }, (res) => {
      if (!res.ok) setStatusBanner(res.error);
    });
  };

  const sendEmoji = (emoji: string) => {
    getSocket().emit('room:emoji', { code: gameState.id, playerId, emoji });
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    getSocket().emit('room:chat', { code: gameState.id, playerId, text: chatText.trim() });
    setChatText('');
  };

  return (
    <main className="min-h-screen max-w-[1080px] mx-auto p-3 sm:p-5 flex flex-col justify-center space-y-3 relative">
      {floatingEmoji && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 arena-card px-4 py-2 rounded-full flex items-center gap-2 shadow-xl">
          <span className="text-2xl">{floatingEmoji.emoji}</span>
          <span className="font-bold text-[#ffc233]">{floatingEmoji.senderName}</span>
        </div>
      )}

      {/* Top Bar */}
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setConfirmExit(true)}
          className="arena-btn px-4 cursor-pointer"
        >
          Exit
        </button>

        <b className="grow text-sm sm:text-base truncate">Room {gameState.id}</b>

        <span className="hidden sm:inline text-sm text-[var(--mute)]">Turn timer</span>
        <TimerRing secondsLeft={secondsLeft} />

        <button
          type="button"
          onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
          aria-label="Toggle sound"
          className="arena-btn w-12 px-0 grid place-items-center cursor-pointer"
        >
          {settings.soundEnabled ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </button>
      </header>

      {/* Board + Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,600px)_1fr] gap-4 items-start">
        <LudoBoard
          state={gameState}
          legalMoves={legalMoves}
          animatingToken={animatingToken}
          captureFlashCoord={captureFlashCoord}
          interactive={canMove}
          onSelectToken={handleMove}
        />

        <aside className="grid gap-3">
          {/* Turn Card */}
          <div
            style={{ borderColor: activeTheme.hex }}
            className="arena-card p-4 border-[3px] flex items-center gap-4"
          >
            <div className="grow min-w-0">
              <div className="text-xs text-[var(--mute)]">
                {isMyTurn ? 'Your turn' : 'Opponent turn'}
              </div>
              <h2 style={{ color: activeTheme.hex }} className="text-2xl font-bold truncate">
                {currentPlayer.name} ({activeTheme.name})
              </h2>
              <p role="status" aria-live="polite" className="text-sm text-[var(--mute)]">
                {statusBanner}
              </p>
            </div>

            <Dice3D
              value={displayDice}
              rolling={rolling}
              canRoll={canRoll}
              activeColor={currentPlayer.color}
              onRoll={handleRoll}
            />
          </div>

          <button
            type="button"
            disabled={!canRoll}
            onClick={handleRoll}
            className="arena-btn-primary min-h-[54px] text-lg w-full disabled:opacity-45 cursor-pointer"
          >
            {canRoll
              ? 'Roll dice'
              : pendingAutoMove
                ? 'Auto-moving...'
                : canMove
                  ? 'Tap a glowing token'
                  : isMyTurn
                    ? 'Rolling...'
                    : `Waiting for ${currentPlayer.name}`}
          </button>

          {/* Players */}
          <div className="arena-card p-2.5 space-y-1">
            {gameState.players.map((p, idx) => {
              const t = COLOR_THEMES[p.color];
              const lobbyP = room?.players.find((lp) => lp.id === p.id);
              const connected = lobbyP?.connected ?? true;
              const isActive = idx === gameState.currentPlayerIndex;

              return (
                <div
                  key={p.id}
                  style={{ borderColor: isActive ? t.hex : 'transparent' }}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[14px] border-2 ${
                    isActive ? 'bg-white/10' : ''
                  }`}
                >
                  <span
                    style={{ backgroundColor: t.hex }}
                    className="w-3 h-3 rounded-full shrink-0"
                  />
                  <b className="truncate text-sm">
                    {p.name}
                    {p.id === playerId ? ' (You)' : ''}
                  </b>
                  {!connected && (
                    <span className="text-xs text-[#ffc233] flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#ffc233]" />
                      Reconnecting
                    </span>
                  )}
                  <div className="ml-auto flex gap-1.5 items-center">
                    {p.tokens.map((tk) => (
                      <span
                        key={tk.id}
                        style={{
                          borderColor: t.hex,
                          backgroundColor: tk.progress === FINISH_PROGRESS ? t.hex : 'transparent',
                        }}
                        className="w-3 h-3 rounded-full border-2"
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Chat & Reactions */}
          <div className="arena-card p-3 space-y-2">
            <div className="h-24 overflow-y-auto space-y-1 text-sm" aria-live="polite">
              {chatMessages.length === 0 ? (
                <p className="text-[var(--mute)]">Say hi or send a reaction.</p>
              ) : (
                chatMessages.map((m) => (
                  <div key={m.id}>
                    <span className="font-bold text-[#ffc233]">{m.senderName}: </span>
                    <span>{m.text}</span>
                  </div>
                ))
              )}
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              {EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => sendEmoji(em)}
                  aria-label={`React ${em}`}
                  className="arena-opt px-3 min-h-[42px] text-lg cursor-pointer"
                >
                  {em}
                </button>
              ))}
              <form onSubmit={sendChat} className="flex gap-2 flex-1 min-w-[160px]">
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Type a message"
                  aria-label="Chat message"
                  maxLength={200}
                  className="flex-1 min-h-[42px] rounded-[14px] bg-[var(--card2)] border-2 border-[var(--line)] px-3 text-sm"
                />
                <button type="submit" className="arena-btn px-4 min-h-[42px] cursor-pointer">
                  Send
                </button>
              </form>
            </div>
          </div>
        </aside>
      </div>

      {confirmExit && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="arena-card w-full max-w-[340px] p-5 space-y-4">
            <h3 className="text-xl font-bold">Leave this game?</h3>
            <p className="text-sm text-[var(--mute)]">
              You can rejoin with the same room code while the match is active.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="arena-btn flex-1 cursor-pointer"
              >
                Keep playing
              </button>
              <button
                type="button"
                onClick={() => {
                  getSocket().emit('room:leave', { code: gameState.id, playerId });
                  navigate('/menu');
                }}
                className="min-h-[48px] flex-1 rounded-[14px] bg-[#c92f52] text-white font-bold cursor-pointer"
              >
                Leave game
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
