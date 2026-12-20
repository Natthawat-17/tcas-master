import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, type Client, type InValue } from '@libsql/client/web';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export type SqlParam = string | number | null | Uint8Array;

export interface AsyncDb {
  mode: 'turso' | 'sqlite';
  get<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  run(sql: string, params?: SqlParam[]): Promise<{ lastInsertRowid: number; changes: number }>;
  execBatch(statements: Array<{ sql: string; args?: SqlParam[] }>): Promise<void>;
}

let activeDb: AsyncDb | null = null;

function rowToPlain<T>(row: Record<string, unknown>): T {
  const obj: Record<string, unknown> = {};
  for (const key of Object.keys(row)) {
    const val = row[key];
    obj[key] = typeof val === 'bigint' ? Number(val) : val;
  }
  return obj as T;
}

function createTursoAdapter(client: Client): AsyncDb {
  return {
    mode: 'turso',
    async get<T>(sql: string, params: SqlParam[] = []): Promise<T | undefined> {
      const res = await client.execute({ sql, args: params as InValue[] });
      if (!res.rows.length) return undefined;
      return rowToPlain<T>(res.rows[0] as unknown as Record<string, unknown>);
    },
    async all<T>(sql: string, params: SqlParam[] = []): Promise<T[]> {
      const res = await client.execute({ sql, args: params as InValue[] });
      return res.rows.map((r) => rowToPlain<T>(r as unknown as Record<string, unknown>));
    },
    async run(sql: string, params: SqlParam[] = []) {
      const res = await client.execute({ sql, args: params as InValue[] });
      return {
        lastInsertRowid: Number(res.lastInsertRowid ?? 0),
        changes: res.rowsAffected,
      };
    },
    async execBatch(statements) {
      await client.batch(
        statements.map((s) => ({
          sql: s.sql,
          args: (s.args ?? []) as InValue[],
        })),
        'write'
      );
    },
  };
}

