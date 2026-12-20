import { Router } from 'express';
import { getDb, getSetting, hashSecret, verifySecret } from '../db.js';
import { requireAuth, signToken, type AuthedRequest } from '../authMiddleware.js';
import { FACULTY_PRESETS } from '../data/subjects.js';

export const authRouter = Router();

authRouter.get('/config', async (_req, res) => {
  const requireRoomCode = ((await getSetting('require_room_code')) || 'false') === 'true';
  res.json({ requireRoomCode });
});

authRouter.post('/join', async (req, res) => {
  const displayName = String(req.body?.displayName ?? '').trim();
  const pin = String(req.body?.pin ?? '').trim();
  const roomCode = String(req.body?.roomCode ?? '').trim().toUpperCase();
  const targetFaculty = String(req.body?.targetFaculty ?? 'engineering').trim() || 'engineering';

  if (!displayName || displayName.length < 1 || displayName.length > 40) {
    res.status(400).json({ error: 'กรุณากรอกชื่อ (ความยาว 1–40 ตัวอักษร)' });
    return;
  }
  if (!/^\d{4}$/.test(pin)) {
    res.status(400).json({ error: 'กรุณากรอกรหัส PIN เป็นตัวเลข 4 หลัก (เช่น 1234)' });
    return;
  }

  const requireRoomCode = ((await getSetting('require_room_code')) || 'false') === 'true';
  if (requireRoomCode) {
    const expectedRoomCode = ((await getSetting('room_code')) || 'TCAS69').trim().toUpperCase();
    if (roomCode !== expectedRoomCode) {
      res.status(403).json({
        error: 'รหัสห้องเรียน (Room Code) ไม่ถูกต้อง กรุณาตรวจสอบกับผู้ดูแลระบบ',
      });
      return;
    }
  }

  const username = displayName.toLowerCase();
  const existing = await getDb().get<{
    id: number;
    username: string;
    display_name: string;
    pin_hash: string;
    target_faculty: string;
    created_at: string;
  }>(
    'SELECT id, username, display_name, pin_hash, target_faculty, created_at FROM users WHERE username = ?',
    [username]
  );

  if (existing) {
    if (!verifySecret(pin, existing.pin_hash, `user-${username}`)) {
      res.status(401).json({ error: 'ชื่อนี้มีผู้ใช้แล้ว แต่รหัส PIN 4 หลักไม่ถูกต้อง' });
      return;
    }

    const token = signToken({
      role: 'student',
      userId: existing.id,
      username: existing.username,
      displayName: existing.display_name,
    });

    res.json({
      token,
      isNew: false,
      user: {
        id: existing.id,
        username: existing.username,
        displayName: existing.display_name,
        targetFaculty: existing.target_faculty,
        createdAt: existing.created_at,
      },
    });
    return;
  }

  const now = new Date().toISOString();
  const pinHash = hashSecret(pin, `user-${username}`);
  const validPreset =
    FACULTY_PRESETS.find((f) => f.id === targetFaculty) ?? FACULTY_PRESETS[0];

  const result = await getDb().run(
    'INSERT INTO users (username, display_name, pin_hash, target_faculty, created_at) VALUES (?, ?, ?, ?, ?)',
    [username, displayName, pinHash, validPreset.id, now]
  );

  const newId = result.lastInsertRowid;

  // Seed default target scores for the selected faculty preset
  const targetStatements = Object.entries(validPreset.targets).map(([subject, targetScore]) => ({
    sql: 'INSERT OR IGNORE INTO user_targets (user_id, subject, target_score) VALUES (?, ?, ?)',
    args: [newId, subject, targetScore],
  }));
  if (targetStatements.length > 0) {
    await getDb().execBatch(targetStatements);
  }

  const token = signToken({
    role: 'student',
    userId: newId,
    username,
    displayName,
  });

  res.status(201).json({
    token,
    isNew: true,
    user: {
      id: newId,
      username,
      displayName,
      targetFaculty: validPreset.id,
      createdAt: now,
    },
  });
});

const adminLoginAttempts = new Map<string, { count: number; resetAt: number }>();
const ADMIN_MAX_ATTEMPTS = 5;
const ADMIN_LOCK_WINDOW_MS = 15 * 60 * 1000;

authRouter.post('/admin-login', async (req, res) => {
  const clientIp = String(req.headers['x-forwarded-for'] || req.ip || 'unknown')
    .split(',')[0]
    .trim();
  const now = Date.now();
  const record = adminLoginAttempts.get(clientIp);
  if (record && record.resetAt > now && record.count >= ADMIN_MAX_ATTEMPTS) {
    res.status(429).json({ error: 'ลองกรอกรหัสผ่านผิดหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่' });
    return;
  }

  const password = String(req.body?.password ?? '');
  const storedHash = await getSetting('admin_password_hash');

  if (!storedHash || !verifySecret(password, storedHash, 'tcas-admin')) {
    const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
    adminLoginAttempts.set(clientIp, { count: nextCount, resetAt: now + ADMIN_LOCK_WINDOW_MS });
    res.status(401).json({ error: 'รหัสผ่านไม่ถูกต้อง' });
    return;
  }

  adminLoginAttempts.delete(clientIp);
  const token = signToken({ role: 'admin', displayName: 'Admin' }, 60 * 60 * 24 * 7);
  res.json({ token, role: 'admin' });
});

authRouter.get('/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ auth: req.auth });
});
