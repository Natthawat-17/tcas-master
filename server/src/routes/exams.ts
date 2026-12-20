import { Router } from 'express';
import { getDb } from '../db.js';
import { requireStudent, type AuthedRequest } from '../authMiddleware.js';
import { FACULTY_PRESETS, SUBJECTS, SUBJECT_MAP } from '../data/subjects.js';
import {
  generateDynamicQuestions,
  getGeneratorTopics,
} from '../data/questionGenerator.js';
import { GENERATED_POOL_EXAM_ID } from '../seed.js';
import type { QuestionChoice } from '../types.js';

export const examsRouter = Router();

interface RawQuestionRow {
  id: string;
  exam_id: string;
  order_index: number;
  subject: string;
  topic: string;
  subtopic: string;
  difficulty: string;
  question_type: string;
  passage: string;
  content_md: string;
  image_url: string;
  choices_json: string;
  correct_answer: string;
  explanation_md: string;
  hint: string;
  expected_time_sec: number;
  points: number;
}

function parseChoices(raw: string): QuestionChoice[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function normalizeAnswer(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return '';
  // Numeric equivalence check (e.g., 14.0 === 14, 0.50 === 0.5)
  if (/^[+-]?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return String(num);
  }
  return trimmed.toLowerCase();
}

examsRouter.get('/meta', async (_req, res) => {
  const topicRows = await getDb().all<{ subject: string; topic: string; count: number }>(
    `SELECT q.subject, q.topic, COUNT(DISTINCT q.content_md) as count
     FROM questions q
     INNER JOIN exams e ON q.exam_id = e.id
     WHERE e.is_published = 1
     GROUP BY q.subject, q.topic
     ORDER BY q.subject ASC, count DESC, q.topic ASC`
  );

  const topicsBySubject: Record<string, Array<{ topic: string; count: number }>> = {};
  for (const r of topicRows) {
    if (!topicsBySubject[r.subject]) topicsBySubject[r.subject] = [];
    topicsBySubject[r.subject].push({ topic: r.topic, count: r.count });
  }

  res.json({
    subjects: SUBJECTS,
    facultyPresets: FACULTY_PRESETS,
    topicsBySubject,
    generatorTopics: getGeneratorTopics(),
  });
});

examsRouter.get('/', requireStudent, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId!;

  const [examRows, questionStats, attemptRows] = await Promise.all([
    getDb().all<{
      id: string;
      subject: string;
      category: string;
      title: string;
      year: string;
      duration_min: number;
      description: string;
      is_published: number;
      created_at: string;
    }>(
      `SELECT id, subject, category, title, year, duration_min, description, is_published, created_at
       FROM exams
       WHERE is_published = 1
       ORDER BY category DESC, subject ASC, year DESC, title ASC`
    ),
    getDb().all<{ exam_id: string; topic: string; cnt: number }>(
      `SELECT exam_id, topic, COUNT(*) as cnt
       FROM questions
       GROUP BY exam_id, topic`
    ),
    getDb().all<{
      exam_id: string;
      score: number;
      max_score: number;
      correct_count: number;
      total_questions: number;
      submitted_at: string;
    }>(
      `SELECT exam_id, score, max_score, correct_count, total_questions, submitted_at
       FROM exam_attempts
       WHERE user_id = ? AND exam_id IS NOT NULL AND status = 'submitted'
       ORDER BY submitted_at DESC`,
      [userId]
    ),
  ]);

  const topicsByExam = new Map<string, string[]>();
  const countByExam = new Map<string, number>();
  for (const row of questionStats) {
    countByExam.set(row.exam_id, (countByExam.get(row.exam_id) ?? 0) + row.cnt);
    const list = topicsByExam.get(row.exam_id) ?? [];
    if (!list.includes(row.topic)) list.push(row.topic);
    topicsByExam.set(row.exam_id, list);
  }

  const progressByExam = new Map<
    string,
    { attempts: number; bestPct: number; latestPct: number; lastAttemptAt: string }
  >();
  for (const a of attemptRows) {
    const pct = a.max_score > 0 ? Math.round((a.score / a.max_score) * 100) : 0;
    const prev = progressByExam.get(a.exam_id);
    if (!prev) {
      progressByExam.set(a.exam_id, {
        attempts: 1,
        bestPct: pct,
        latestPct: pct,
        lastAttemptAt: a.submitted_at,
      });
    } else {
      prev.attempts += 1;
      prev.bestPct = Math.max(prev.bestPct, pct);
    }
  }

  const exams = examRows.map((e) => {
    const meta = SUBJECT_MAP.get(e.subject);
    const progress = progressByExam.get(e.id) ?? {
      attempts: 0,
      bestPct: 0,
      latestPct: 0,
      lastAttemptAt: '',
    };
    return {
      id: e.id,
      subject: e.subject,
      subjectName: meta?.name ?? e.subject,
      shortName: meta?.shortName ?? e.subject,
      color: meta?.color ?? '#6366f1',
      track: meta?.track ?? 'core',
      category: e.category,
      title: e.title,
      year: e.year,
      durationMin: e.duration_min,
      description: e.description,
      questionCount: countByExam.get(e.id) ?? 0,
      topics: topicsByExam.get(e.id) ?? [],
      progress,
    };
  });

  res.json({ exams });
});

