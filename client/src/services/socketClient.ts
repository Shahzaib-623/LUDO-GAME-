import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@ludo/shared';

export type LudoSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const PLAYER_ID_KEY = 'ludo_online_player_id';

/**
 * Returns a tab-scoped player ID stored in sessionStorage so refreshes
 * reconnect to the same seat while multiple tabs act as distinct players.
 */
export function getOnlinePlayerId(): string {
  try {
    const existing = sessionStorage.getItem(PLAYER_ID_KEY);
    if (existing) return existing;
    const created = `u-${crypto.randomUUID().slice(0, 8)}`;
    sessionStorage.setItem(PLAYER_ID_KEY, created);
    return created;
  } catch {
    return `u-${Math.random().toString(36).slice(2, 10)}`;
  }
}

let socketInstance: LudoSocket | null = null;

export function getSocket(): LudoSocket {
  if (!socketInstance) {
    const url = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    socketInstance = io(url, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
    });
  }
  return socketInstance;
}
