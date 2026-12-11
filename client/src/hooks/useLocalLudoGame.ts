import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyMove,
  chooseAIMove,
  createGame,
  getAutoMove,
  getLegalMoves,
  getPathCoords,
  getTokenCoord,
  rollDice,
  type GameState,
  type GridCoord,
  type LegalMove,
  type PlayerColor,
} from '@ludo/shared';
import { soundManager } from '../audio/soundManager';
import type { MatchResultSummary, MatchSetup } from '../context/GameSessionContext';

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function useLocalLudoGame(
  setup: MatchSetup,
  onGameOver: (summary: MatchResultSummary) => void,
) {
  const [gameState, setGameState] = useState<GameState>(() =>
    createGame({
      id: `local-${Date.now()}`,
      players: setup.players,
      rules: setup.rules,
    }),
  );
  const [rolling, setRolling] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [displayDice, setDisplayDice] = useState<number | null>(null);
  const [statusBanner, setStatusBanner] = useState<string>('Roll the dice to begin!');
  const [animatingToken, setAnimatingToken] = useState<{
    tokenId: string;
    coord: GridCoord;
  } | null>(null);
  const [captureFlashCoord, setCaptureFlashCoord] = useState<GridCoord | null>(null);

  const capturesRef = useRef<Record<PlayerColor, number>>({
    red: 0,
    green: 0,
    yellow: 0,
    blue: 0,
  });
  const startTimeRef = useRef<number>(Date.now());
  const mountedRef = useRef(true);
  const stateRef = useRef(gameState);
  stateRef.current = gameState;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const currentPlayer = gameState.players[gameState.currentPlayerIndex]!;
  const legalMoves: LegalMove[] =
    !rolling && !isAnimating && gameState.turnPhase === 'awaiting_move'
      ? getLegalMoves(gameState)
      : [];

  const handleMove = useCallback(
    async (tokenId: string) => {
      if (!mountedRef.current || isAnimating || rolling) return;
      const state = stateRef.current;
      if (state.turnPhase !== 'awaiting_move') return;

      const legal = getLegalMoves(state).find((m) => m.tokenId === tokenId);
      if (!legal) return;

      setIsAnimating(true);

      const player = state.players[state.currentPlayerIndex]!;
      const tokenIdx = player.tokens.findIndex((t) => t.id === tokenId);
      const path = getPathCoords(legal.color, legal.fromProgress, legal.toProgress, tokenIdx);

      if (legal.willLeaveBase) {
        soundManager.play('tokenLeave');
      }

      for (const coord of path) {
        if (!mountedRef.current) return;
        setAnimatingToken({ tokenId, coord });
        if (!legal.willLeaveBase) {
          soundManager.play('tokenStep');
        }
        await sleep(110);
      }

      if (!mountedRef.current) return;
      setAnimatingToken(null);

      const result = applyMove(state, tokenId);

      if (result.capturedTokens.length > 0) {
        capturesRef.current[legal.color] =
          (capturesRef.current[legal.color] ?? 0) + result.capturedTokens.length;
        const capCoord = getTokenCoord(legal.color, legal.toProgress, tokenIdx);
        setCaptureFlashCoord(capCoord);
        soundManager.play('capture');
        window.setTimeout(() => {
          if (mountedRef.current) setCaptureFlashCoord(null);
        }, 480);
      } else if (legal.willFinish) {
        soundManager.play('finish');
      }

      setGameState(result.state);
      setIsAnimating(false);

      if (result.gameFinished) {
        setStatusBanner('Match Complete!');
        onGameOver({
          rankings: result.state.rankings,
          players: result.state.players,
          totalTurns: result.state.turnNumber,
          capturesByColor: { ...capturesRef.current },
          durationSeconds: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
        });
        return;
      }

      const nextPlayer = result.state.players[result.state.currentPlayerIndex]!;
      if (result.extraTurn) {
        setStatusBanner(
          result.capturedTokens.length > 0
            ? `${player.name} captured! Bonus roll!`
            : `${player.name} rolled a 6! Bonus roll!`,
        );
      } else {
        setStatusBanner(`${nextPlayer.name}'s turn to roll`);
      }
    },
    [isAnimating, onGameOver, rolling],
  );

  const handleRoll = useCallback(async () => {
    if (!mountedRef.current || rolling || isAnimating) return;
    const state = stateRef.current;
    if (state.status !== 'playing' || state.turnPhase !== 'awaiting_roll') return;

    const roller = state.players[state.currentPlayerIndex]!;
    setRolling(true);
    soundManager.play('diceRoll');

    await sleep(420);
    if (!mountedRef.current) return;

    const res = rollDice(state);
    setDisplayDice(res.dice);
    setRolling(false);

    if (res.forfeitedOnThreeSixes) {
      setStatusBanner(`${roller.name} rolled three 6s! Turn forfeited.`);
      setIsAnimating(true);
      await sleep(850);
      if (!mountedRef.current) return;
      setIsAnimating(false);
      setGameState(res.state);
      return;
    }

    if (res.autoPassed) {
      setStatusBanner(`${roller.name} rolled ${res.dice} — no legal moves.`);
      setIsAnimating(true);
      await sleep(750);
      if (!mountedRef.current) return;
      setIsAnimating(false);
      setGameState(res.state);
      return;
    }

    setGameState(res.state);

    // Auto-move: one movable token, or every option has the same effect
    // (e.g. four tokens in base on a 6, or two tokens stacked on a cell).
    // AI players are driven by the AI effect below.
    const auto = getAutoMove(res.state);
    if (auto && !roller.isAI) {
      setStatusBanner(`${roller.name} rolled ${res.dice} — moving automatically...`);
      window.setTimeout(() => {
        if (mountedRef.current) {
          void handleMove(auto.tokenId);
        }
      }, 360);
      return;
    }

    setStatusBanner(`${roller.name} rolled ${res.dice}! Select a highlighted token.`);
  }, [handleMove, isAnimating, rolling]);

  // AI Turn Driver
  useEffect(() => {
    if (gameState.status !== 'playing' || rolling || isAnimating) {
      return;
    }
    const active = gameState.players[gameState.currentPlayerIndex];
    if (!active || !active.isAI) {
      return;
    }

    if (gameState.turnPhase === 'awaiting_roll') {
      const t = window.setTimeout(() => {
        void handleRoll();
      }, 520);
      return () => window.clearTimeout(t);
    }

    if (gameState.turnPhase === 'awaiting_move') {
      const t = window.setTimeout(() => {
        const choice = chooseAIMove(stateRef.current, active.aiDifficulty);
        if (choice) {
          void handleMove(choice.tokenId);
        }
      }, 420);
      return () => window.clearTimeout(t);
    }
  }, [gameState, handleMove, handleRoll, isAnimating, rolling]);

  const restartMatch = useCallback(() => {
    capturesRef.current = { red: 0, green: 0, yellow: 0, blue: 0 };
    startTimeRef.current = Date.now();
    setDisplayDice(null);
    setAnimatingToken(null);
    setCaptureFlashCoord(null);
    setRolling(false);
    setIsAnimating(false);
    setStatusBanner('Roll the dice to begin!');
    setGameState(
      createGame({
        id: `local-${Date.now()}`,
        players: setup.players,
        rules: setup.rules,
      }),
    );
  }, [setup.players, setup.rules]);

  return {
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
  };
}
