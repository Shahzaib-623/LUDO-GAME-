import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { MatchModel, UserModel, type MatchPlayerEntry, type UserStatsDoc } from './models.js';

export interface StoredUser {
  id: string;
  username: string;
  passwordHash: string | null;
  avatar: string;
  isGuest: boolean;
  stats: UserStatsDoc;
  createdAt: string;
}

export interface StoredMatch {
  id: string;
  roomCode: string;
  mode: 'online' | 'ai' | 'local';
  players: MatchPlayerEntry[];
  winnerName: string;
  winnerColor: string;
  totalTurns: number;
  durationSeconds: number;
  createdAt: string;
}

export interface RecordMatchInput {
  roomCode: string;
  mode: 'online' | 'ai' | 'local';
  players: MatchPlayerEntry[];
  winnerName: string;
  winnerColor: string;
  totalTurns: number;
  durationSeconds: number;
}

class DataStore {
  private useMongo = false;
  private readonly memUsers = new Map<string, StoredUser>();
  private readonly memMatches: StoredMatch[] = [];

  async connect(uri?: string): Promise<boolean> {
    if (!uri || uri.includes('<username>') || uri.includes('<password>')) {
      console.info('[db] MONGODB_URI not configured; using in-memory persistence');
      this.useMongo = false;
      return false;
    }

    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      this.useMongo = true;
      console.info('[db] connected to MongoDB');
      return true;
    } catch (err) {
      console.warn('[db] MongoDB connection failed, falling back to in-memory store:', err);
      this.useMongo = false;
      return false;
    }
  }

  async findUserByUsername(username: string): Promise<StoredUser | null> {
    const normalized = username.trim();
    if (this.useMongo) {
      const doc = await UserModel.findOne({ username: normalized }).lean();
      if (!doc) return null;
      return {
        id: String(doc._id),
        username: doc.username,
        passwordHash: doc.passwordHash ?? null,
        avatar: doc.avatar,
        isGuest: doc.isGuest,
        stats: { ...doc.stats },
        createdAt: new Date(doc.createdAt).toISOString(),
      };
    }

    for (const u of this.memUsers.values()) {
      if (u.username.toLowerCase() === normalized.toLowerCase()) {
        return { ...u, stats: { ...u.stats } };
      }
    }
    return null;
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    if (this.useMongo) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: String(doc._id),
        username: doc.username,
        passwordHash: doc.passwordHash ?? null,
        avatar: doc.avatar,
        isGuest: doc.isGuest,
        stats: { ...doc.stats },
        createdAt: new Date(doc.createdAt).toISOString(),
      };
    }

    const found = this.memUsers.get(id);
    return found ? { ...found, stats: { ...found.stats } } : null;
  }

  async createUser(input: {
    username: string;
    passwordHash: string | null;
    avatar: string;
    isGuest: boolean;
  }): Promise<StoredUser> {
    if (this.useMongo) {
      const doc = await UserModel.create({
        username: input.username.trim(),
        passwordHash: input.passwordHash,
        avatar: input.avatar,
        isGuest: input.isGuest,
      });
      return {
        id: String(doc._id),
        username: doc.username,
        passwordHash: doc.passwordHash ?? null,
        avatar: doc.avatar,
        isGuest: doc.isGuest,
        stats: { ...doc.stats },
        createdAt: new Date(doc.createdAt).toISOString(),
      };
    }

    const user: StoredUser = {
      id: randomUUID(),
      username: input.username.trim(),
      passwordHash: input.passwordHash,
      avatar: input.avatar,
      isGuest: input.isGuest,
      stats: { gamesPlayed: 0, wins: 0, losses: 0, captures: 0 },
      createdAt: new Date().toISOString(),
    };
    this.memUsers.set(user.id, user);
    return { ...user, stats: { ...user.stats } };
  }

  async recordFinishedMatch(input: RecordMatchInput): Promise<StoredMatch> {
    let saved: StoredMatch;
    if (this.useMongo) {
      const doc = await MatchModel.create(input);
      saved = {
        id: String(doc._id),
        roomCode: doc.roomCode,
        mode: doc.mode,
        players: doc.players,
        winnerName: doc.winnerName,
        winnerColor: doc.winnerColor,
        totalTurns: doc.totalTurns,
        durationSeconds: doc.durationSeconds,
        createdAt: new Date(doc.createdAt).toISOString(),
      };
    } else {
      saved = {
        id: randomUUID(),
        ...input,
        createdAt: new Date().toISOString(),
      };
      this.memMatches.unshift(saved);
      if (this.memMatches.length > 200) {
        this.memMatches.length = 200;
      }
    }

    // Update user stats for human players matching registered/guest accounts
    for (const p of input.players) {
      if (p.isAI) continue;
      const isWin = p.rank === 1;
      await this.incrementUserStats(p.playerId, p.name, {
        gamesPlayed: 1,
        wins: isWin ? 1 : 0,
        losses: isWin ? 0 : 1,
        captures: p.captures,
      });
    }

    return saved;
  }

  private async incrementUserStats(
    playerId: string,
    playerName: string,
    delta: UserStatsDoc,
  ): Promise<void> {
    if (this.useMongo) {
      const filter = mongoose.isValidObjectId(playerId)
        ? { _id: playerId }
        : { username: playerName };
      await UserModel.updateOne(filter, {
        $inc: {
          'stats.gamesPlayed': delta.gamesPlayed,
          'stats.wins': delta.wins,
          'stats.losses': delta.losses,
          'stats.captures': delta.captures,
        },
      });
      return;
    }

    const byId = this.memUsers.get(playerId);
    const target =
      byId ??
      Array.from(this.memUsers.values()).find(
        (u) => u.username.toLowerCase() === playerName.toLowerCase(),
      );
    if (target) {
      target.stats.gamesPlayed += delta.gamesPlayed;
      target.stats.wins += delta.wins;
      target.stats.losses += delta.losses;
      target.stats.captures += delta.captures;
    }
  }

  async getLeaderboard(limit = 25): Promise<
    Array<{
      id: string;
      username: string;
      avatar: string;
      isGuest: boolean;
      stats: UserStatsDoc;
    }>
  > {
    if (this.useMongo) {
      const docs = await UserModel.find({})
        .sort({ 'stats.wins': -1, 'stats.captures': -1, 'stats.gamesPlayed': 1 })
        .limit(limit)
        .lean();
      return docs.map((d) => ({
        id: String(d._id),
        username: d.username,
        avatar: d.avatar,
        isGuest: d.isGuest,
        stats: { ...d.stats },
      }));
    }

    return Array.from(this.memUsers.values())
      .sort((a, b) => {
        if (b.stats.wins !== a.stats.wins) return b.stats.wins - a.stats.wins;
        if (b.stats.captures !== a.stats.captures) return b.stats.captures - a.stats.captures;
        return a.stats.gamesPlayed - b.stats.gamesPlayed;
      })
      .slice(0, limit)
      .map((u) => ({
        id: u.id,
        username: u.username,
        avatar: u.avatar,
        isGuest: u.isGuest,
        stats: { ...u.stats },
      }));
  }

  async getMatchHistory(limit = 30, playerName?: string): Promise<StoredMatch[]> {
    if (this.useMongo) {
      const query = playerName ? { 'players.name': playerName } : {};
      const docs = await MatchModel.find(query).sort({ createdAt: -1 }).limit(limit).lean();
      return docs.map((d) => ({
        id: String(d._id),
        roomCode: d.roomCode,
        mode: d.mode,
        players: d.players,
        winnerName: d.winnerName,
        winnerColor: d.winnerColor,
        totalTurns: d.totalTurns,
        durationSeconds: d.durationSeconds,
        createdAt: new Date(d.createdAt).toISOString(),
      }));
    }

    const filtered = playerName
      ? this.memMatches.filter((m) =>
          m.players.some((p) => p.name.toLowerCase() === playerName.toLowerCase()),
        )
      : this.memMatches;
    return filtered.slice(0, limit);
  }
}

export const dataStore = new DataStore();
