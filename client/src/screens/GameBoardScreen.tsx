import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { FINISH_PROGRESS } from '@ludo/shared';
import { Dice3D } from '../components/Dice3D';
import { LudoBoard } from '../components/LudoBoard';
import { useAuth } from '../context/AuthContext';
import { useGameSession } from '../context/GameSessionContext';
import { useSettings } from '../context/SettingsContext';
import { useLocalLudoGame } from '../hooks/useLocalLudoGame';
import { COLOR_THEMES } from '../utils/colors';

export function GameBoardScreen() {
  const navigate = useNavigate();
  const { setup, setLastResult } = useGameSession();
  const { user } = useAuth();
  const { settings, updateSettings } = useSettings();
  const [confirmExit, setConfirmExit] = useState(false);

  const {
    gameState,
    currentPlayer,
    legalMoves,
    rolling,
    isAnimating,
    displayDice,
    statusBanner,
    animatingToken,
    captureFlashCoord,
    handleRoll,
    handleMove,
    restartMatch,
  } = useLocalLudoGame(setup, (summary) => {
    const winnerColor = summary.rankings[0] ?? 'red';
    const winner = summary.players.find((p) => p.color === winnerColor);
    void fetch('/api/matches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: setup.mode === 'ai' ? 'VS-AI' : 'LOCAL',
        mode: setup.mode,
        players: summary.players.map((p, idx) => ({
          playerId: idx === 0 && user ? user.id : p.id,
          name: p.name,
          color: p.color,
          rank: p.finishedRank ?? summary.players.length,
          captures: summary.capturesByColor[p.color] ?? 0,
          isAI: p.isAI,
        })),
        winnerName: winner?.name ?? winnerColor,
        winnerColor,
        totalTurns: summary.totalTurns,
        durationSeconds: summary.durationSeconds,
      }),
    }).catch(() => undefined);

    setLastResult(summary);
    navigate('/results');
  });

  const canHumanRoll =
    gameState.status === 'playing' &&
    gameState.turnPhase === 'awaiting_roll' &&
    !currentPlayer.isAI &&
    !rolling &&
    !isAnimating;

  const canHumanMove =
    gameState.status === 'playing' &&
    gameState.turnPhase === 'awaiting_move' &&
    !currentPlayer.isAI &&
    !rolling &&
    !isAnimating;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmExit) {
        if (e.key === 'Escape') setConfirmExit(false);
        return;
      }
      if ((e.key === 'r' || e.key === 'R' || e.key === ' ') && canHumanRoll) {
        e.preventDefault();
        void handleRoll();
      } else if (['1', '2', '3', '4'].includes(e.key) && canHumanMove) {
        const idx = Number(e.key) - 1;
        const targetId = `${currentPlayer.color}-${idx}`;
        if (legalMoves.some((m) => m.tokenId === targetId)) {
          e.preventDefault();
          void handleMove(targetId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canHumanMove,
    canHumanRoll,
    confirmExit,
    currentPlayer.color,
    handleMove,
    handleRoll,
    legalMoves,
  ]);

  const activeTheme = COLOR_THEMES[currentPlayer.color];

  return (
    <main className="min-h-screen max-w-[1080px] mx-auto p-3 sm:p-5 flex flex-col justify-center space-y-3">
      {/* Top Bar */}
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setConfirmExit(true)}
          className="arena-btn px-4 cursor-pointer"
        >
          Exit
        </button>

        <b className="grow text-sm sm:text-base truncate">
          {setup.mode === 'ai' ? 'Vs Computer' : 'Same Device'} • Turn #{gameState.turnNumber}
        </b>

        <button
          type="button"
          onClick={restartMatch}
          aria-label="Restart match"
          className="arena-btn w-12 px-0 grid place-items-center cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
          aria-label={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
          className="arena-btn w-12 px-0 grid place-items-center cursor-pointer"
        >
          {settings.soundEnabled ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </button>
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,600px)_1fr] gap-4 items-start">
        <LudoBoard
          state={gameState}
          legalMoves={legalMoves}
          animatingToken={animatingToken}
          captureFlashCoord={captureFlashCoord}
          interactive={canHumanMove}
          onSelectToken={(id) => void handleMove(id)}
        />

        <aside className="grid gap-3">
          {/* Turn Card */}
          <div
            style={{ borderColor: activeTheme.hex }}
            className="arena-card p-4 border-[3px] flex items-center gap-4"
          >
            <div className="grow min-w-0">
              <div className="text-xs text-[var(--mute)]">
                {currentPlayer.isAI ? 'AI turn' : 'Current turn'}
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
              canRoll={canHumanRoll}
              activeColor={currentPlayer.color}
              onRoll={() => void handleRoll()}
            />
          </div>

          <button
            type="button"
            disabled={!canHumanRoll}
            onClick={() => void handleRoll()}
            className="arena-btn-primary min-h-[56px] text-lg w-full disabled:opacity-45 cursor-pointer"
          >
            {currentPlayer.isAI
              ? 'AI rolling...'
              : canHumanRoll
                ? 'Roll dice (R)'
                : canHumanMove
                  ? 'Tap a glowing token'
                  : 'Moving...'}
          </button>

          {/* Player Roster with Pips */}
          <div className="arena-card p-2.5 space-y-1">
            {gameState.players.map((p, idx) => {
              const t = COLOR_THEMES[p.color];
              const isActive = idx === gameState.currentPlayerIndex;
              const finishedCount = p.tokens.filter((tk) => tk.progress === FINISH_PROGRESS).length;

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
                  <b className="truncate text-sm">{p.name}</b>
                  {p.isAI && <Bot className="w-3.5 h-3.5 text-[var(--mute)] shrink-0" />}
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
                    {p.finishedRank && (
                      <span className="text-xs font-bold text-[#ffc233] ml-1">
                        #{p.finishedRank}
                      </span>
                    )}
                    {!p.finishedRank && (
                      <span className="sr-only">{finishedCount} of 4 finished</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Exit Confirmation Modal */}
      {confirmExit && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Leave match confirmation"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="arena-card w-full max-w-[340px] p-5 space-y-4">
            <h3 className="text-xl font-bold">Leave this game?</h3>
            <p className="text-sm text-[var(--mute)]">Current match progress will be lost.</p>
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
                onClick={() => navigate('/menu')}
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
