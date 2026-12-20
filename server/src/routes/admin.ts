import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb, getSetting, hashSecret, setSetting } from '../db.js';
import { requireAdmin } from '../authMiddleware.js';
import { SUBJECTS, SUBJECT_MAP } from '../data/subjects.js';
import type { QuestionChoice } from '../types.js';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM if present
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i += 1;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

adminRouter.get('/overview', async (_req, res) => {
  const [requireRoomCodeRaw, roomCodeRaw, exams, questionCounts, users, attempts, topicHardness] =
    await Promise.all([
      getSetting('require_room_code'),
      getSetting('room_code'),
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
      }>('SELECT * FROM exams ORDER BY category DESC, subject ASC, year DESC, title ASC'),
      getDb().all<{ exam_id: string; cnt: number }>(
        'SELECT exam_id, COUNT(*) as cnt FROM questions GROUP BY exam_id'
      ),
      getDb().all<{
        id: number;
        username: string;
        display_name: string;
        target_faculty: string;
        created_at: string;
      }>('SELECT id, username, display_name, target_faculty, created_at FROM users ORDER BY id DESC'),
      getDb().all<{
        user_id: number;
        score: number;
        max_score: number;
        total_questions: number;
        correct_count: number;
        submitted_at: string;
      }>(
        `SELECT user_id, score, max_score, total_questions, correct_count, submitted_at
         FROM exam_attempts WHERE status = 'submitted' ORDER BY id DESC`
      ),
      getDb().all<{
        subject: string;
        topic: string;
        total: number;
        correct: number;
      }>(
        `SELECT q.subject, q.topic, COUNT(*) as total, SUM(aa.is_correct) as correct
         FROM attempt_answers aa
         INNER JOIN questions q ON aa.question_id = q.id
         GROUP BY q.subject, q.topic
         HAVING COUNT(*) >= 1
         ORDER BY (CAST(SUM(aa.is_correct) AS REAL) / COUNT(*)) ASC, COUNT(*) DESC
         LIMIT 15`
      ),
    ]);

  const countByExam = new Map(questionCounts.map((r) => [r.exam_id, r.cnt]));
  const totalQuestions = questionCounts.reduce((acc, r) => acc + r.cnt, 0);

  const userStatsMap = new Map<
    number,
    { attempts: number; totalQ: number; totalCorrect: number; lastActive: string }
  >();
  for (const a of attempts) {
    const entry = userStatsMap.get(a.user_id) ?? {
      attempts: 0,
      totalQ: 0,
      totalCorrect: 0,
      lastActive: a.submitted_at,
    };
    entry.attempts += 1;
    entry.totalQ += a.total_questions;
    entry.totalCorrect += a.correct_count;
    userStatsMap.set(a.user_id, entry);
  }

  res.json({
    settings: {
      requireRoomCode: (requireRoomCodeRaw || 'false') === 'true',
      roomCode: roomCodeRaw || 'TCAS69',
    },
    subjects: SUBJECTS,
    stats: {
      totalExams: exams.length,
      totalQuestions,
      totalUsers: users.length,
      totalAttempts: attempts.length,
    },
    exams: exams.map((e) => ({
      id: e.id,
      subject: e.subject,
      subjectName: SUBJECT_MAP.get(e.subject)?.shortName ?? e.subject,
      category: e.category,
      title: e.title,
      year: e.year,
      durationMin: e.duration_min,
      description: e.description,
      isPublished: Boolean(e.is_published),
      questionCount: countByExam.get(e.id) ?? 0,
      createdAt: e.created_at,
    })),
    users: users.map((u) => {
      const st = userStatsMap.get(u.id);
      const accuracy = st && st.totalQ > 0 ? Math.round((st.totalCorrect / st.totalQ) * 100) : 0;
      return {
        id: u.id,
        username: u.username,
        displayName: u.display_name,
        targetFaculty: u.target_faculty,
        createdAt: u.created_at,
        attempts: st?.attempts ?? 0,
        totalAnswered: st?.totalQ ?? 0,
        accuracy,
        lastActive: st?.lastActive ?? '',
      };
    }),
    hardestTopics: topicHardness.map((t) => ({
      subject: t.subject,
      subjectName: SUBJECT_MAP.get(t.subject)?.shortName ?? t.subject,
      topic: t.topic,
      total: t.total,
      correct: t.correct,
      accuracy: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
    })),
  });
});

