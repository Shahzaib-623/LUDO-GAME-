import { describe, expect, it } from 'vitest';
import {
  FINISH_COORDS,
  HOME_COLUMN_COORDS,
  OUTER_TRACK_COORDS,
  PLAYER_COLORS,
  START_OFFSETS,
  TRACK_LENGTH,
  TRACK_MAX_PROGRESS,
  toGlobalTrackIndex,
  type GridCoord,
} from '../index.js';

const dist = (a: GridCoord, b: GridCoord) => ({
  dr: Math.abs(a.row - b.row),
  dc: Math.abs(a.col - b.col),
});

// Corner steps where the outer track turns diagonally around a board arm.
const DIAGONAL_FROM_INDEX = new Set([4, 17, 30, 43]);

describe('Board path continuity', () => {
  it('every consecutive outer cell is adjacent, except the 4 diagonal corners', () => {
    for (let i = 0; i < TRACK_LENGTH; i += 1) {
      const a = OUTER_TRACK_COORDS[i]!;
      const b = OUTER_TRACK_COORDS[(i + 1) % TRACK_LENGTH]!;
      const { dr, dc } = dist(a, b);
      if (DIAGONAL_FROM_INDEX.has(i)) {
        expect([dr, dc]).toEqual([1, 1]);
      } else {
        expect(dr + dc).toBe(1);
      }
    }
  });

  it('each colour leaves the track beside its first home-column cell', () => {
    for (const color of PLAYER_COLORS) {
      const lastIdx = toGlobalTrackIndex(color, TRACK_MAX_PROGRESS)!;
      const lastTrack = OUTER_TRACK_COORDS[lastIdx]!;
      const firstHome = HOME_COLUMN_COORDS[color][0]!;
      const { dr, dc } = dist(lastTrack, firstHome);
      expect(dr + dc).toBe(1);
    }
  });

  it('home-column cells are consecutive and end beside the colour finish cell', () => {
    for (const color of PLAYER_COLORS) {
      const cells = HOME_COLUMN_COORDS[color];
      for (let i = 0; i < cells.length - 1; i += 1) {
        const { dr, dc } = dist(cells[i]!, cells[i + 1]!);
        expect(dr + dc).toBe(1);
      }
      const { dr, dc } = dist(cells[cells.length - 1]!, FINISH_COORDS[color]);
      expect(dr + dc).toBe(1);
    }
  });

  it('never enters the track cell directly behind its own start', () => {
    for (const color of PLAYER_COLORS) {
      const behindStart = (START_OFFSETS[color] + TRACK_LENGTH - 1) % TRACK_LENGTH;
      for (let p = 0; p <= TRACK_MAX_PROGRESS; p += 1) {
        expect(toGlobalTrackIndex(color, p)).not.toBe(behindStart);
      }
    }
  });
});