async function createLocalSqliteAdapter(): Promise<AsyncDb> {
  const { DatabaseSync } = await import('node:sqlite');
  const dataDir = path.resolve(__dirname, '../data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = process.env.DB_PATH || path.join(dataDir, 'tcas.db');
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec('PRAGMA journal_mode = WAL;');

  return {
    mode: 'sqlite',
    async get<T>(sql: string, params: SqlParam[] = []): Promise<T | undefined> {
      const row = sqlite.prepare(sql).get(...params) as Record<string, unknown> | undefined;
      return row ? rowToPlain<T>(row) : undefined;
    },
    async all<T>(sql: string, params: SqlParam[] = []): Promise<T[]> {
      const rows = sqlite.prepare(sql).all(...params) as Record<string, unknown>[];
      return rows.map((r) => rowToPlain<T>(r));
    },
    async run(sql: string, params: SqlParam[] = []) {
      const res = sqlite.prepare(sql).run(...params);
      return {
        lastInsertRowid: Number(res.lastInsertRowid ?? 0),
        changes: Number(res.changes ?? 0),
      };
    },
    async execBatch(statements) {
      sqlite.exec('BEGIN');
      try {
        for (const st of statements) {
          sqlite.prepare(st.sql).run(...(st.args ?? []));
        }
        sqlite.exec('COMMIT');
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

export function getDb(): AsyncDb {
  if (!activeDb) {
    throw new Error('Database has not been initialized. Call initDatabase() first.');
  }
  return activeDb;
}

export function hashSecret(secret: string, salt = 'tcas-master-v1'): string {
  return crypto.scryptSync(secret, salt, 32).toString('hex');
}

export function verifySecret(secret: string, hash: string, salt = 'tcas-master-v1'): boolean {
  const computed = Buffer.from(hashSecret(secret, salt), 'hex');
  const stored = Buffer.from(hash, 'hex');
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

export async function initDatabase(): Promise<AsyncDb> {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (tursoUrl) {
    const client = createClient({
      url: tursoUrl,
      authToken: tursoToken || undefined,
    });
    activeDb = createTursoAdapter(client);
  } else {
    activeDb = await createLocalSqliteAdapter();
  }

  const db = activeDb;
  await db.execBatch([
    {
      sql: `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        pin_hash TEXT NOT NULL,
        target_faculty TEXT NOT NULL DEFAULT 'engineering',
        created_at TEXT NOT NULL
      )`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS exams (
        id TEXT PRIMARY KEY,
        subject TEXT NOT NULL,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        year TEXT NOT NULL DEFAULT '2568',
        duration_min INTEGER NOT NULL DEFAULT 60,
        description TEXT NOT NULL DEFAULT '',
        is_published INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      )`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        exam_id TEXT NOT NULL,
        order_index INTEGER NOT NULL DEFAULT 1,
        subject TEXT NOT NULL,
        topic TEXT NOT NULL,
        subtopic TEXT NOT NULL DEFAULT '',
        difficulty TEXT NOT NULL DEFAULT 'medium',
        question_type TEXT NOT NULL DEFAULT 'mcq',
        passage TEXT NOT NULL DEFAULT '',
        content_md TEXT NOT NULL,
        image_url TEXT NOT NULL DEFAULT '',
        choices_json TEXT NOT NULL DEFAULT '[]',
        correct_answer TEXT NOT NULL,
        explanation_md TEXT NOT NULL DEFAULT '',
        hint TEXT NOT NULL DEFAULT '',
        expected_time_sec INTEGER NOT NULL DEFAULT 90,
        points REAL NOT NULL DEFAULT 1,
        FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
      )`,
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_id, order_index ASC)`,
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_questions_subject_topic ON questions(subject, topic)`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS exam_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        exam_id TEXT,
        mode TEXT NOT NULL DEFAULT 'mock',
        subject TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL,
        total_questions INTEGER NOT NULL DEFAULT 0,
        correct_count INTEGER NOT NULL DEFAULT 0,
        score REAL NOT NULL DEFAULT 0,
        max_score REAL NOT NULL DEFAULT 0,
        duration_sec INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'submitted',
        started_at TEXT NOT NULL,
        submitted_at TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE SET NULL
      )`,
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_attempts_user ON exam_attempts(user_id, submitted_at DESC)`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS attempt_answers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        attempt_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        question_id TEXT NOT NULL,
        selected_answer TEXT NOT NULL DEFAULT '',
        is_correct INTEGER NOT NULL DEFAULT 0,
        time_spent_sec INTEGER NOT NULL DEFAULT 0,
        is_flagged INTEGER NOT NULL DEFAULT 0,
        answered_at TEXT NOT NULL,
        FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
      )`,
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_answers_user_q ON attempt_answers(user_id, question_id, answered_at DESC)`,
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_answers_attempt ON attempt_answers(attempt_id)`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS user_targets (
        user_id INTEGER NOT NULL,
        subject TEXT NOT NULL,
        target_score REAL NOT NULL DEFAULT 70,
        PRIMARY KEY (user_id, subject),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS user_bookmarks (
        user_id INTEGER NOT NULL,
        question_id TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        PRIMARY KEY (user_id, question_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
      )`,
    },
  ]);

  const defaultRequireRoom =
    (process.env.REQUIRE_ROOM_CODE || 'false').trim().toLowerCase() === 'true' ? 'true' : 'false';
  const defaultRoomCode = (process.env.ROOM_CODE || 'TCAS69').trim().toUpperCase();
  const defaultAdminPassword = process.env.ADMIN_PASSWORD || 'admin1234';

  await db.execBatch([
    {
      sql: 'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
      args: ['require_room_code', defaultRequireRoom],
    },
    {
      sql: 'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
      args: ['room_code', defaultRoomCode],
    },
    {
      sql: 'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
      args: ['admin_password_hash', hashSecret(defaultAdminPassword, 'tcas-admin')],
    },
  ]);

  return db;
}

export async function getSetting(key: string): Promise<string | null> {
  const row = await getDb().get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [
    key,
  ]);
  return row ? row.value : null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await getDb().run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value]
  );
}
