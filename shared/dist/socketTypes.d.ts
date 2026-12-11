import type { GameState, LegalMove, PlayerColor, RulesConfig } from './types.js';
export type RoomStatus = 'waiting' | 'playing' | 'finished';
export interface LobbyPlayer {
    id: string;
    name: string;
    avatar: string;
    color: PlayerColor;
    connected: boolean;
    ready: boolean;
    isHost: boolean;
}
export interface RoomInfo {
    code: string;
    hostId: string;
    maxPlayers: 2 | 3 | 4;
    rules: RulesConfig;
    status: RoomStatus;
    players: LobbyPlayer[];
    createdAt: number;
}
export interface RoomChatMessage {
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    timestamp: number;
}
export interface RoomEmojiReaction {
    id: string;
    senderId: string;
    senderName: string;
    emoji: string;
    timestamp: number;
}
export interface CreateRoomPayload {
    playerId: string;
    playerName: string;
    playerAvatar?: string;
    maxPlayers: 2 | 3 | 4;
    rules?: Partial<RulesConfig>;
}
export interface JoinRoomPayload {
    code: string;
    playerId: string;
    playerName: string;
    playerAvatar?: string;
}
export interface ReadyPayload {
    code: string;
    playerId: string;
    ready: boolean;
}
export interface RoomActionPayload {
    code: string;
    playerId: string;
}
export interface MoveTokenPayload {
    code: string;
    playerId: string;
    tokenId: string;
}
export interface ChatPayload {
    code: string;
    playerId: string;
    text: string;
}
export interface EmojiPayload {
    code: string;
    playerId: string;
    emoji: string;
}
export type SocketAck<T> = {
    ok: true;
    data: T;
} | {
    ok: false;
    error: string;
};
export interface RolledBroadcast {
    dice: number;
    rollerColor: PlayerColor;
    legalMoves: LegalMove[];
    forfeitedOnThreeSixes: boolean;
    autoPassed: boolean;
    state: GameState;
    turnDeadlineMs?: number | null;
}
export interface MovedBroadcast {
    tokenId: string;
    moverColor: PlayerColor;
    fromProgress: number;
    toProgress: number;
    capturedTokenIds: string[];
    extraTurn: boolean;
    playerFinished: boolean;
    gameFinished: boolean;
    state: GameState;
    turnDeadlineMs?: number | null;
}
export interface MatchmakingJoinPayload {
    playerId: string;
    playerName: string;
    playerAvatar?: string;
    maxPlayers: 2 | 4;
}
export interface MatchmakingLeavePayload {
    playerId: string;
}
export interface MatchmakingMatchedPayload {
    room: RoomInfo;
    gameState: GameState;
    turnDeadlineMs?: number | null;
}
export interface ClientToServerEvents {
    'room:create': (payload: CreateRoomPayload, ack: (res: SocketAck<{
        room: RoomInfo;
    }>) => void) => void;
    'room:join': (payload: JoinRoomPayload, ack: (res: SocketAck<{
        room: RoomInfo;
        gameState: GameState | null;
    }>) => void) => void;
    'room:ready': (payload: ReadyPayload, ack: (res: SocketAck<{
        room: RoomInfo;
    }>) => void) => void;
    'room:leave': (payload: RoomActionPayload, ack?: (res: SocketAck<{
        left: boolean;
    }>) => void) => void;
    'game:start': (payload: RoomActionPayload, ack: (res: SocketAck<{
        room: RoomInfo;
        gameState: GameState;
    }>) => void) => void;
    'game:roll': (payload: RoomActionPayload, ack: (res: SocketAck<RolledBroadcast>) => void) => void;
    'game:move': (payload: MoveTokenPayload, ack: (res: SocketAck<MovedBroadcast>) => void) => void;
    'room:chat': (payload: ChatPayload, ack?: (res: SocketAck<{
        sent: boolean;
    }>) => void) => void;
    'room:emoji': (payload: EmojiPayload, ack?: (res: SocketAck<{
        sent: boolean;
    }>) => void) => void;
    'game:rematch': (payload: RoomActionPayload, ack?: (res: SocketAck<{
        votes: number;
        required: number;
        started: boolean;
    }>) => void) => void;
    'matchmaking:join': (payload: MatchmakingJoinPayload, ack: (res: SocketAck<{
        queued: boolean;
        position: number;
    }>) => void) => void;
    'matchmaking:leave': (payload: MatchmakingLeavePayload, ack?: (res: SocketAck<{
        left: boolean;
    }>) => void) => void;
}
export interface ServerToClientEvents {
    'room:updated': (room: RoomInfo) => void;
    'game:started': (payload: {
        room: RoomInfo;
        gameState: GameState;
        turnDeadlineMs?: number | null;
    }) => void;
    'game:rolled': (payload: RolledBroadcast) => void;
    'game:moved': (payload: MovedBroadcast) => void;
    'game:state': (payload: {
        gameState: GameState;
        turnDeadlineMs: number | null;
    }) => void;
    'room:chat': (msg: RoomChatMessage) => void;
    'room:emoji': (reaction: RoomEmojiReaction) => void;
    'room:error': (payload: {
        message: string;
    }) => void;
    'rematch:updated': (payload: {
        votes: number;
        required: number;
    }) => void;
    'matchmaking:matched': (payload: MatchmakingMatchedPayload) => void;
}
//# sourceMappingURL=socketTypes.d.ts.map