examsRouter.get('/drill/questions', requireStudent, async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId!;
  const subject = String(req.query.subject ?? '').trim();
  const topic = String(req.query.topic ?? '').trim();
  const difficulty = String(req.query.difficulty ?? '').trim();
  const onlyWrong = String(req.query.onlyWrong ?? '') === 'true';
  const limit = Math.min(Math.max(Number(req.query.limit || 10), 1), 50);

  let rows: RawQuestionRow[];

  if (onlyWrong) {
    // Get questions where the user's latest attempt was wrong OR currently bookmarked
    rows = await getDb().all<RawQuestionRow>(
      `SELECT q.*
       FROM questions q
       WHERE q.id IN (
         SELECT a1.question_id
         FROM attempt_answers a1
         INNER JOIN (
           SELECT question_id, MAX(id) AS max_id
           FROM attempt_answers
           WHERE user_id = ?
           GROUP BY question_id
         ) latest ON a1.id = latest.max_id
         WHERE a1.user_id = ? AND a1.is_correct = 0
         UNION
         SELECT question_id FROM user_bookmarks WHERE user_id = ?
       )
       ${subject ? 'AND q.subject = ?' : ''}
       ${topic ? 'AND q.topic = ?' : ''}
       ORDER BY q.subject ASC, q.order_index ASC
       LIMIT ?`,
      [
        userId,
        userId,
        userId,
        ...(subject ? [subject] : []),
        ...(topic ? [topic] : []),
        limit,
      ]
    );
  } else {
    const clauses: string[] = ['e.is_published = 1'];
    const params: (string | number)[] = [];
    if (subject && subject !== 'ALL') {
      clauses.push('q.subject = ?');
      params.push(subject);
    }
    if (topic && topic !== 'ALL') {
      clauses.push('q.topic = ?');
      params.push(topic);
    }
    if (difficulty && difficulty !== 'ALL') {
      clauses.push('q.difficulty = ?');
      params.push(difficulty);
    }
    params.push(limit);

    const fetched = await getDb().all<RawQuestionRow>(
      `SELECT q.*
       FROM questions q
       INNER JOIN exams e ON q.exam_id = e.id
       WHERE ${clauses.join(' AND ')}
       ORDER BY RANDOM()
       LIMIT ?`,
      [...params.slice(0, -1), limit * 3]
    );
    const seenContent = new Set<string>();
    rows = [];
    for (const r of fetched) {
      if (seenContent.has(r.content_md)) continue;
      seenContent.add(r.content_md);
      rows.push(r);
      if (rows.length >= limit) break;
    }
  }

  const questions = rows.map((q, idx) => ({
    id: q.id,
    examId: q.exam_id,
    orderIndex: idx + 1,
    subject: q.subject,
    subjectName: SUBJECT_MAP.get(q.subject)?.shortName ?? q.subject,
    topic: q.topic,
    subtopic: q.subtopic,
    difficulty: q.difficulty,
    questionType: q.question_type,
    passage: q.passage,
    contentMd: q.content_md,
    imageUrl: q.image_url,
    choices: parseChoices(q.choices_json),
    hint: q.hint,
    expectedTimeSec: q.expected_time_sec,
    points: q.points,
  }));

  res.json({ questions });
});

