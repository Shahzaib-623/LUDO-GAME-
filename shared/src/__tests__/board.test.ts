import { describe, expect, it } from 'vitest';
import {
  BASE_PROGRESS,
  FINISH_COORDS,
  FINISH_PROGRESS,
  GRID_SIZE,
  HOME_COLUMN_COORDS,
  HOME_COLUMN_START,
  OUTER_TRACK_COORDS,
  PLAYER_COLORS,
  SAFE_GLOBAL_CELLS,
  STAR_GLOBAL_CELLS,
  START_OFFSETS,
  TRACK_LENGTH,
  YARD_SLOT_COORDS,
  getPathCoords,
  getTokenCoord,
  isSafeGlobalCell,
  isTokenSafe,
  toGlobalTrackIndex,
} from '../index.js';

describe('15x15 Board Geometry & Coordinate Mapping', () => {
  it('defines 52 unique outer track coordinates within the 15x15 grid', () => {
    expect(OUTER_TRACK_COORDS).toHaveLength(TRACK_LENGTH);
    const seen = new Set<string>();
    for (const coord of OUTER_TRACK_COORDS) {
      expect(coord.row).toBeGreaterThanOrEqual(0);
      expect(coord.row).toBeLessThan(GRID_SIZE);
      expect(coord.col).toBeGreaterThanOrEqual(0);
      expect(coord.col).toBeLessThan(GRID_SIZE);
      const key = `${coord.row},${coord.col}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it('defines clockwise start offsets and 8 safe cells (4 starts + 4 stars)', () => {
    expect(START_OFFSETS).toEqual({ red: 0, green: 13, yellow: 26, blue: 39 });
    expect(STAR_GLOBAL_CELLS).toEqual([8, 21, 34, 47]);
    expect(SAFE_GLOBAL_CELLS).toEqual([0, 8, 13, 21, 26, 34, 39, 47]);

    for (const cell of SAFE_GLOBAL_CELLS) {
      expect(isSafeGlobalCell(cell)).toBe(true);
    }
    expect(isSafeGlobalCell(1)).toBe(false);
    expect(isSafeGlobalCell(12)).toBe(false);
  });

  it('defines 5 unique home-column cells, 1 finish cell, and 4 yard slots per color', () => {
    const usedHomeAndFinish = new Set<string>();
    for (const color of PLAYER_COLORS) {
      const homeCols = HOME_COLUMN_COORDS[color];
      expect(homeCols).toHaveLength(5);
      for (const c of homeCols) {
        const key = `${c.row},${c.col}`;
        expect(usedHomeAndFinish.has(key)).toBe(false);
        usedHomeAndFinish.add(key);
      }

      const finish = FINISH_COORDS[color];
      const fKey = `${finish.row},${finish.col}`;
      expect(usedHomeAndFinish.has(fKey)).toBe(false);
      usedHomeAndFinish.add(fKey);

      expect(YARD_SLOT_COORDS[color]).toHaveLength(4);
    }
  });

  it('converts relative track progress (0..50) to global index with wrap-around and skips cell behind own start', () => {
    expect(toGlobalTrackIndex('red', BASE_PROGRESS)).toBeNull();
    expect(toGlobalTrackIndex('red', 0)).toBe(0);
    expect(toGlobalTrackIndex('red', 50)).toBe(50);
    // Progress 51 enters home column, never global cell 51 (directly behind Red's start)
    expect(toGlobalTrackIndex('red', 51)).toBeNull();
    expect(toGlobalTrackIndex('green', 0)).toBe(13);
    expect(toGlobalTrackIndex('green', 39)).toBe(0);
    expect(toGlobalTrackIndex('green', 50)).toBe(11);
    expect(toGlobalTrackIndex('yellow', 26)).toBe(0);
    expect(toGlobalTrackIndex('blue', 13)).toBe(0);
    expect(toGlobalTrackIndex('blue', HOME_COLUMN_START)).toBeNull();
    expect(toGlobalTrackIndex('blue', FINISH_PROGRESS)).toBeNull();
  });

  it('marks base, safe outer cells, home column, and finish as safe', () => {
    expect(isTokenSafe('red', BASE_PROGRESS)).toBe(true);
    expect(isTokenSafe('red', 0)).toBe(true);
    expect(isTokenSafe('red', 8)).toBe(true);
    expect(isTokenSafe('red', 1)).toBe(false);
    expect(isTokenSafe('green', 8)).toBe(true); // global 21 (star)
    expect(isTokenSafe('green', 2)).toBe(false); // global 15
    expect(isTokenSafe('yellow', HOME_COLUMN_START)).toBe(true);
    expect(isTokenSafe('blue', FINISH_PROGRESS)).toBe(true);
  });

  it('maps token progress to 15x15 coordinates and builds step-by-step animation paths', () => {
    expect(getTokenCoord('red', BASE_PROGRESS, 0)).toEqual(YARD_SLOT_COORDS.red[0]);
    expect(getTokenCoord('red', 0, 0)).toEqual({ row: 6, col: 1 });
    expect(getTokenCoord('red', 50, 0)).toEqual({ row: 7, col: 0 });
    expect(getTokenCoord('red', 51, 0)).toEqual({ row: 7, col: 1 });
    expect(getTokenCoord('red', 56, 0)).toEqual(FINISH_COORDS.red);

    expect(getPathCoords('red', -1, 0, 0)).toEqual([{ row: 6, col: 1 }]);
    expect(getPathCoords('red', 49, 52, 0)).toEqual([
      { row: 7, col: 0 }, // 50 (outer track end)
      { row: 7, col: 1 }, // 51 (home column start)
      { row: 7, col: 2 }, // 52
    ]);
  });
});
