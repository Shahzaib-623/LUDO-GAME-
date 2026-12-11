import { motion, AnimatePresence } from 'framer-motion';
import { Crown } from 'lucide-react';
import {
  FINISH_PROGRESS,
  GRID_SIZE,
  HOME_COLUMN_COORDS,
  OUTER_TRACK_COORDS,
  PLAYER_COLORS,
  STAR_GLOBAL_CELLS,
  START_OFFSETS,
  YARD_SLOT_COORDS,
  getTokenCoord,
  type GameState,
  type GridCoord,
  type LegalMove,
  type PlayerColor,
  type TokenState,
} from '@ludo/shared';
import { COLOR_THEMES } from '../utils/colors';

interface LudoBoardProps {
  state: GameState;
  legalMoves: LegalMove[];
  animatingToken: { tokenId: string; coord: GridCoord } | null;
  captureFlashCoord: GridCoord | null;
  interactive: boolean;
  onSelectToken: (tokenId: string) => void;
}

const START_CELL_COLOR_MAP = new Map<string, PlayerColor>(
  PLAYER_COLORS.map((color) => {
    const coord = OUTER_TRACK_COORDS[START_OFFSETS[color]]!;
    return [`${coord.row},${coord.col}`, color];
  }),
);

const STAR_CELL_SET = new Set<string>(
  STAR_GLOBAL_CELLS.map((idx) => {
    const coord = OUTER_TRACK_COORDS[idx]!;
    return `${coord.row},${coord.col}`;
  }),
);

const HOME_CELL_COLOR_MAP = new Map<string, PlayerColor>();
for (const color of PLAYER_COLORS) {
  for (const coord of HOME_COLUMN_COORDS[color]) {
    HOME_CELL_COLOR_MAP.set(`${coord.row},${coord.col}`, color);
  }
}

const YARD_CONFIG: Record<PlayerColor, { gridArea: string; hex: string }> = {
  red: { gridArea: '1 / 1 / 7 / 7', hex: COLOR_THEMES.red.hex },
  green: { gridArea: '1 / 10 / 7 / 16', hex: COLOR_THEMES.green.hex },
  yellow: { gridArea: '10 / 10 / 16 / 16', hex: COLOR_THEMES.yellow.hex },
  blue: { gridArea: '10 / 1 / 16 / 7', hex: COLOR_THEMES.blue.hex },
};

function isInsideYardOrCenter(row: number, col: number): boolean {
  const inTop = row < 6;
  const inBottom = row > 8;
  const inLeft = col < 6;
  const inRight = col > 8;
  const inCenter = row >= 6 && row <= 8 && col >= 6 && col <= 8;
  return (
    (inTop && inLeft) ||
    (inTop && inRight) ||
    (inBottom && inLeft) ||
    (inBottom && inRight) ||
    inCenter
  );
}

function cellCenterPct(coord: GridCoord): { left: number; top: number } {
  return {
    left: ((coord.col + 0.5) / GRID_SIZE) * 100,
    top: ((coord.row + 0.5) / GRID_SIZE) * 100,
  };
}

