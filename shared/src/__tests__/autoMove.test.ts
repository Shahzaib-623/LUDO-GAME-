import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CLASSIC_RULES,
  createGame,
  getAutoMove,
  rollDice,
  type GameState,
} from '../index.js';

const diceRng = (value: number) => () => (value - 0.5) / 6;

function game(rules?: Partial<typeof DEFAULT_CLASSIC_RULES>): GameState {
  return createGame({
    id: 'auto-move-test',
    players: [
      { id: 'p1', name: 'Alice', color: 'red' },
      { id: 'p2', name: 'Bob', color: 'yellow' },
    ],
    rules,
  });
}

describe('getAutoMove', () => {
  it('auto-plays when only one token can move (others still in base)', () => {
    const g = game();
    g.players[0]!.tokens[0]!.progress = 5;
    const rolled = rollDice(g, diceRng(3));
    const auto = getAutoMove(rolled.state);
    expect(auto?.tokenId).toBe('red-0');
    expect(auto?.toProgress).toBe(8);
  });

  it('auto-plays leaving base on a 6 when all four tokens are in base', () => {
    const rolled = rollDice(game(), diceRng(6));
    expect(rolled.legalMoves).toHaveLength(4);
    const auto = getAutoMove(rolled.state);
    expect(auto?.willLeaveBase).toBe(true);
    expect(auto?.toProgress).toBe(0);
  });

  it('auto-plays when two tokens are stacked on the same cell', () => {
    const g = game();
    g.players[0]!.tokens[0]!.progress = 7;
    g.players[0]!.tokens[1]!.progress = 7;
    const rolled = rollDice(g, diceRng(2));
    expect(rolled.legalMoves).toHaveLength(2);
    expect(getAutoMove(rolled.state)?.toProgress).toBe(9);
  });

  it('returns null when the player has a real choice', () => {
    const g = game();
    g.players[0]!.tokens[0]!.progress = 5; // on track
    // tokens 1..3 still in base
    const rolled = rollDice(g, diceRng(6)); // can leave base OR move token 0
    expect(rolled.legalMoves.length).toBeGreaterThan(1);
    expect(getAutoMove(rolled.state)).toBeNull();
  });

  it('returns null when autoMoveSingle is disabled', () => {
    const g = game({ autoMoveSingle: false });
    g.players[0]!.tokens[0]!.progress = 5;
    const rolled = rollDice(g, diceRng(3));
    expect(getAutoMove(rolled.state)).toBeNull();
  });

  it('returns null when there is no legal move', () => {
    const rolled = rollDice(game(), diceRng(3)); // all in base, not a 6 => auto-pass
    expect(rolled.autoPassed).toBe(true);
    expect(getAutoMove(rolled.state)).toBeNull();
  });
});
