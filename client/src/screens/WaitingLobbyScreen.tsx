import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Play, Send } from 'lucide-react';
import type { RoomChatMessage, RoomInfo } from '@ludo/shared';
import { soundManager } from '../audio/soundManager';
import { useSettings } from '../context/SettingsContext';
import { getOnlinePlayerId, getSocket } from '../services/socketClient';
import { COLOR_THEMES } from '../utils/colors';

export function WaitingLobbyScreen() {
  const { code = '' } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { settings } = useSettings();
  const playerId = getOnlinePlayerId();

  const initialRoom = (location.state as { room?: RoomInfo } | null)?.room ?? null;
  const [room, setRoom] = useState<RoomInfo | null>(initialRoom);
  const [copiedMsg, setCopiedMsg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<RoomChatMessage[]>([]);
  const [chatText, setChatText] = useState('');

  useEffect(() => {
    const socket = getSocket();
    const normalized = code.trim().toUpperCase();

    if (!initialRoom && normalized) {
      socket.emit(
        'room:join',
        {
          code: normalized,
          playerId,
          playerName: settings.playerName || 'Player',
          playerAvatar: settings.playerAvatar,
        },
        (res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setRoom(res.data.room);
          if (res.data.gameState && res.data.room.status === 'playing') {
            navigate(`/online/${res.data.room.code}`, {
              state: { room: res.data.room, gameState: res.data.gameState },
            });
          }
        },
      );
    }

    const onRoomUpdated = (updated: RoomInfo) => {
      if (updated.code === normalized) setRoom(updated);
    };
    const onGameStarted = (payload: { room: RoomInfo; gameState: unknown }) => {
      if (payload.room.code === normalized) {
        navigate(`/online/${payload.room.code}`, { state: payload });
      }
    };
    const onChat = (msg: RoomChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-30), msg]);
    };

    socket.on('room:updated', onRoomUpdated);
    socket.on('game:started', onGameStarted);
    socket.on('room:chat', onChat);

    return () => {
      socket.off('room:updated', onRoomUpdated);
      socket.off('game:started', onGameStarted);
      socket.off('room:chat', onChat);
    };
  }, [code, initialRoom, navigate, playerId, settings.playerAvatar, settings.playerName]);

  const shareUrl = `${window.location.origin}/join/${room?.code ?? code}`;

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedMsg('Link copied');
      soundManager.play('uiClick');
      window.setTimeout(() => setCopiedMsg(''), 2000);
    } catch {
      setCopiedMsg('Copy blocked — share the code');
    }
  };

  const me = room?.players.find((p) => p.id === playerId);
  const isHost = room?.hostId === playerId;
  const canStart =
    Boolean(isHost) &&
    (room?.players.length ?? 0) >= 2 &&
    Boolean(room?.players.every((p) => p.isHost || p.ready));

  const toggleReady = () => {
    if (!room || !me || isHost) return;
    soundManager.play('uiClick');
    getSocket().emit('room:ready', { code: room.code, playerId, ready: !me.ready }, (res) => {
      if (!res.ok) setError(res.error);
    });
  };

  const handleStart = () => {
    if (!room || !isHost) return;
    soundManager.play('uiClick');
    setError(null);
    getSocket().emit('game:start', { code: room.code, playerId }, (res) => {
      if (!res.ok) setError(res.error);
    });
  };

  const handleLeave = () => {
    if (room) getSocket().emit('room:leave', { code: room.code, playerId });
    navigate('/menu');
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!room || !chatText.trim()) return;
    getSocket().emit('room:chat', { code: room.code, playerId, text: chatText.trim() });
    setChatText('');
  };

  const emptySlots = Math.max(0, (room?.maxPlayers ?? 4) - (room?.players.length ?? 0));

  return (
    <main className="min-h-screen max-w-[960px] mx-auto p-4 sm:p-6 flex flex-col justify-center">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Room Code & Chat Card */}
        <div className="arena-card p-5 space-y-4">
          <div>
            <h2 className="text-2xl font-bold">Room code</h2>
            <div className="text-4xl font-bold tracking-[8px] text-[#ffc233] mt-1">
              {room?.code ?? code}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void copyShareLink()}
              className="arena-btn px-5 cursor-pointer"
            >
              Copy invite link
            </button>
            {copiedMsg && (
              <span role="status" className="text-sm text-[var(--mute)]">
                {copiedMsg}
              </span>
            )}
          </div>

          <p className="text-sm text-[var(--mute)]">
            Friends can enter the code on the Join screen or open your link. The game starts when
            everyone is ready and the host presses Start.
          </p>

          <div className="pt-2 border-t border-[var(--line)] space-y-2">
            <div className="h-28 overflow-y-auto space-y-1 text-sm">
              {chatMessages.length === 0 ? (
                <p className="text-[var(--mute)]">Say hi in lobby chat.</p>
              ) : (
                chatMessages.map((m) => (
                  <div key={m.id}>
                    <span className="font-bold text-[#ffc233]">{m.senderName}: </span>
                    <span>{m.text}</span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={sendChat} className="flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Type a message"
                maxLength={200}
                className="flex-1 min-h-[44px] rounded-[14px] bg-[var(--card2)] border-2 border-[var(--line)] px-3 text-sm"
              />
              <button type="submit" aria-label="Send" className="arena-btn px-4 cursor-pointer">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Players Card */}
        <div className="arena-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h2 className="text-2xl font-bold">
              Players ({room?.players.length ?? 0} of {room?.maxPlayers ?? 4})
            </h2>

            {room?.players.map((p) => {
              const theme = COLOR_THEMES[p.color];
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-3 p-3 rounded-[14px] bg-[var(--card2)] border border-[var(--line)]"
                >
                  <span
                    style={{ backgroundColor: theme.hex }}
                    className="w-11 h-11 rounded-full grid place-items-center font-bold text-[#14183a] text-lg shrink-0"
                  >
                    {p.avatar}
                  </span>
                  <div className="grow min-w-0">
                    <div className="font-bold truncate">
                      {p.name}
                      {p.isHost ? ' (host)' : ''}
                    </div>
                    <div className="text-xs text-[var(--mute)] flex items-center gap-1.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          p.connected ? 'bg-[#1fcf8f]' : 'bg-[#ffc233]'
                        }`}
                      />
                      {p.connected ? 'Connected' : 'Reconnecting'}
                    </div>
                  </div>
                  <span
                    aria-pressed={p.ready}
                    className="arena-opt px-3 min-h-[34px] text-xs grid place-items-center"
                  >
                    {p.ready ? '✓ Ready' : 'Waiting'}
                  </span>
                </div>
              );
            })}

            {Array.from({ length: emptySlots }, (_, idx) => (
              <div
                key={`empty-${idx}`}
                className="flex items-center gap-3 p-3 rounded-[14px] bg-[var(--card2)] border border-dashed border-[var(--line)]"
              >
                <span className="w-11 h-11 rounded-full bg-[#323d78]" />
                <span className="text-[var(--mute)] text-sm">Waiting for a player</span>
              </div>
            ))}
          </div>

          {error && (
            <div className="rounded-xl bg-[#ff4d6d]/15 border border-[#ff4d6d]/50 p-3 text-sm text-[#ff8fa3]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={handleLeave} className="arena-btn px-5 cursor-pointer">
              Leave room
            </button>
            {isHost ? (
              <button
                type="button"
                onClick={handleStart}
                disabled={!canStart}
                className="arena-btn-primary px-6 flex items-center gap-2 disabled:opacity-45 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" /> Start game
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleReady}
                className="arena-btn-primary px-6 cursor-pointer"
              >
                {me?.ready ? 'Cancel ready' : 'Ready up'}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
