export interface QueueEntry {
  playerId: string;
  playerName: string;
  playerAvatar: string;
  socketId: string;
  maxPlayers: 2 | 4;
  joinedAt: number;
}

export class MatchmakingQueue {
  private readonly queues: Record<2 | 4, QueueEntry[]> = {
    2: [],
    4: [],
  };

  enqueue(entry: QueueEntry): {
    matched: QueueEntry[] | null;
    position: number;
  } {
    this.removeByPlayerId(entry.playerId);
    const bucket = this.queues[entry.maxPlayers];
    bucket.push(entry);

    if (bucket.length >= entry.maxPlayers) {
      const matched = bucket.splice(0, entry.maxPlayers);
      return { matched, position: 0 };
    }

    return { matched: null, position: bucket.length };
  }

  removeByPlayerId(playerId: string): boolean {
    let removed = false;
    for (const size of [2, 4] as const) {
      const before = this.queues[size].length;
      this.queues[size] = this.queues[size].filter((e) => e.playerId !== playerId);
      if (this.queues[size].length !== before) removed = true;
    }
    return removed;
  }

  removeBySocketId(socketId: string): boolean {
    let removed = false;
    for (const size of [2, 4] as const) {
      const before = this.queues[size].length;
      this.queues[size] = this.queues[size].filter((e) => e.socketId !== socketId);
      if (this.queues[size].length !== before) removed = true;
    }
    return removed;
  }
}
