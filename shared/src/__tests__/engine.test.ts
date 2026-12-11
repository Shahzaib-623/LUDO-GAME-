import { describe, expect, it } from 'vitest';
import {
  BASE_PROGRESS,
  DEFAULT_CLASSIC_RULES,
  EngineError,
  FINISH_PROGRESS,
  applyMove,
  createGame,
  deserializeGameState,
  getLegalMoves,
  rollDice,
  serializeGameState,
  type GameState,
} from '../index.js';

function diceRng(value: 1 | 2 | 3 | 4 | 5 | 6): () => number {
  return () => (value - 0.5) / 6;
}

function twoPlayerGame(rules?: Partial<typeof DEFAULT_CLASSIC_RULES>): GameState {
  return createGame({
    id: 'test-game',
    players: [
      { id: 'p1', name: 'Alice', color: 'red' },
      { id: 'p2', name: 'Bob', color: 'yellow' },
    ],
    rules,
  });
}

describe('Ludo Game Engine', () => {
  it('validates game creation config', () => {
    expect(() => createGame({ players: [{ id: 'p1', name: 'Solo', color: 'red' }] })).toThrow(
      EngineError,
    );

    expect(() =>
      createGame({
        players: [
          { id: 'p1', name: 'A', color: 'red' },
          { id: 'p2', name: 'B', color: 'red' },
        ],
      }),
    ).toThrow(EngineError);

    const game = twoPlayerGame();
    expect(game.rules).toEqual(DEFAULT_CLASSIC_RULES);
    expect(game.players[0]?.tokens).toHaveLength(4);
    expect(game.players[0]?.tokens.every((t) => t.progress === BASE_PROGRESS)).toBe(true);
  });

  it('requires a 6 to leave base and auto-passes on rolls 1..5 when all tokens are in base', () => {
    for (const roll of [1, 2, 3, 4, 5] as const) {
      const game = twoPlayerGame();
      const res = rollDice(game, diceRng(roll));
      expect(res.dice).toBe(roll);
      expect(res.legalMoves).toEqual([]);
      expect(res.autoPassed).toBe(true);
      expect(res.state.currentPlayerIndex).toBe(1);
      expect(res.state.turnPhase).toBe('awaiting_roll');
      expect(res.state.lastEvent).toEqual({
        type: 'no_legal_moves',
        playerColor: 'red',
        dice: roll,
      });
    }

    const game = twoPlayerGame();
    const res6 = rollDice(game, diceRng(6));
    expect(res6.dice).toBe(6);
    expect(res6.autoPassed).toBe(false);
    expect(res6.legalMoves).toHaveLength(4);
    expect(res6.legalMoves.every((m) => m.willLeaveBase && m.toProgress === 0)).toBe(true);
  });

  it('moves a token accurately for every dice value 1..6 on the track', () => {
    for (const roll of [1, 2, 3, 4, 5, 6] as const) {
      const game = twoPlayerGame();
      game.players[0]!.tokens[0]!.progress = 10;
      const rolled = rollDice(game, diceRng(roll));
      expect(
        rolled.legalMoves.some((m) => m.tokenId === 'red-0' && m.toProgress === 10 + roll),
      ).toBe(true);
      const moved = applyMove(rolled.state, 'red-0');
      expect(moved.state.players[0]?.tokens[0]?.progress).toBe(10 + roll);
    }
  });

  it('protects tokens on safe cells (starts and stars) and home column from capture', () => {
    const game = twoPlayerGame();
    // Red at relative 13 => global 13 (Green start - safe)
    // Yellow at relative 26 => global (26 + 26) % 52 = 0 (Red start - safe)
    // Put Yellow at relative 39 => global (26 + 39) % 52 = 13 (safe)
    game.players[0]!.tokens[0]!.progress = 10; // needs 3 to reach global 13
    game.players[1]!.tokens[0]!.progress = 39; // global 13 (safe)

    const rolled = rollDice(game, diceRng(3));
    const moved = applyMove(rolled.state, 'red-0');
    expect(moved.capturedTokens).toHaveLength(0);
    expect(moved.state.players[1]?.tokens[0]?.progress).toBe(39);

    // Also test star cell (global 8): Red at 5, Yellow at 34 (global (26+34)%52 = 8)
    const starGame = twoPlayerGame();
    starGame.players[0]!.tokens[0]!.progress = 5;
    starGame.players[1]!.tokens[0]!.progress = 34; // global 8 (star)
    const starRoll = rollDice(starGame, diceRng(3));
    const starMove = applyMove(starRoll.state, 'red-0');
    expect(starMove.capturedTokens).toHaveLength(0);
    expect(starMove.state.players[1]?.tokens[0]?.progress).toBe(34);
  });

  it('captures an opponent token on a non-safe cell and grants an extra turn', () => {
    const game = twoPlayerGame();
    // Global cell 15 is non-safe. Red relative 15 = global 15.
    // Yellow start is 26 -> relative 41 = (26 + 41) % 52 = 15.
    game.players[0]!.tokens[0]!.progress = 11; // +4 => 15
    game.players[1]!.tokens[0]!.progress = 41; // global 15

    const rolled = rollDice(game, diceRng(4));
    expect(rolled.legalMoves[0]?.willCaptureIds).toEqual(['yellow-0']);

    const moved = applyMove(rolled.state, 'red-0');
    expect(moved.capturedTokens).toHaveLength(1);
    expect(moved.capturedTokens[0]?.id).toBe('yellow-0');
    expect(moved.state.players[1]?.tokens[0]?.progress).toBe(BASE_PROGRESS);
    expect(moved.extraTurn).toBe(true);
    expect(moved.state.currentPlayerIndex).toBe(0);
    expect(moved.state.turnPhase).toBe('awaiting_roll');
  });

  it('respects allowBlocks when enabled', () => {
    const game = twoPlayerGame({ allowBlocks: true });
    // Two yellow tokens stacked on global 15 (relative 41)
    game.players[0]!.tokens[0]!.progress = 11; // +4 => 15
    game.players[1]!.tokens[0]!.progress = 41;
    game.players[1]!.tokens[1]!.progress = 41;

    const rolled = rollDice(game, diceRng(4));
    expect(rolled.legalMoves).toEqual([]);
    expect(rolled.autoPassed).toBe(true);
  });

  it('requires exact roll to finish at 56 (56 steps from start) and rejects overshoot', () => {
    const game = twoPlayerGame();
    game.players[0]!.tokens[0]!.progress = 53; // needs 3 to reach 56

    const overshoot = rollDice(game, diceRng(4));
    expect(overshoot.legalMoves).toEqual([]);
    expect(overshoot.autoPassed).toBe(true);

    const exact = rollDice(twoPlayerGameWithProgress(53), diceRng(3));
    expect(exact.legalMoves).toHaveLength(1);
    expect(exact.legalMoves[0]?.willFinish).toBe(true);
    const moved = applyMove(exact.state, 'red-0');
    expect(moved.state.players[0]?.tokens[0]?.progress).toBe(FINISH_PROGRESS);
    expect(FINISH_PROGRESS).toBe(56);
    expect(DEFAULT_CLASSIC_RULES.autoMoveSingle).toBe(true);
  });

  it('forfeits turn on three consecutive sixes when enabled', () => {
    const state = twoPlayerGame();
    state.players[0]!.tokens[0]!.progress = 0;

    // 1st six
    const r1 = rollDice(state, diceRng(6));
    expect(r1.forfeitedOnThreeSixes).toBe(false);
    const m1 = applyMove(r1.state, 'red-0');
    expect(m1.extraTurn).toBe(true);
    expect(m1.state.consecutiveSixes).toBe(1);

    // 2nd six
    const r2 = rollDice(m1.state, diceRng(6));
    expect(r2.forfeitedOnThreeSixes).toBe(false);
    const m2 = applyMove(r2.state, 'red-0');
    expect(m2.extraTurn).toBe(true);
    expect(m2.state.consecutiveSixes).toBe(2);

    // 3rd six -> forfeited!
    const r3 = rollDice(m2.state, diceRng(6));
    expect(r3.forfeitedOnThreeSixes).toBe(true);
    expect(r3.autoPassed).toBe(true);
    expect(r3.legalMoves).toEqual([]);
    expect(r3.state.consecutiveSixes).toBe(0);
    expect(r3.state.currentPlayerIndex).toBe(1);
    expect(r3.state.lastEvent).toEqual({
      type: 'three_sixes_forfeit',
      playerColor: 'red',
      dice: 6,
    });
  });

  it('grants extra turn on finish only when extraTurnOnFinish is enabled', () => {
    const noExtra = twoPlayerGame({ extraTurnOnFinish: false });
    noExtra.players[0]!.tokens[0]!.progress = 54;
    noExtra.players[0]!.tokens[1]!.progress = 10;
    const r1 = rollDice(noExtra, diceRng(2));
    const m1 = applyMove(r1.state, 'red-0');
    expect(m1.extraTurn).toBe(false);
    expect(m1.state.currentPlayerIndex).toBe(1);

    const withExtra = twoPlayerGame({ extraTurnOnFinish: true });
    withExtra.players[0]!.tokens[0]!.progress = 54;
    withExtra.players[0]!.tokens[1]!.progress = 10;
    const r2 = rollDice(withExtra, diceRng(2));
    const m2 = applyMove(r2.state, 'red-0');
    expect(m2.extraTurn).toBe(true);
    expect(m2.state.currentPlayerIndex).toBe(0);
  });

  it('supports multi-token choice and rejects illegal moves and wrong phases', () => {
    const game = twoPlayerGame();
    game.players[0]!.tokens[0]!.progress = 5;
    game.players[0]!.tokens[1]!.progress = 12;

    expect(() => applyMove(game, 'red-0')).toThrow(EngineError);

    const rolled = rollDice(game, diceRng(3));
    expect(getLegalMoves(rolled.state)).toHaveLength(2);

    // Wrong player token / non-existent token
    expect(() => applyMove(rolled.state, 'yellow-0')).toThrow(EngineError);
    // Token still in base on a 3
    expect(() => applyMove(rolled.state, 'red-2')).toThrow(EngineError);

    // Choose second token
    const moved = applyMove(rolled.state, 'red-1');
    expect(moved.state.players[0]?.tokens[0]?.progress).toBe(5);
    expect(moved.state.players[0]?.tokens[1]?.progress).toBe(15);

    // Cannot roll while awaiting_move or move while awaiting_roll
    expect(() => rollDice(rolled.state, diceRng(2))).toThrow(EngineError);
  });

  it('tracks win and 1st-4th rankings in multiplayer games', () => {
    const game = createGame({
      id: '4p-rank',
      players: [
        { id: 'p1', name: 'R', color: 'red' },
        { id: 'p2', name: 'G', color: 'green' },
        { id: 'p3', name: 'Y', color: 'yellow' },
        { id: 'p4', name: 'B', color: 'blue' },
      ],
    });

    // Red has 3 tokens finished and 1 at 54
    game.players[0]!.tokens[0]!.progress = FINISH_PROGRESS;
    game.players[0]!.tokens[1]!.progress = FINISH_PROGRESS;
    game.players[0]!.tokens[2]!.progress = FINISH_PROGRESS;
    game.players[0]!.tokens[3]!.progress = 54;

    // Green, Yellow, Blue each have 3 finished and 1 at 54
    for (const pIdx of [1, 2, 3]) {
      game.players[pIdx]!.tokens[0]!.progress = FINISH_PROGRESS;
      game.players[pIdx]!.tokens[1]!.progress = FINISH_PROGRESS;
      game.players[pIdx]!.tokens[2]!.progress = FINISH_PROGRESS;
      game.players[pIdx]!.tokens[3]!.progress = 54;
    }

    // Red finishes 1st
    const r1 = rollDice(game, diceRng(2));
    const m1 = applyMove(r1.state, 'red-3');
    expect(m1.playerFinished).toBe(true);
    expect(m1.gameFinished).toBe(false);
    expect(m1.state.rankings).toEqual(['red']);
    expect(m1.state.currentPlayerIndex).toBe(1); // Green's turn

    // Green finishes 2nd
    const r2 = rollDice(m1.state, diceRng(2));
    const m2 = applyMove(r2.state, 'green-3');
    expect(m2.playerFinished).toBe(true);
    expect(m2.gameFinished).toBe(false);
    expect(m2.state.rankings).toEqual(['red', 'green']);
    expect(m2.state.currentPlayerIndex).toBe(2); // Yellow's turn

    // Yellow finishes 3rd -> Blue automatically gets 4th, game ends!
    const r3 = rollDice(m2.state, diceRng(2));
    const m3 = applyMove(r3.state, 'yellow-3');
    expect(m3.playerFinished).toBe(true);
    expect(m3.gameFinished).toBe(true);
    expect(m3.state.status).toBe('finished');
    expect(m3.state.turnPhase).toBe('finished');
    expect(m3.state.rankings).toEqual(['red', 'green', 'yellow', 'blue']);
    expect(m3.state.players[3]?.finishedRank).toBe(4);
  });

  it('serializes and deserializes GameState cleanly', () => {
    const game = twoPlayerGame();
    const rolled = rollDice(game, diceRng(6));
    const json = serializeGameState(rolled.state);
    const restored = deserializeGameState(json);
    expect(restored).toEqual(rolled.state);
  });
});

function twoPlayerGameWithProgress(progress: number): GameState {
  const game = twoPlayerGame();
  game.players[0]!.tokens[0]!.progress = progress;
  return game;
}
