# Test Cases & Verification Matrix

| ID     | Phase | Scope          | Description                                                                  | Expected Result                                                                 | Status |
| ------ | ----- | -------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------ |
| TC-001 | 0     | `@ludo/shared` | Smoke test for `PLAYER_COLORS`, `START_OFFSETS`, and `DEFAULT_CLASSIC_RULES` | Exports match clockwise order `(0, 13, 26, 39)` and classic defaults            | Passed |
| TC-002 | 0     | `@ludo/server` | `GET /api/health` endpoint test                                              | Returns HTTP 200 with `{ status: 'ok', service: 'ludo-server', engineVersion }` | Passed |
| TC-003 | 0     | Workspace      | `npm run typecheck`, `npm run lint`, `npm run build`                         | Zero TypeScript errors, zero ESLint errors, clean builds                        | Passed |
| TC-101 | 1     | Engine         | Roll 6 to leave base; rolls 1–5 cannot leave base                            | Only roll `6` yields legal moves from `-1`                                      | Passed |
| TC-102 | 1     | Engine         | Every dice value 1–6 movement on track (0..50) and home column (51..55)      | Exact step advance, relative-to-global conversion accurate, skips cell 51       | Passed |
| TC-103 | 1     | Engine         | Safe cells (4 starts + 4 stars) protect tokens                               | Landing on opponent on safe cell does not capture                               | Passed |
| TC-104 | 1     | Engine         | Capture on non-safe cell & `allowBlocks`                                     | Opponent returns to `-1`; mover gets extra turn; blocks prevent landing         | Passed |
| TC-105 | 1     | Engine         | Exact finish at `56` & overshoot rejection                                   | Exact roll finishes token (56 steps from start); overshoot is illegal           | Passed |
| TC-106 | 1     | Engine         | Three consecutive 6s rule                                                    | 3rd consecutive 6 forfeits turn when enabled                                    | Passed |
| TC-107 | 1     | Engine         | Extra turns & no-legal-move auto-pass                                        | 6 / capture / optional finish grants extra turn; no moves passes turn           | Passed |
| TC-108 | 1     | Engine         | Win & 1st–4th ranking                                                        | Game continues until ranks are set; 4 finished tokens wins                      | Passed |
| TC-109 | 1     | Board          | 15x15 grid coordinate mapping & animation path                               | 52 unique outer cells, 5 home cells/color, yard/finish coords, step paths       | Passed |
| TC-110 | 1     | AI             | Easy/Medium/Hard move selection                                              | Medium/Hard prioritize captures; Easy picks valid legal moves                   | Passed |
| TC-111 | 1     | Board          | Track continuity, home-column entry, and behind-start exclusion              | Consecutive cells adjacent; leaves at 50; never enters cell behind own start    | Passed |
| TC-112 | 1     | Engine         | `getAutoMove` identical-effect detection                                     | Auto-plays single/identical moves when enabled; returns null on real choice     | Passed |
| TC-200 | 2     | Client UI      | TypeScript, ESLint, Prettier, and Vite production build                      | Zero errors across `client`, `shared`, and `server`                             | Passed |
| TC-201 | 4     | Socket.IO      | Create/join room, turn order, illegal move rejection                         | Out-of-turn / invalid token moves rejected by server                            | Passed |
| TC-202 | 4     | Socket.IO      | Disconnect & reconnect within grace period                                   | Player rejoins same seat and recovers active game state                         | Passed |
| TC-203 | 4     | Socket.IO      | Server-side auto-move when 1 movable token exists                            | Server emits `game:moved` after ~400ms without client `game:move`               | Passed |
| TC-204 | 4     | Socket.IO      | Online real choice waits for client move                                     | Server waits when >= 2 distinct moves exist until client sends `game:move`      | Passed |
| TC-205 | 4     | Socket.IO      | Illegal and duplicate `game:move` rejection                                  | Invalid tokenId or duplicate move in same turn is rejected                      | Passed |
| TC-501 | 5     | Anti-cheat     | Reject identity spoofing & enforce sliding-window rate limiting              | Spoofed `playerId` rejected; >25 events/5s rate-limited                         | Passed |
| TC-502 | 5     | Matchmaking    | Random 2P/4P matchmaking queue & room expiration                             | Pairs queued players into started match; expired idle rooms removed             | Passed |
| TC-601 | 6     | Auth & Stats   | Register, login, guest auth, match persistence, leaderboard & history        | Updates wins/losses/captures, ranks leaderboard, and lists match history        | Passed |
| TC-701 | 7     | Auto-Move      | `RulesConfig.autoMoveSingle` in local, AI, and Socket.IO server              | Automatically applies single legal move after short delay; waits on multi-move  | Passed |
