# Ludo Online — Authoritative Multiplayer Board Game

An online multiplayer Ludo game built as a TypeScript monorepo (`shared`, `server`, `client`, `docs`) with an authoritative Node.js/Socket.IO server and a pure, deterministic Ludo engine.

## Monorepo Structure

```text
├── shared/   # Pure TypeScript Ludo game engine (Vitest)
├── server/   # Node.js + Express + Socket.IO + MongoDB Atlas (Vitest)
├── client/   # React + Vite + TypeScript + Tailwind CSS v4
└── docs/     # Architectural decisions (DECISIONS.md) & test matrix (TEST_CASES.md)
```

## Prerequisites

- **Node.js** >= 20 (LTS recommended) and **npm** >= 10
- **MongoDB Atlas** connection string (required in Phase 2+ for persistence/auth)

## Environment Setup

Copy the example environment files before running the server or client:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

See `.env.example` at the root (and inside `server/` and `client/`) for all configuration variables. Never commit `.env` files.

## Installation

```bash
npm install
```

## Available Scripts

Run from the repository root (on Windows PowerShell, use `npm.cmd` if `npm.ps1` is blocked by execution policy):

- **Start dev servers** (`shared` watch + `server` on `:4000` + `client` on `:5173`):
  ```bash
  npm run dev
  ```
- **Build all workspaces** (`shared` → `server` → `client`):
  ```bash
  npm run build
  ```
- **Type-check all workspaces**:
  ```bash
  npm run typecheck
  ```
- **Run unit & integration tests**:
  ```bash
  npm test
  ```
- **Lint & format**:
  ```bash
  npm run lint
  npm run format:check
  npm run format
  ```

## Health Check Verification

With `npm run dev` running:

- Server health endpoint: `GET http://localhost:4000/api/health`
- Client UI: `http://localhost:5173` (automatically proxies `/api/health` to the server and displays the connection status and shared engine version).
