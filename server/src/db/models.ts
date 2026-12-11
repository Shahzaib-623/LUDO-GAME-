import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface UserStatsDoc {
  gamesPlayed: number;
  wins: number;
  losses: number;
  captures: number;
}

export interface UserDoc extends Document {
  username: string;
  passwordHash: string | null;
  avatar: string;
  isGuest: boolean;
  stats: UserStatsDoc;
  createdAt: Date;
}

const UserSchema = new Schema<UserDoc>(
  {
    username: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, default: null },
    avatar: { type: String, default: '👑' },
    isGuest: { type: Boolean, default: false },
    stats: {
      gamesPlayed: { type: Number, default: 0 },
      wins: { type: Number, default: 0 },
      losses: { type: Number, default: 0 },
      captures: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
);

export const UserModel: Model<UserDoc> =
  (mongoose.models.User as Model<UserDoc> | undefined) ??
  mongoose.model<UserDoc>('User', UserSchema);

export interface MatchPlayerEntry {
  playerId: string;
  name: string;
  color: string;
  rank: number;
  captures: number;
  isAI: boolean;
}

export interface MatchDoc extends Document {
  roomCode: string;
  mode: 'online' | 'ai' | 'local';
  players: MatchPlayerEntry[];
  winnerName: string;
  winnerColor: string;
  totalTurns: number;
  durationSeconds: number;
  createdAt: Date;
}

const MatchSchema = new Schema<MatchDoc>(
  {
    roomCode: { type: String, required: true },
    mode: { type: String, enum: ['online', 'ai', 'local'], required: true },
    players: [
      {
        playerId: { type: String, required: true },
        name: { type: String, required: true },
        color: { type: String, required: true },
        rank: { type: Number, required: true },
        captures: { type: Number, default: 0 },
        isAI: { type: Boolean, default: false },
      },
    ],
    winnerName: { type: String, required: true },
    winnerColor: { type: String, required: true },
    totalTurns: { type: Number, required: true },
    durationSeconds: { type: Number, required: true },
  },
  { timestamps: true },
);

export const MatchModel: Model<MatchDoc> =
  (mongoose.models.Match as Model<MatchDoc> | undefined) ??
  mongoose.model<MatchDoc>('Match', MatchSchema);