// On-Demand Endless Parametric Question Generator (unlimited fresh practice questions!)
examsRouter.post('/drill/generate', requireStudent, async (req: AuthedRequest, res) => {
  const subject = String(req.body?.subject ?? 'ALL').trim();
  const topic = String(req.body?.topic ?? 'ALL').trim();
  const difficulty = String(req.body?.difficulty ?? 'ALL').trim();
  const limit = Math.min(Math.max(Number(req.body?.limit || 10), 1), 30);

  const generated = generateDynamicQuestions({
    subject,
    topic,
    difficulty,
    count: limit,
  });

  if (generated.length === 0) {
    res.status(400).json({
      error:
        'บทเรียนนี้เป็นข้อสอบเชิงภาษา/บทความ ยังไม่รองรับการสุ่มสร้างตัวเลขอัตโนมัติ กรุณาเลือกโหมด "ดึงจากคลังข้อสอบ" แทนครับ',
    });
    return;
  }

  // Persist generated questions in the hidden practice pool so grading, analytics & mistakes work 100%
  const statements = generated.map((q) => ({
    sql: `INSERT OR IGNORE INTO questions (
      id, exam_id, order_index, subject, topic, subtopic, difficulty, question_type,
      passage, content_md, image_url, choices_json, correct_answer, explanation_md,
      hint, expected_time_sec, points
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      q.id,
      GENERATED_POOL_EXAM_ID,
      q.orderIndex,
      q.subject,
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
  }));

  await getDb().execBatch(statements);

  res.status(201).json({
    questions: generated.map((q, idx) => ({
      id: q.id,
      examId: GENERATED_POOL_EXAM_ID,
      orderIndex: idx + 1,
      subject: q.subject,
      subjectName: SUBJECT_MAP.get(q.subject)?.shortName ?? q.subject,
      topic: q.topic,
      subtopic: q.subtopic,
      difficulty: q.difficulty,
      questionType: q.questionType,
      passage: q.passage ?? '',
      contentMd: q.contentMd,
      imageUrl: q.imageUrl ?? '',
      choices: q.choices ?? [],
      hint: q.hint,
      expectedTimeSec: q.expectedTimeSec,
      points: q.points,
    })),
  });
});

examsRouter.get('/:id', requireStudent, async (req: AuthedRequest, res) => {
  const examId = String(req.params.id);
  const forPrint = String(req.query.forPrint ?? '') === '1';

  const exam = await getDb().get<{
    id: string;
    subject: string;
    category: string;
    title: string;
    year: string;
    duration_min: number;
    description: string;
  }>(
    `SELECT id, subject, category, title, year, duration_min, description
     FROM exams
     WHERE id = ? AND is_published = 1`,
    [examId]
  );

  if (!exam) {
    res.status(404).json({ error: 'ไม่พบชุดข้อสอบที่ต้องการ' });
    return;
  }

  const rows = await getDb().all<RawQuestionRow>(
    `SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC`,
    [examId]
  );

  const meta = SUBJECT_MAP.get(exam.subject);

  res.json({
    exam: {
      id: exam.id,
      subject: exam.subject,
      subjectName: meta?.name ?? exam.subject,
      shortName: meta?.shortName ?? exam.subject,
      color: meta?.color ?? '#6366f1',
      category: exam.category,
      title: exam.title,
      year: exam.year,
      durationMin: exam.duration_min,
      description: exam.description,
    },
    questions: rows.map((q) => ({
      id: q.id,
      examId: q.exam_id,
      orderIndex: q.order_index,
      subject: q.subject,
      topic: q.topic,
      subtopic: q.subtopic,
      difficulty: q.difficulty,
      questionType: q.question_type,
      passage: q.passage,
      contentMd: q.content_md,
      imageUrl: q.image_url,
      choices: parseChoices(q.choices_json),
      hint: q.hint,
      expectedTimeSec: q.expected_time_sec,
      points: q.points,
      ...(forPrint
        ? {
            correctAnswer: q.correct_answer,
            explanationMd: q.explanation_md,
          }
        : {}),
    })),
  });
});