export function LudoBoard({
  state,
  legalMoves,
  animatingToken,
  captureFlashCoord,
  interactive,
  onSelectToken,
}: LudoBoardProps) {
  const legalTokenIds = new Set(legalMoves.map((m) => m.tokenId));

  const allTokens: Array<{ token: TokenState; coord: GridCoord }> = [];
  const cellGroups = new Map<string, TokenState[]>();

  for (const player of state.players) {
    for (const token of player.tokens) {
      const coord =
        animatingToken && animatingToken.tokenId === token.id
          ? animatingToken.coord
          : getTokenCoord(token.color, token.progress, token.index);
      allTokens.push({ token, coord });
      const key = `${coord.row},${coord.col}`;
      const list = cellGroups.get(key) ?? [];
      list.push(token);
      cellGroups.set(key, list);
    }
  }

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[min(94vw,600px,72dvh)] select-none rounded-[24px] bg-[#27306b] p-2 shadow-[0_18px_50px_rgba(0,0,0,0.55)]">
      <div
        role="group"
        aria-label="Ludo board"
        className="relative grid h-full w-full overflow-hidden rounded-[14px] bg-white"
        style={{
          gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
        }}
      >
        {/* Track & Home Column Cells */}
        {Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, idx) => {
          const row = Math.floor(idx / GRID_SIZE);
          const col = idx % GRID_SIZE;
          if (isInsideYardOrCenter(row, col)) {
            return null;
          }

          const key = `${row},${col}`;
          const startColor = START_CELL_COLOR_MAP.get(key);
          const homeColor = HOME_CELL_COLOR_MAP.get(key);
          const isStar = STAR_CELL_SET.has(key);

          const cellColor = startColor
            ? COLOR_THEMES[startColor].hex
            : homeColor
              ? COLOR_THEMES[homeColor].hex
              : '#f4f6ff';

          return (
            <div
              key={key}
              style={{
                gridRow: row + 1,
                gridColumn: col + 1,
                backgroundColor: cellColor,
              }}
              className="relative grid place-items-center border border-[#d3d9f2] text-[clamp(9px,2.2vw,18px)] leading-none"
            >
              {isStar && <span className="text-[#e0a400]">★</span>}
              {startColor && <span className="text-white">★</span>}
            </div>
          );
        })}

        {/* 4 Corner Home Yards (white pads) */}
        {PLAYER_COLORS.map((color) => {
          const cfg = YARD_CONFIG[color];
          return (
            <div
              key={color}
              style={{ gridArea: cfg.gridArea, backgroundColor: cfg.hex }}
              className="flex items-center justify-center p-[10%]"
            >
              <div className="h-full w-full rounded-[16px] bg-white/90" />
            </div>
          );
        })}

        {/* Yard Slot Rings positioned at exact YARD_SLOT_COORDS centers */}
        {PLAYER_COLORS.map((color) =>
          YARD_SLOT_COORDS[color].map((slot, idx) => {
            const pct = cellCenterPct(slot);
            return (
              <div
                key={`slot-${color}-${idx}`}
                style={{
                  left: `${pct.left}%`,
                  top: `${pct.top}%`,
                  transform: 'translate(-50%, -50%)',
                  borderColor: COLOR_THEMES[color].hex,
                }}
                className="pointer-events-none absolute z-10 aspect-square w-[6.4%] rounded-full border-[3px] opacity-60"
              />
            );
          }),
        )}

        {/* 3x3 Center Finish Zone */}
        <div
          style={{
            gridArea: '7 / 7 / 10 / 10',
            background:
              'conic-gradient(from -45deg, #1fcf8f 0 25%, #ffc233 0 50%, #2fa8ff 0 75%, #ff4d6d 0)',
          }}
          className="relative flex items-center justify-center"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#141a40]/90 shadow sm:h-8 sm:w-8">
            <Crown className="h-4 w-4 text-[#ffc233]" />
          </div>
        </div>

        {/* Capture Flash Effect.
            x/y (not style.transform) so Framer Motion keeps the centring while it animates scale. */}
        <AnimatePresence>
          {captureFlashCoord && (
            <motion.div
              key={`flash-${captureFlashCoord.row}-${captureFlashCoord.col}`}
              initial={{ scale: 0.4, opacity: 1 }}
              animate={{ scale: 2.2, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              style={{
                left: `${cellCenterPct(captureFlashCoord).left}%`,
                top: `${cellCenterPct(captureFlashCoord).top}%`,
                x: '-50%',
                y: '-50%',
              }}
              className="pointer-events-none absolute z-30 h-8 w-8 rounded-full border-4 border-[#ffc233] bg-[#ff4d6d]/45"
            />
          )}
        </AnimatePresence>

        {/* Animated Tokens */}
        {allTokens.map(({ token, coord }) => {
          const key = `${coord.row},${coord.col}`;
          const siblings = cellGroups.get(key) ?? [token];
          const stackIdx = Math.max(
            0,
            siblings.findIndex((t) => t.id === token.id),
          );
          const stackCount = siblings.length;

          const basePct = cellCenterPct(coord);
          const isFinished = token.progress === FINISH_PROGRESS;
          const isOnTrack = token.progress >= 0 && !isFinished;

          let offsetX = 0;
          let offsetY = 0;
          let restScale = 1;

          if (isFinished) {
            // Fan finished tokens into a 2x2 cluster so all four stay visible.
            offsetX = (stackIdx % 2 === 0 ? -1 : 1) * 1.4;
            offsetY = (stackIdx < 2 ? -1 : 1) * 1.4;
            restScale = 0.5;
          } else if (stackCount > 1 && isOnTrack) {
            const angle = (stackIdx / stackCount) * Math.PI * 2;
            offsetX = Math.cos(angle) * 1.15;
            offsetY = Math.sin(angle) * 1.15;
            restScale = 0.82;
          }

          const isLegal = interactive && legalTokenIds.has(token.id);
          const theme = COLOR_THEMES[token.color];

          return (
            <motion.button
              key={token.id}
              type="button"
              onClick={() => isLegal && onSelectToken(token.id)}
              disabled={!isLegal}
              aria-label={`${theme.name} token ${token.index + 1}${isLegal ? ' (movable)' : ''}`}
              initial={false}
              animate={{
                left: `${basePct.left + offsetX}%`,
                top: `${basePct.top + offsetY}%`,
                scale: isLegal ? 1.18 : restScale,
              }}
              transition={{
                type: 'spring',
                stiffness: 420,
                damping: 28,
              }}
              // x/y keep the token centred on its cell. Do NOT use style.transform here:
              // Framer Motion replaces it when `scale` is animated, which shifted tokens
              // by half their size.
              style={{
                x: '-50%',
                y: '-50%',
                zIndex: isLegal ? 25 : isFinished ? 15 : 20,
                background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.6), transparent 45%), ${theme.hex}`,
              }}
              className={`absolute grid aspect-square min-h-[20px] min-w-[20px] w-[5.6%] place-items-center rounded-full border-[3px] border-white text-[clamp(8px,1.8vw,13px)] font-bold text-white shadow-[0_3px_6px_rgba(0,0,0,0.45)] focus:outline-none ${
                isLegal
                  ? 'cursor-pointer ring-4 ring-[#ffc233] shadow-[0_0_18px_rgba(255,255,255,0.9)]'
                  : 'cursor-default'
              }`}
            >
              <span className="leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
                {theme.symbol}
              </span>

              {isLegal && (
                <span className="pointer-events-none absolute -inset-1.5 animate-ping rounded-full border-2 border-white opacity-80" />
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
