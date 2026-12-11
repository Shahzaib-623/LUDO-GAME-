import { describe, expect, it } from 'vitest';
import { chooseAIMove, createGame, rollDice } from '../index.js';

describe('AI Move Selection', () => {
  it('medium and hard AI prioritize captures over non-capture moves', () => {
    const game = createGame({
      players: [
        { id: 'ai', name: 'Bot', color: 'red', isAI: true, aiDifficulty: 'hard' },
        { id: 'h1', name: 'Human', color: 'yellow' },
      ],
    });

    // Token 0 can move normally (5 -> 9); Token 1 can capture Yellow at global 15 (11 -> 15)
    game.players[0]!.tokens[0]!.progress = 5;
    game.players[0]!.tokens[1]!.progress = 11;
    game.players[1]!.tokens[0]!.progress = 41; // global 15

    const rolled = rollDice(game, () => 3.5 / 6); // dice 4
    expect(rolled.legalMoves).toHaveLength(2);

    const medChoice = chooseAIMove(rolled.state, 'medium');
    expect(medChoice?.tokenId).toBe('red-1');

    const hardChoice = chooseAIMove(rolled.state, 'hard');
    expect(hardChoice?.tokenId).toBe('red-1');
  });

  it('easy AI picks a valid legal move using provided RNG', () => {
    const game = createGame({
      players: [
        { id: 'ai', name: 'EasyBot', color: 'red', isAI: true, aiDifficulty: 'easy' },
        { id: 'h1', name: 'Human', color: 'yellow' },
      ],
    });
    game.players[0]!.tokens[0]!.progress = 5;
    game.players[0]!.tokens[1]!.progress = 10;

    const rolled = rollDice(game, () => 0.1); // dice 1
    const first = chooseAIMove(rolled.state, 'easy', () => 0);
    const second = chooseAIMove(rolled.state, 'easy', () => 0.9);

    expect(first?.tokenId).toBe('red-0');
    expect(second?.tokenId).toBe('red-1');
  });
});
