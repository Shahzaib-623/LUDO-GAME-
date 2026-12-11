import mongoose, { Schema } from 'mongoose';
const UserSchema = new Schema({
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
}, { timestamps: true });
export const UserModel = mongoose.models.User ??
    mongoose.model('User', UserSchema);
const MatchSchema = new Schema({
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
}, { timestamps: true });
export const MatchModel = mongoose.models.Match ??
    mongoose.model('Match', MatchSchema);