adminRouter.put('/settings', async (req, res) => {
  if (typeof req.body?.requireRoomCode === 'boolean') {
    await setSetting('require_room_code', req.body.requireRoomCode ? 'true' : 'false');
  }
  if (typeof req.body?.roomCode === 'string' && req.body.roomCode.trim()) {
    await setSetting('room_code', req.body.roomCode.trim().toUpperCase());
  }
  if (typeof req.body?.adminPassword === 'string' && req.body.adminPassword.trim().length >= 4) {
    await setSetting(
      'admin_password_hash',
      hashSecret(req.body.adminPassword.trim(), 'tcas-admin')
    );
  }
  res.json({ ok: true });
});

// Create Exam
adminRouter.post('/exams', async (req, res) => {
  const subject = String(req.body?.subject ?? '').trim();
  const title = String(req.body?.title ?? '').trim();
  const year = String(req.body?.year ?? '2568').trim();
  const durationMin = Math.max(5, Number(req.body?.durationMin || 60));
  const description = String(req.body?.description ?? '').trim();
  const isPublished = req.body?.isPublished !== false ? 1 : 0;

  const subjectMeta = SUBJECT_MAP.get(subject);
  if (!subjectMeta || !title) {
    res.status(400).json({ error: 'กรุณาเลือกวิชาและกรอกชื่อชุดข้อสอบให้ครบถ้วน' });
    return;
  }

  const rawId = String(req.body?.id ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-');
  const id = rawId || `${subject.toLowerCase()}-${Date.now().toString(36)}`;

  await getDb().run(
    `INSERT INTO exams (id, subject, category, title, year, duration_min, description, is_published, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      subject,
      subjectMeta.category,
      title,
      year,
      durationMin,
      description,
      isPublished,
      new Date().toISOString(),
    ]
  );

  res.status(201).json({ id });
});

// Update Exam
adminRouter.put('/exams/:id', async (req, res) => {
  const id = String(req.params.id);
  const subject = String(req.body?.subject ?? '').trim();
  const title = String(req.body?.title ?? '').trim();
  const year = String(req.body?.year ?? '2568').trim();
  const durationMin = Math.max(5, Number(req.body?.durationMin || 60));
  const description = String(req.body?.description ?? '').trim();
  const isPublished = req.body?.isPublished !== false ? 1 : 0;

  const subjectMeta = SUBJECT_MAP.get(subject);
  if (!subjectMeta || !title) {
    res.status(400).json({ error: 'กรุณาระบุวิชาและชื่อชุดข้อสอบให้ถูกต้อง' });
    return;
  }

  await getDb().run(
    `UPDATE exams
     SET subject = ?, category = ?, title = ?, year = ?, duration_min = ?, description = ?, is_published = ?
     WHERE id = ?`,
    [subject, subjectMeta.category, title, year, durationMin, description, isPublished, id]
  );

  res.json({ ok: true });
});

// Delete Exam
adminRouter.delete('/exams/:id', async (req, res) => {
  const id = String(req.params.id);
  await getDb().run('DELETE FROM exams WHERE id = ?', [id]);
  res.json({ ok: true });
});

// List questions of an exam for admin
adminRouter.get('/exams/:id/questions', async (req, res) => {
  const examId = String(req.params.id);
  const rows = await getDb().all<{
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
  }>('SELECT * FROM questions WHERE exam_id = ? ORDER BY order_index ASC, id ASC', [examId]);

  res.json({
    questions: rows.map((q) => {
      let choices: QuestionChoice[] = [];
      try {
        choices = JSON.parse(q.choices_json);
      } catch {
        choices = [];
      }
      return {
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
        choices,
        correctAnswer: q.correct_answer,
        explanationMd: q.explanation_md,
        hint: q.hint,
        expectedTimeSec: q.expected_time_sec,
        points: q.points,
      };
    }),
  });
});

// Create Question
adminRouter.post('/questions', async (req, res) => {
  const examId = String(req.body?.examId ?? '').trim();
  const exam = await getDb().get<{ id: string; subject: string }>(
    'SELECT id, subject FROM exams WHERE id = ?',
    [examId]
  );
  if (!exam) {
    res.status(404).json({ error: 'ไม่พบชุดข้อสอบปลายทาง' });
    return;
  }

  const contentMd = String(req.body?.contentMd ?? '').trim();
  const topic = String(req.body?.topic ?? '').trim();
  const correctAnswer = String(req.body?.correctAnswer ?? '').trim();
  if (!contentMd || !topic || !correctAnswer) {
    res.status(400).json({ error: 'กรุณากรอกโจทย์, บทเรียน (Topic) และเฉลยคำตอบให้ครบถ้วน' });
    return;
  }

  const maxOrder = await getDb().get<{ max_ord: number | null }>(
    'SELECT MAX(order_index) as max_ord FROM questions WHERE exam_id = ?',
    [examId]
  );

  const id = `q-${crypto.randomBytes(5).toString('hex')}`;
  const orderIndex = Number(req.body?.orderIndex || (maxOrder?.max_ord ?? 0) + 1);
  const subtopic = String(req.body?.subtopic ?? '').trim();
  const difficulty = ['easy', 'medium', 'hard'].includes(String(req.body?.difficulty))
    ? String(req.body?.difficulty)
    : 'medium';
  const questionType = req.body?.questionType === 'numeric' ? 'numeric' : 'mcq';
  const passage = String(req.body?.passage ?? '').trim();
  const imageUrl = String(req.body?.imageUrl ?? '').trim();
  const choices = Array.isArray(req.body?.choices) ? req.body.choices : [];
  const explanationMd = String(req.body?.explanationMd ?? '').trim();
  const hint = String(req.body?.hint ?? '').trim();
  const expectedTimeSec = Math.max(15, Number(req.body?.expectedTimeSec || 75));
  const points = Math.max(0.5, Number(req.body?.points || 1));

  await getDb().run(
    `INSERT INTO questions (
      id, exam_id, order_index, subject, topic, subtopic, difficulty, question_type,
      passage, content_md, image_url, choices_json, correct_answer, explanation_md,
      hint, expected_time_sec, points
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      examId,
      orderIndex,
      exam.subject,
      topic,
      subtopic,
      difficulty,
      questionType,
      passage,
      contentMd,
      imageUrl,
      JSON.stringify(choices),
      correctAnswer,
      explanationMd,
      hint,
      expectedTimeSec,
      points,
    ]
  );

  res.status(201).json({ id });
});

// Update Question
adminRouter.put('/questions/:id', async (req, res) => {
  const id = String(req.params.id);
  const contentMd = String(req.body?.contentMd ?? '').trim();
  const topic = String(req.body?.topic ?? '').trim();
  const correctAnswer = String(req.body?.correctAnswer ?? '').trim();

  if (!contentMd || !topic || !correctAnswer) {
    res.status(400).json({ error: 'กรุณากรอกโจทย์, บทเรียน และเฉลยคำตอบให้ครบถ้วน' });
    return;
  }

  const orderIndex = Math.max(1, Number(req.body?.orderIndex || 1));
  const subtopic = String(req.body?.subtopic ?? '').trim();
  const difficulty = ['easy', 'medium', 'hard'].includes(String(req.body?.difficulty))
    ? String(req.body?.difficulty)
    : 'medium';
  const questionType = req.body?.questionType === 'numeric' ? 'numeric' : 'mcq';
  const passage = String(req.body?.passage ?? '').trim();
  const imageUrl = String(req.body?.imageUrl ?? '').trim();
  const choices = Array.isArray(req.body?.choices) ? req.body.choices : [];
  const explanationMd = String(req.body?.explanationMd ?? '').trim();
  const hint = String(req.body?.hint ?? '').trim();
  const expectedTimeSec = Math.max(15, Number(req.body?.expectedTimeSec || 75));
  const points = Math.max(0.5, Number(req.body?.points || 1));

  await getDb().run(
    `UPDATE questions
     SET order_index = ?, topic = ?, subtopic = ?, difficulty = ?, question_type = ?,
         passage = ?, content_md = ?, image_url = ?, choices_json = ?, correct_answer = ?,
         explanation_md = ?, hint = ?, expected_time_sec = ?, points = ?
     WHERE id = ?`,
    [
      orderIndex,
      topic,
      subtopic,
      difficulty,
      questionType,
      passage,
      contentMd,
      imageUrl,
      JSON.stringify(choices),
      correctAnswer,
      explanationMd,
      hint,
      expectedTimeSec,
      points,
      id,
    ]
  );

  res.json({ ok: true });
});

// Delete Question
adminRouter.delete('/questions/:id', async (req, res) => {
  const id = String(req.params.id);
  await getDb().run('DELETE FROM questions WHERE id = ?', [id]);
  res.json({ ok: true });
});

// Bulk Import (JSON or CSV)
adminRouter.post('/import', async (req, res) => {
  const format = String(req.body?.format ?? 'json').toLowerCase();
  const examId = String(req.body?.examId ?? '').trim();

  const exam = await getDb().get<{ id: string; subject: string }>(
    'SELECT id, subject FROM exams WHERE id = ?',
    [examId]
  );
  if (!exam) {
    res.status(400).json({ error: 'กรุณาเลือกชุดข้อสอบปลายทางที่จะนำเข้าก่อนครับ' });
    return;
  }

  const maxOrderRow = await getDb().get<{ max_ord: number | null }>(
    'SELECT MAX(order_index) as max_ord FROM questions WHERE exam_id = ?',
    [examId]
  );
  let nextOrder = (maxOrderRow?.max_ord ?? 0) + 1;

  interface NormalizedImportQ {
    topic: string;
    subtopic: string;
    difficulty: string;
    questionType: string;
    passage: string;
    contentMd: string;
    imageUrl: string;
    choices: QuestionChoice[];
    correctAnswer: string;
    explanationMd: string;
    hint: string;
    expectedTimeSec: number;
    points: number;
  }

  const items: NormalizedImportQ[] = [];

  if (format === 'json') {
    const rawList = Array.isArray(req.body?.questions) ? req.body.questions : [];
    if (rawList.length === 0) {
      res.status(400).json({ error: 'ไม่พบรายการ questions ในข้อมูล JSON' });
      return;
    }

    for (let i = 0; i < rawList.length; i++) {
      const r = rawList[i];
      const contentMd = String(r?.contentMd ?? r?.content ?? '').trim();
      const topic = String(r?.topic ?? '').trim() || 'ทั่วไป';
      const correctAnswer = String(r?.correctAnswer ?? r?.answer ?? '').trim();
      if (!contentMd || !correctAnswer) {
        res.status(400).json({
          error: `ข้อที่ ${i + 1} ข้อมูลไม่ครบ (ต้องมี contentMd และ correctAnswer)`,
        });
        return;
      }

      let choices: QuestionChoice[] = [];
      if (Array.isArray(r?.choices)) {
        choices = r.choices.map((c: unknown, idx: number) => {
          if (typeof c === 'string') return { key: String(idx + 1), text: c };
          const obj = c as { key?: string; text?: string };
          return { key: String(obj.key ?? idx + 1), text: String(obj.text ?? '') };
        });
      }

      items.push({
        topic,
        subtopic: String(r?.subtopic ?? '').trim(),
        difficulty: ['easy', 'medium', 'hard'].includes(String(r?.difficulty))
          ? String(r.difficulty)
          : 'medium',
        questionType: r?.questionType === 'numeric' || choices.length === 0 ? 'numeric' : 'mcq',
        passage: String(r?.passage ?? '').trim(),
        contentMd,
        imageUrl: String(r?.imageUrl ?? '').trim(),
        choices,
        correctAnswer,
        explanationMd: String(r?.explanationMd ?? r?.explanation ?? '').trim(),
        hint: String(r?.hint ?? '').trim(),
        expectedTimeSec: Math.max(15, Number(r?.expectedTimeSec || 75)),
        points: Math.max(0.5, Number(r?.points || 1)),
      });
    }
  } else if (format === 'csv') {
    const csvText = String(req.body?.csvText ?? '');
    const rows = parseCsv(csvText);
    if (rows.length < 2) {
      res.status(400).json({ error: 'ไฟล์ CSV ต้องมีแถวหัวคอลัมน์ (Header) และข้อมูลอย่างน้อย 1 ข้อ' });
      return;
    }

    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const idxOf = (...names: string[]) => {
      for (const n of names) {
        const i = headers.indexOf(n.toLowerCase());
        if (i !== -1) return i;
      }
      return -1;
    };

    const iTopic = idxOf('topic', 'บทเรียน');
    const iSubtopic = idxOf('subtopic', 'หัวข้อย่อย');
    const iDifficulty = idxOf('difficulty', 'ความยาก');
    const iType = idxOf('question_type', 'questiontype', 'type');
    const iPassage = idxOf('passage', 'บทความ');
    const iContent = idxOf('content_md', 'contentmd', 'content', 'question', 'โจทย์');
    const iC1 = idxOf('choice1', 'choice_1', 'c1', '1');
    const iC2 = idxOf('choice2', 'choice_2', 'c2', '2');
    const iC3 = idxOf('choice3', 'choice_3', 'c3', '3');
    const iC4 = idxOf('choice4', 'choice_4', 'c4', '4');
    const iC5 = idxOf('choice5', 'choice_5', 'c5', '5');
    const iAns = idxOf('correct_answer', 'correctanswer', 'answer', 'เฉลย');
    const iExp = idxOf('explanation_md', 'explanationmd', 'explanation', 'คำอธิบาย');
    const iHint = idxOf('hint', 'คำใบ้');
    const iTime = idxOf('expected_time_sec', 'expectedtimesec', 'time_sec');

    if (iContent === -1 || iAns === -1) {
      res.status(400).json({
        error: 'CSV ต้องมีคอลัมน์ content_md (หรือ question) และ correct_answer (หรือ answer)',
      });
      return;
    }

    const cell = (row: string[], idx: number) => (idx >= 0 && idx < row.length ? row[idx].trim() : '');

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      const contentMd = cell(row, iContent);
      const correctAnswer = cell(row, iAns);
      if (!contentMd || !correctAnswer) {
        res.status(400).json({ error: `CSV แถวที่ ${r + 1} ไม่มีโจทย์หรือคำตอบ` });
        return;
      }

      const choices: QuestionChoice[] = [];
      [iC1, iC2, iC3, iC4, iC5].forEach((ci, idx) => {
        const text = cell(row, ci);
        if (text) choices.push({ key: String(idx + 1), text });
      });

      const rawType = cell(row, iType).toLowerCase();
      const questionType =
        rawType === 'numeric' || choices.length === 0 ? 'numeric' : 'mcq';
      const rawDiff = cell(row, iDifficulty).toLowerCase();

      items.push({
        topic: cell(row, iTopic) || 'ทั่วไป',
        subtopic: cell(row, iSubtopic),
        difficulty: ['easy', 'medium', 'hard'].includes(rawDiff) ? rawDiff : 'medium',
        questionType,
        passage: cell(row, iPassage),
        contentMd,
        imageUrl: '',
        choices,
        correctAnswer,
        explanationMd: cell(row, iExp),
        hint: cell(row, iHint),
        expectedTimeSec: Math.max(15, Number(cell(row, iTime) || 75)),
        points: 1,
      });
    }
  } else {
    res.status(400).json({ error: 'รองรับเฉพาะรูปแบบ json และ csv เท่านั้น' });
    return;
  }

  const statements = items.map((q) => {
    const qId = `q-${crypto.randomBytes(5).toString('hex')}`;
    const order = nextOrder++;
    return {
      sql: `INSERT INTO questions (
        id, exam_id, order_index, subject, topic, subtopic, difficulty, question_type,
        passage, content_md, image_url, choices_json, correct_answer, explanation_md,
        hint, expected_time_sec, points
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        qId,
        exam.id,
        order,
        exam.subject,
        q.topic,
        q.subtopic,
        q.difficulty,
        q.questionType,
        q.passage,
        q.contentMd,
        q.imageUrl,
        JSON.stringify(q.choices),
        q.correctAnswer,
        q.explanationMd,
        q.hint,
        q.expectedTimeSec,
        q.points,
      ],
    };
  });

  await getDb().execBatch(statements);
  res.status(201).json({ imported: items.length });
});

// Export student stats CSV (UTF-8 BOM for Thai Excel)
adminRouter.get('/export-csv', async (_req, res) => {
  const [users, attempts] = await Promise.all([
    getDb().all<{
      id: number;
      display_name: string;
      target_faculty: string;
      created_at: string;
    }>('SELECT id, display_name, target_faculty, created_at FROM users ORDER BY display_name ASC'),
    getDb().all<{
      user_id: number;
      total_questions: number;
      correct_count: number;
      submitted_at: string;
    }>(
      `SELECT user_id, total_questions, correct_count, submitted_at
       FROM exam_attempts WHERE status = 'submitted'`
    ),
  ]);

  const map = new Map<number, { attempts: number; totalQ: number; correct: number; last: string }>();
  for (const a of attempts) {
    const e = map.get(a.user_id) ?? { attempts: 0, totalQ: 0, correct: 0, last: '' };
    e.attempts += 1;
    e.totalQ += a.total_questions;
    e.correct += a.correct_count;
    if (a.submitted_at > e.last) e.last = a.submitted_at;
    map.set(a.user_id, e);
  }

  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    ['ชื่อผู้เรียน', 'คณะเป้าหมาย', 'จำนวนครั้งที่สอบ', 'จำนวนข้อที่ทำ', 'ตอบถูก', 'ความแม่นยำ (%)', 'ใช้งานล่าสุด'].map(esc).join(','),
  ];

  for (const u of users) {
    const st = map.get(u.id);
    const acc = st && st.totalQ > 0 ? Math.round((st.correct / st.totalQ) * 100) : 0;
    lines.push(
      [
        u.display_name,
        u.target_faculty,
        st?.attempts ?? 0,
        st?.totalQ ?? 0,
        st?.correct ?? 0,
        acc,
        st?.last ?? '-',
      ]
        .map(esc)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="tcas-students-report.csv"');
  res.send('\uFEFF' + lines.join('\r\n'));
});
