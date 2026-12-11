# Architectural & Engineering Decisions

This document records architectural choices, rule interpretations, bugs found and fixed, and verification results across all SDLC phases.

---

## SDLC Phase Plan

- **Phase 0 — Monorepo Scaffolding & Tooling**: npm workspaces (`/shared`, `/server`, `/client`, `/docs`), TypeScript strict mode, ESLint 9 + Prettier, Vitest, Express + Socket.IO healthcheck, React + Vite + Tailwind CSS v4 skeleton.
- **Phase 1 — Pure Shared Ludo Engine (`/shared`)**: Full `RulesConfig`, `createGame`, `rollDice`, `getLegalMoves`, `applyMove`, AI move selection (Easy/Medium/Hard), serializable state, and comprehensive Vitest unit suite.
- **Phase 2 — Authoritative Server, Auth & Persistence (`/server`)**: Express REST auth (JWT + bcrypt + guest), MongoDB Atlas Mongoose schemas (users, game snapshots, match history, leaderboard), Socket.IO rooms, matchmaking, turn timers, disconnect/reconnect grace period, rate limiting, and Socket.IO integration tests.
- **Phase 3 — Client UI, Animations, Audio & All 14 Screens (`/client`)**: All 14 screens, responsive board, CSS 3D dice, Framer Motion token step-by-step animation, capture flash, confetti, Howler.js audio + mute, offline/local + AI + online play.
- **Phase 4 — End-to-End Polish, Accessibility & Final Verification**: Cross-mode verification, edge-case hardening, documentation finalization.

---

## Phase 0 Decisions

### D-001: npm Workspaces Monorepo Layout

- **Decision**: Use npm workspaces with `/shared`, `/server`, `/client`, and `/docs` at the repository root.
- **Rationale**: Allows `@ludo/shared` to be imported directly by both `@ludo/server` and `@ludo/client` with a single `npm install` and unified `build`, `typecheck`, `lint`, and `test` scripts.
- **Legacy Folder Note**: The existing static prototype in `./ludo/` is temporarily retained (excluded from ESLint/Prettier) as a visual/CSS board-layout reference and will be removed once Phase 3 replaces it.

### D-002: Strict TypeScript Baseline

