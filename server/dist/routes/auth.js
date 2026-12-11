import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { dataStore } from '../db/dataStore.js';
const RegisterSchema = z.object({
    username: z.string().trim().min(3).max(20),
    password: z.string().min(6).max(64),
    avatar: z.string().max(8).optional(),
});
const LoginSchema = z.object({
    username: z.string().trim().min(1).max(20),
    password: z.string().min(1).max(64),
});
const GuestSchema = z.object({
    username: z.string().trim().min(2).max(20).optional(),
    avatar: z.string().max(8).optional(),
});
function getJwtSecret() {
    return process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16
        ? process.env.JWT_SECRET
        : 'dev-ludo-jwt-secret-change-in-prod';
}
function signToken(userId) {
    return jwt.sign({ sub: userId }, getJwtSecret(), { expiresIn: '7d' });
}
function publicUser(user) {
    return {
        id: user.id,
        username: user.username,
        avatar: user.avatar,
        isGuest: user.isGuest,
        stats: user.stats,
    };
}
export function createAuthRouter() {
    const router = Router();
    router.post('/register', async (req, res) => {
        const parsed = RegisterSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: 'Username (3-20 chars) and password (6+ chars) required' });
            return;
        }
        const existing = await dataStore.findUserByUsername(parsed.data.username);
        if (existing) {
            res.status(409).json({ error: 'Username already taken' });
            return;
        }
        const passwordHash = await bcrypt.hash(parsed.data.password, 10);
        const user = await dataStore.createUser({
            username: parsed.data.username,
            passwordHash,
            avatar: parsed.data.avatar ?? '👑',
            isGuest: false,
        });
        res.status(201).json({
            token: signToken(user.id),
            user: publicUser(user),
        });
    });
    router.post('/login', async (req, res) => {
        const parsed = LoginSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: 'Username and password required' });
            return;
        }
        const user = await dataStore.findUserByUsername(parsed.data.username);
        if (!user || !user.passwordHash) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }
        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }
        res.json({
            token: signToken(user.id),
            user: publicUser(user),
        });
    });
    router.post('/guest', async (req, res) => {
        const parsed = GuestSchema.safeParse(req.body ?? {});
        const suffix = Math.floor(1000 + Math.random() * 9000);
        const baseName = parsed.success && parsed.data.username ? parsed.data.username : `Guest_${suffix}`;
        const existing = await dataStore.findUserByUsername(baseName);
        const finalName = existing ? `${baseName}_${suffix}` : baseName;
        const user = await dataStore.createUser({
            username: finalName,
            passwordHash: null,
            avatar: parsed.success && parsed.data.avatar ? parsed.data.avatar : '🎲',
            isGuest: true,
        });
        res.status(201).json({
            token: signToken(user.id),
            user: publicUser(user),
        });
    });
    router.get('/me', async (req, res) => {
        const header = req.headers.authorization;
        if (!header?.startsWith('Bearer ')) {
            res.status(401).json({ error: 'Missing token' });
            return;
        }
        try {
            const payload = jwt.verify(header.slice(7), getJwtSecret());
            const user = await dataStore.findUserById(payload.sub);
            if (!user) {
                res.status(401).json({ error: 'User not found' });
                return;
            }
            res.json({ user: publicUser(user) });
        }
        catch {
            res.status(401).json({ error: 'Invalid or expired token' });
        }
    });
    return router;
}
