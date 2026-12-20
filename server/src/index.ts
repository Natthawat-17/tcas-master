import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase, getSetting } from './db.js';
import { seedExams } from './seed.js';
import { authRouter } from './routes/auth.js';
import { examsRouter } from './routes/exams.js';
import { attemptsRouter } from './routes/attempts.js';
import { analyticsRouter } from './routes/analytics.js';
import { adminRouter } from './routes/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function bootstrap() {
  const db = await initDatabase();
  await seedExams();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, dbMode: db.mode, time: new Date().toISOString() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/exams', examsRouter);
  app.use('/api/attempts', attemptsRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/admin', adminRouter);

  // Serve built React frontend in single-server production mode
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์ กรุณาลองใหม่อีกครั้ง' });
  });

  const PORT = Number(process.env.PORT || 3001);
  const requireRoom = (await getSetting('require_room_code')) === 'true';
  const roomCode = await getSetting('room_code');
  app.listen(PORT, () => {
    console.log(`🚀 TCAS Master API listening on http://localhost:${PORT} (DB: ${db.mode})`);
    console.log(
      `🔑 Auth Mode: ${requireRoom ? `Room Code (${roomCode})` : 'Open Signup (Name + PIN)'} | Admin: /admin`
    );
  });
}

bootstrap().catch((err) => {
  console.error('❌ Failed to start TCAS Master server:', err);
  process.exit(1);
});
