import { Router } from 'express';
import { getDb } from '../db.js';
import { requireStudent, type AuthedRequest } from '../authMiddleware.js';
import { normalizeAnswer } from './exams.js';
import { SUBJECT_MAP } from '../data/subjects.js';

export const attemptsRouter = Router();

attemptsRouter.use(requireStudent);

// Check a single answer immediately (used in Topic Drill & Wrong-Answer Review modes)
attemptsRouter.post('/check', async (req: AuthedRequest, res) => {
  const questionId = String(req.body?.questionId ?? '').trim();
  const selectedAnswer = String(req.body?.selectedAnswer ?? '').trim();

  if (!questionId) {
    res.status(400).json({ error: 'ไม่พบรหัสข้อสอบ' });
    return;
  }

  const q = await getDb().get<{
    id: string;
    correct_answer: string;
    explanation_md: string;
  }>('SELECT id, correct_answer, explanation_md FROM questions WHERE id = ?', [questionId]);

  if (!q) {
    res.status(404).json({ error: 'ไม่พบข้อสอบนี้ในระบบ' });
    return;
  }

  const isCorrect =
    selectedAnswer !== '' &&
    normalizeAnswer(selectedAnswer) === normalizeAnswer(q.correct_answer);

  res.json({
    questionId: q.id,
    isCorrect,
    correctAnswer: q.correct_answer,
    explanationMd: q.explanation_md,
  });
});

