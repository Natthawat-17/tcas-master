import { getDb, getSetting, setSetting, type SqlParam } from './db.js';
import { SEED_TGAT_TPAT_EXAMS, type SeedExam } from './data/seedTgatTpat.js';
import { SEED_ALEVEL_SCI_EXAMS } from './data/seedALevelSci.js';
import { SEED_ALEVEL_ARTS_EXAMS } from './data/seedALevelArts.js';
import { SEED_TGAT_TPAT_SET2 } from './data/seedTgatTpatSet2.js';
import { SEED_ALEVEL_SCI_SET2 } from './data/seedALevelSciSet2.js';
import { SEED_ALEVEL_ARTS_SET2 } from './data/seedALevelArtsSet2.js';
import { SEED_VERBAL_DEEP_BANK } from './data/seedVerbalDeepBank.js';
import { buildPreSeededQuantExams } from './data/questionGenerator.js';
import { buildAllOfficialFullMocks } from './data/seedOfficialFullMocks.js';

export const GENERATED_POOL_EXAM_ID = 'generated-practice-pool';
const CURRENT_SEED_VERSION = 'v4-official-12-mocks-54-exams-1001q';

export const OFFICIAL_FULL_MOCKS: SeedExam[] = buildAllOfficialFullMocks();

export const ALL_SEED_EXAMS: SeedExam[] = [
  ...OFFICIAL_FULL_MOCKS,
  ...SEED_TGAT_TPAT_EXAMS,
  ...SEED_TGAT_TPAT_SET2,
  ...SEED_ALEVEL_SCI_EXAMS,
  ...SEED_ALEVEL_SCI_SET2,
  ...SEED_ALEVEL_ARTS_EXAMS,
  ...SEED_ALEVEL_ARTS_SET2,
  ...SEED_VERBAL_DEEP_BANK,
  ...buildPreSeededQuantExams(),
];

export async function seedExams(): Promise<void> {
  const db = getDb();

  // Fast-path: skip seeding if this exact seed version is already present (critical for fast Turso/Render boots)
  const existingVersion = await getSetting('seed_version');
  if (existingVersion === CURRENT_SEED_VERSION) {
    return;
  }

  const now = new Date().toISOString();
  const statements: Array<{ sql: string; args: SqlParam[] }> = [
    {
      sql: `INSERT OR IGNORE INTO exams (id, subject, category, title, year, duration_min, description, is_published, created_at)
            VALUES (?, 'TGAT2', 'TGAT', 'Endless Generated Practice Pool', '2569', 60, 'System pool for on-demand generated practice questions', 0, ?)`,
      args: [GENERATED_POOL_EXAM_ID, now],
    },
  ];

  for (const exam of ALL_SEED_EXAMS) {
    statements.push({
      sql: `INSERT OR IGNORE INTO exams (id, subject, category, title, year, duration_min, description, is_published, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      args: [
        exam.id,
        exam.subject,
        exam.category,
        exam.title,
        exam.year,
        exam.durationMin,
        exam.description,
        now,
      ],
    });

    for (const q of exam.questions) {
      statements.push({
        sql: `INSERT OR IGNORE INTO questions (
          id, exam_id, order_index, subject, topic, subtopic, difficulty, question_type,
          passage, content_md, image_url, choices_json, correct_answer, explanation_md,
          hint, expected_time_sec, points
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          q.id,
          exam.id,
          q.orderIndex,
          exam.subject,
          q.topic,
          q.subtopic,
          q.difficulty,
          q.questionType,
          q.passage ?? '',
          q.contentMd,
          q.imageUrl ?? '',
          JSON.stringify(q.choices ?? []),
          q.correctAnswer,
          q.explanationMd,
          q.hint,
          q.expectedTimeSec,
          q.points,
        ],
      });
    }
  }

  // Execute in chunks of 100 statements for blazing-fast cloud Turso & SQLite transactions
  const CHUNK_SIZE = 100;
  for (let i = 0; i < statements.length; i += CHUNK_SIZE) {
    await db.execBatch(statements.slice(i, i + CHUNK_SIZE));
  }

  await setSetting('seed_version', CURRENT_SEED_VERSION);
}