- **Decision**: Shared `tsconfig.base.json` enables `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, and `noFallthroughCasesInSwitch: true`.
- **Rationale**: Catches array/record out-of-bounds bugs and nullability issues at compile time, especially important in a deterministic game engine.

### D-003: ESLint 9 Flat Config + Prettier

- **Decision**: Use ESLint 9 (`eslint.config.mjs`) with `typescript-eslint`, React Hooks/Refresh plugins for `client`, and `eslint-config-prettier` to avoid formatting conflicts.

### D-004: Tailwind CSS v4 with Vite Plugin

- **Decision**: Use `@tailwindcss/vite` v4 in `/client` with `@import "tailwindcss";`.
- **Rationale**: Zero-config setup, fast HMR, and clean integration with Vite 6 and React 19.

### D-005: Authoritative Server Boundary

- **Decision**: `@ludo/shared` contains zero UI and zero network code. The server generates crypto RNG dice rolls and validates every intent via the shared engine; the client only sends intents (`roll`, `move`) and renders state.

---

## Phase 1 Decisions

### D-101: Progress Coordinate Model (`-1`, `0..51`, `52..56`, `57`)

- **Decision**: Token progress is modeled as `-1` (base/yard), `0..51` (relative to player's clockwise start offset: Red `0`, Green `13`, Yellow `26`, Blue `39`), `52..56` (5 private home-column cells), and `57` (center finish).
- **Rationale**: Directly matches the specification, keeps global track conversion `(startOffset + progress) % 52` uniform, and maps cleanly onto the 15x15 grid via `OUTER_TRACK_COORDS`, `HOME_COLUMN_COORDS`, `FINISH_COORDS`, and `YARD_SLOT_COORDS`.

### D-102: Auto-Pass on No Legal Moves & Three Consecutive Sixes

- **Decision**: When `rollDice` produces `0` legal moves or triggers `forfeitOnThreeSixes`, the engine immediately advances `currentPlayerIndex` to the next active player, resets `consecutiveSixes = 0`, sets `turnPhase = 'awaiting_roll'`, and records the reason in `state.lastEvent` (`'no_legal_moves'` or `'three_sixes_forfeit'`).
- **Rationale**: Ensures `GameState` never sits in an unplayable `awaiting_move` state while giving the server and client explicit event metadata to display a short pause/animation before the next player rolls.

### D-103: Immutable Pure Engine Functions

- **Decision**: `rollDice` and `applyMove` deep-clone `GameState` before mutating and return a new state object, throwing typed `EngineError` instances on invalid phases, invalid RNG values, or illegal moves.

---

## Phase 2 Decisions

### D-201: Procedural PCM WAV Data-URIs via Howler.js

- **Decision**: Audio effects (`diceRoll`, `tokenStep`, `tokenLeave`, `capture`, `finish`, `win`, `uiClick`) and the ambient background music loop are generated as in-memory 16-bit PCM WAV data-URIs and played through Howler.js (`Howl` / `Howler`).
- **Rationale**: Eliminates external audio asset 404s and network latency while keeping full Howler.js mute/volume/loop control.

### D-202: Step-by-Step Token Animation & Micro-Offset Stacking

- **Decision**: `useLocalLudoGame` steps tokens sequentially through `getPathCoords` from `@ludo/shared` (~110ms per cell) before committing `applyMove`, and `LudoBoard` applies a radial micro-offset when multiple tokens share a cell.
- **Rationale**: Gives players clear visual feedback of token pathing and ensures stacked tokens remain individually visible and clickable.

---

## Phase 4 Decisions

### D-401: Authoritative Crypto-RNG Socket.IO Room Server

- **Decision**: `RoomManager` uses `node:crypto.randomInt` for both 6-character room codes and server-authoritative dice rolls, validating every `room:*` and `game:*` payload with Zod and enforcing turn order via `@ludo/shared`.
- **Rationale**: Prevents client-side dice tampering, out-of-turn rolls, and illegal token moves while supporting seamless seat recovery on reconnect via `playerId`.

### D-402: Tab-Scoped `playerId` in `sessionStorage`

- **Decision**: `socketClient.ts` persists `playerId` in `sessionStorage` so refreshing a tab reconnects to the exact same seat, while opening multiple tabs in one browser simulates distinct online players cleanly.

---

## Phase 5 Decisions

### D-501: Socket-to-Player Binding Anti-Cheat Check

- **Decision**: `RoomManager.verifySocketPlayer(code, socketId, claimedPlayerId)` verifies that every incoming `room:ready`, `game:start`, `game:roll`, `game:move`, `game:rematch`, `room:chat`, and `room:emoji` event originates from the socket bound to that `playerId`.
- **Rationale**: Prevents identity spoofing even if a malicious client crafts raw Socket.IO payloads with another player's `playerId`.

### D-502: Matchmaking Queue & Disconnect Grace Period

- **Decision**: `MatchmakingQueue` groups players into 2-player and 4-player buckets and auto-starts a room once full. Disconnected players get a configurable grace period (`reconnectGraceMs`, default 20s) before their active turn is auto-resolved via `handleTurnTimeout`.

---

## Phase 6 Decisions

### D-601: Dual-Mode Persistence (MongoDB Atlas + In-Memory Fallback)

- **Decision**: `DataStore` (`server/src/db/dataStore.ts`) connects to MongoDB Atlas via Mongoose (`UserModel`, `MatchModel`) when a valid `MONGODB_URI` is provided, and seamlessly falls back to an in-memory store with identical semantics when unconfigured.
- **Rationale**: Allows Auth (JWT + bcrypt + Guest), Profile stats, Leaderboard, and Match History to work immediately in local dev and CI tests while supporting production MongoDB Atlas persistence with zero code changes.

---

## Fixes & Refinement Decisions

### D-701: 56-Step Progress Model (`-1`, `0..50`, `51..55`, `56`)

- **Decision**: Corrected token progress bounds to `-1` (base), `0..50` (51 shared outer-track cells, so a token never steps onto the cell directly behind its own start), `51..55` (5 private home-column cells), and `56` (finished in center — exact 56 steps from start cell `0`).
- **Rationale**: Matches authentic 15×15 Ludo geometry where each color turns into its home column at relative progress `50` (`(startOffset + 50) % 52`).

### D-702: `RulesConfig.autoMoveSingle` (Server & Client)

- **Decision**: Added `autoMoveSingle: true` to `DEFAULT_CLASSIC_RULES`. When exactly 1 legal move exists after a roll, both `useLocalLudoGame` (local/AI) and `registerSocketHandlers` (authoritative server timer) automatically apply that move after a short delay.

### D-703: Exact Yard Slot Centering & Track-Only Stacking Offset

- **Decision**: Positioned both yard slot rings and `YARD_SLOT_COORDS` at exact sub-cell centers (`1.25` / `3.75` + `0.5` offset = `1.75` / `4.25` in the 6×6 yard), and restricted stacking micro-offsets in `LudoBoard.tsx` strictly to `0 <= progress < 56` so base tokens always sit centered in their rings.