// Submit a full exam / drill / wrong-review attempt and record detailed per-question telemetry
attemptsRouter.post('/submit', async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId!;
  const examId = req.body?.examId ? String(req.body.examId) : null;
  const mode = String(req.body?.mode ?? 'mock');
  const title = String(req.body?.title ?? 'ชุดฝึกทำข้อสอบ').trim();
  const subjectOverride = String(req.body?.subject ?? '').trim();
  const durationSec = Math.max(0, Math.round(Number(req.body?.durationSec ?? 0)));
  const rawAnswers = Array.isArray(req.body?.answers) ? req.body.answers : [];

  if (rawAnswers.length === 0) {
    res.status(400).json({ error: 'ไม่มีรายการคำตอบสำหรับส่งตรวจ' });
    return;
  }

  const questionIds = rawAnswers.map((a: { questionId?: string }) => String(a.questionId ?? ''));
  const placeholders = questionIds.map(() => '?').join(',');
  const questionRows = await getDb().all<{
    id: string;
    subject: string;
    correct_answer: string;
    points: number;
  }>(
    `SELECT id, subject, correct_answer, points FROM questions WHERE id IN (${placeholders})`,
    questionIds
  );

  const qMap = new Map(questionRows.map((q) => [q.id, q]));
  const now = new Date().toISOString();

  let totalQuestions = 0;
  let correctCount = 0;
  let score = 0;
  let maxScore = 0;
  let inferredSubject = subjectOverride;

  const graded: Array<{
    questionId: string;
    selectedAnswer: string;
    isCorrect: number;
    timeSpentSec: number;
    isFlagged: number;
  }> = [];

  for (const item of rawAnswers) {
    const qId = String(item.questionId ?? '');
    const q = qMap.get(qId);
    if (!q) continue;
    if (!inferredSubject) inferredSubject = q.subject;

    const selected = String(item.selectedAnswer ?? '').trim();
    const isCorrect =
      selected !== '' && normalizeAnswer(selected) === normalizeAnswer(q.correct_answer);
    const timeSpentSec = Math.max(0, Math.min(3600, Math.round(Number(item.timeSpentSec ?? 0))));
    const isFlagged = item.isFlagged ? 1 : 0;

    totalQuestions += 1;
    maxScore += q.points;
    if (isCorrect) {
      correctCount += 1;
      score += q.points;
    }

    graded.push({
      questionId: q.id,
      selectedAnswer: selected,
      isCorrect: isCorrect ? 1 : 0,
      timeSpentSec,
      isFlagged,
    });
  }

  if (totalQuestions === 0) {
    res.status(400).json({ error: 'ไม่พบข้อสอบที่ตรงกับระบบ' });
    return;
  }

  const startedAt = new Date(Date.now() - durationSec * 1000).toISOString();
  const insertRes = await getDb().run(
    `INSERT INTO exam_attempts (
      user_id, exam_id, mode, subject, title, total_questions, correct_count,
      score, max_score, duration_sec, status, started_at, submitted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?)`,
    [
      userId,
      examId,
      mode,
      inferredSubject,
      title,
      totalQuestions,
      correctCount,
      score,
      maxScore,
      durationSec,
      startedAt,
      now,
    ]
  );

  const attemptId = insertRes.lastInsertRowid;

  const statements: Array<{ sql: string; args: (string | number | null)[] }> = [];
  for (const g of graded) {
    statements.push({
      sql: `INSERT INTO attempt_answers (
        attempt_id, user_id, question_id, selected_answer, is_correct,
        time_spent_sec, is_flagged, answered_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        attemptId,
        userId,
        g.questionId,
        g.selectedAnswer,
        g.isCorrect,
        g.timeSpentSec,
        g.isFlagged,
        now,
      ],
    });
    if (g.isFlagged) {
      statements.push({
        sql: `INSERT OR IGNORE INTO user_bookmarks (user_id, question_id, note, created_at)
              VALUES (?, ?, '', ?)`,
        args: [userId, g.questionId, now],
      });
    }
  }

  await getDb().execBatch(statements);

  const accuracy = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;

  res.status(201).json({
    attemptId,
    score,
    maxScore,
    correctCount,
    totalQuestions,
    accuracy,
    durationSec,
  });
});

// List recent attempts for current student
attemptsRouter.get('/', async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId!;
  const rows = await getDb().all<{
    id: number;
    exam_id: string | null;
    mode: string;
    subject: string;
    title: string;
    total_questions: number;
    correct_count: number;
    score: number;
    max_score: number;
    duration_sec: number;
    submitted_at: string;
  }>(
    `SELECT id, exam_id, mode, subject, title, total_questions, correct_count,
            score, max_score, duration_sec, submitted_at
     FROM exam_attempts
     WHERE user_id = ? AND status = 'submitted'
     ORDER BY id DESC
     LIMIT 30`,
    [userId]
  );

  res.json({
    attempts: rows.map((r) => ({
      id: r.id,
      examId: r.exam_id,
      mode: r.mode,
      subject: r.subject,
      subjectName: SUBJECT_MAP.get(r.subject)?.shortName ?? r.subject,
      title: r.title,
      totalQuestions: r.total_questions,
      correctCount: r.correct_count,
      score: r.score,
      maxScore: r.max_score,
      accuracy: r.max_score > 0 ? Math.round((r.score / r.max_score) * 100) : 0,
      durationSec: r.duration_sec,
      submittedAt: r.submitted_at,
    })),
  });
});

// Get full graded breakdown of an attempt
attemptsRouter.get('/:id', async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId!;
  const attemptId = Number(req.params.id);

  if (!Number.isFinite(attemptId)) {
    res.status(400).json({ error: 'รหัสประวัติการทำไม่ถูกต้อง' });
    return;
  }

  const attempt = await getDb().get<{
    id: number;
    exam_id: string | null;
    mode: string;
    subject: string;
    title: string;
    total_questions: number;
    correct_count: number;
    score: number;
    max_score: number;
    duration_sec: number;
    submitted_at: string;
  }>(
    `SELECT id, exam_id, mode, subject, title, total_questions, correct_count,
            score, max_score, duration_sec, submitted_at
     FROM exam_attempts
     WHERE id = ? AND user_id = ?`,
    [attemptId, userId]
  );

  if (!attempt) {
    res.status(404).json({ error: 'ไม่พบผลการสอบนี้' });
    return;
  }

  const answerRows = await getDb().all<{
    question_id: string;
    selected_answer: string;
    is_correct: number;
    time_spent_sec: number;
    is_flagged: number;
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
    expected_time_sec: number;
    points: number;
  }>(
    `SELECT aa.question_id, aa.selected_answer, aa.is_correct, aa.time_spent_sec, aa.is_flagged,
            q.subject, q.topic, q.subtopic, q.difficulty, q.question_type, q.passage,
            q.content_md, q.image_url, q.choices_json, q.correct_answer, q.explanation_md,
            q.expected_time_sec, q.points
     FROM attempt_answers aa
     INNER JOIN questions q ON aa.question_id = q.id
     WHERE aa.attempt_id = ?
     ORDER BY aa.id ASC`,
    [attemptId]
  );

  const topicMap = new Map<
    string,
    { topic: string; subject: string; total: number; correct: number; totalTime: number; expectedTime: number }
  >();

  const items = answerRows.map((r, idx) => {
    const key = `${r.subject}::${r.topic}`;
    const entry = topicMap.get(key) ?? {
      topic: r.topic,
      subject: r.subject,
      total: 0,
      correct: 0,
      totalTime: 0,
      expectedTime: 0,
    };
    entry.total += 1;
    if (r.is_correct) entry.correct += 1;
    entry.totalTime += r.time_spent_sec;
    entry.expectedTime += r.expected_time_sec;
    topicMap.set(key, entry);

    let choices = [];
    try {
      choices = JSON.parse(r.choices_json);
    } catch {
      choices = [];
    }

    return {
      index: idx + 1,
      questionId: r.question_id,
      subject: r.subject,
      subjectName: SUBJECT_MAP.get(r.subject)?.shortName ?? r.subject,
      topic: r.topic,
      subtopic: r.subtopic,
      difficulty: r.difficulty,
      questionType: r.question_type,
      passage: r.passage,
      contentMd: r.content_md,
      imageUrl: r.image_url,
      choices,
      selectedAnswer: r.selected_answer,
      correctAnswer: r.correct_answer,
      isCorrect: Boolean(r.is_correct),
      timeSpentSec: r.time_spent_sec,
      expectedTimeSec: r.expected_time_sec,
      isFlagged: Boolean(r.is_flagged),
      explanationMd: r.explanation_md,
      points: r.points,
    };
  });

  const topicBreakdown = Array.from(topicMap.values())
    .map((t) => {
      const accuracy = t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0;
      const status = accuracy >= 80 ? 'strong' : accuracy >= 50 ? 'moderate' : 'weak';
      return {
        ...t,
        subjectName: SUBJECT_MAP.get(t.subject)?.shortName ?? t.subject,
        accuracy,
        avgTimeSec: t.total > 0 ? Math.round(t.totalTime / t.total) : 0,
        avgExpectedSec: t.total > 0 ? Math.round(t.expectedTime / t.total) : 60,
        status,
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy);

  res.json({
    attempt: {
      id: attempt.id,
      examId: attempt.exam_id,
      mode: attempt.mode,
      subject: attempt.subject,
      subjectName: SUBJECT_MAP.get(attempt.subject)?.name ?? attempt.subject,
      title: attempt.title,
      totalQuestions: attempt.total_questions,
      correctCount: attempt.correct_count,
      score: attempt.score,
      maxScore: attempt.max_score,
      accuracy:
        attempt.max_score > 0 ? Math.round((attempt.score / attempt.max_score) * 100) : 0,
      durationSec: attempt.duration_sec,
      submittedAt: attempt.submitted_at,
    },
    topicBreakdown,
    items,
  });
});
