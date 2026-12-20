import { Router } from 'express';
import { getDb } from '../db.js';
import { requireStudent, type AuthedRequest } from '../authMiddleware.js';
import { FACULTY_PRESETS, SUBJECTS, SUBJECT_MAP } from '../data/subjects.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireStudent);

analyticsRouter.get('/overview', async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId!;

  const [userRow, targetRows, attempts, answers, bookmarkCountRow] = await Promise.all([
    getDb().get<{ target_faculty: string }>('SELECT target_faculty FROM users WHERE id = ?', [
      userId,
    ]),
    getDb().all<{ subject: string; target_score: number }>(
      'SELECT subject, target_score FROM user_targets WHERE user_id = ?',
      [userId]
    ),
    getDb().all<{
      id: number;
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
      `SELECT id, mode, subject, title, total_questions, correct_count, score, max_score, duration_sec, submitted_at
       FROM exam_attempts
       WHERE user_id = ? AND status = 'submitted'
       ORDER BY id ASC`,
      [userId]
    ),
    getDb().all<{
      id: number;
      question_id: string;
      is_correct: number;
      time_spent_sec: number;
      answered_at: string;
      subject: string;
      topic: string;
      difficulty: string;
      expected_time_sec: number;
    }>(
      `SELECT aa.id, aa.question_id, aa.is_correct, aa.time_spent_sec, aa.answered_at,
              q.subject, q.topic, q.difficulty, q.expected_time_sec
       FROM attempt_answers aa
       INNER JOIN questions q ON aa.question_id = q.id
       WHERE aa.user_id = ?
       ORDER BY aa.id ASC`,
      [userId]
    ),
    getDb().get<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM user_bookmarks WHERE user_id = ?',
      [userId]
    ),
  ]);

  const targetFaculty = userRow?.target_faculty || 'engineering';
  const preset = FACULTY_PRESETS.find((f) => f.id === targetFaculty) ?? FACULTY_PRESETS[0];

  const targetMap = new Map<string, number>();
  for (const [subj, val] of Object.entries(preset.targets)) {
    targetMap.set(subj, val);
  }
  for (const row of targetRows) {
    targetMap.set(row.subject, row.target_score);
  }

  // Aggregate by Subject and by (Subject, Topic)
  const subjectAgg = new Map<
    string,
    { attempted: number; correct: number; totalTime: number; totalExpected: number }
  >();
  const topicAgg = new Map<
    string,
    {
      subject: string;
      topic: string;
      attempted: number;
      correct: number;
      totalTime: number;
      totalExpected: number;
      quadrants: { mastered: number; need_speed: number; careless: number; critical: number };
    }
  >();

  const latestAnswerByQuestion = new Map<string, { isCorrect: boolean }>();
  const quadrantCounts = { mastered: 0, need_speed: 0, careless: 0, critical: 0 };

  let totalAnswered = 0;
  let totalCorrect = 0;
  let totalTimeAll = 0;
  let totalExpectedAll = 0;

  for (const a of answers) {
    totalAnswered += 1;
    if (a.is_correct) totalCorrect += 1;
    const expected = Math.max(15, a.expected_time_sec || 60);
    const spent = Math.max(1, a.time_spent_sec || 0);
    totalTimeAll += spent;
    totalExpectedAll += expected;

    latestAnswerByQuestion.set(a.question_id, { isCorrect: Boolean(a.is_correct) });

    const isFast = spent <= expected * 1.15;
    let qType: 'mastered' | 'need_speed' | 'careless' | 'critical';
    if (a.is_correct && isFast) qType = 'mastered';
    else if (a.is_correct && !isFast) qType = 'need_speed';
    else if (!a.is_correct && isFast) qType = 'careless';
    else qType = 'critical';
    quadrantCounts[qType] += 1;

    const sEntry = subjectAgg.get(a.subject) ?? {
      attempted: 0,
      correct: 0,
      totalTime: 0,
      totalExpected: 0,
    };
    sEntry.attempted += 1;
    if (a.is_correct) sEntry.correct += 1;
    sEntry.totalTime += spent;
    sEntry.totalExpected += expected;
    subjectAgg.set(a.subject, sEntry);

    const tKey = `${a.subject}::${a.topic}`;
    const tEntry = topicAgg.get(tKey) ?? {
      subject: a.subject,
      topic: a.topic,
      attempted: 0,
      correct: 0,
      totalTime: 0,
      totalExpected: 0,
      quadrants: { mastered: 0, need_speed: 0, careless: 0, critical: 0 },
    };
    tEntry.attempted += 1;
    if (a.is_correct) tEntry.correct += 1;
    tEntry.totalTime += spent;
    tEntry.totalExpected += expected;
    tEntry.quadrants[qType] += 1;
    topicAgg.set(tKey, tEntry);
  }

  let activeWrongCount = 0;
  for (const v of latestAnswerByQuestion.values()) {
    if (!v.isCorrect) activeWrongCount += 1;
  }

  const subjectStats = SUBJECTS.map((s) => {
    const agg = subjectAgg.get(s.code);
    const attempted = agg?.attempted ?? 0;
    const correct = agg?.correct ?? 0;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    const avgTimeSec = attempted > 0 ? Math.round(agg!.totalTime / attempted) : 0;
    const avgExpectedSec = attempted > 0 ? Math.round(agg!.totalExpected / attempted) : 60;
    const targetScore = targetMap.get(s.code) ?? null;
    const gap = targetScore !== null && attempted > 0 ? Math.max(0, Math.round(targetScore - accuracy)) : null;

    let status: 'strong' | 'moderate' | 'weak' | 'untested' = 'untested';
    if (attempted > 0) {
      status = accuracy >= 80 ? 'strong' : accuracy >= 50 ? 'moderate' : 'weak';
    }

    return {
      code: s.code,
      name: s.name,
      shortName: s.shortName,
      category: s.category,
      track: s.track,
      color: s.color,
      attempted,
      correct,
      accuracy,
      avgTimeSec,
      avgExpectedSec,
      targetScore,
      gap,
      status,
    };
  });

  const topicStats = Array.from(topicAgg.values())
    .map((t) => {
      const accuracy = t.attempted > 0 ? Math.round((t.correct / t.attempted) * 100) : 0;
      const avgTimeSec = t.attempted > 0 ? Math.round(t.totalTime / t.attempted) : 0;
      const avgExpectedSec = t.attempted > 0 ? Math.round(t.totalExpected / t.attempted) : 60;
      const speedRatio = Number((avgTimeSec / Math.max(1, avgExpectedSec)).toFixed(2));
      const status: 'strong' | 'moderate' | 'weak' =
        accuracy >= 80 ? 'strong' : accuracy >= 50 ? 'moderate' : 'weak';

      let quadrant: 'mastered' | 'need_speed' | 'careless' | 'critical';
      if (accuracy >= 70 && speedRatio <= 1.15) quadrant = 'mastered';
      else if (accuracy >= 70 && speedRatio > 1.15) quadrant = 'need_speed';
      else if (accuracy < 70 && speedRatio <= 1.15) quadrant = 'careless';
      else quadrant = 'critical';

      // Higher priority score = should study sooner
      const errorRate = 100 - accuracy;
      const volumeBoost = Math.min(25, t.attempted * 5);
      const speedPenalty = speedRatio > 1.2 ? 12 : 0;
      const priorityScore = Math.round(errorRate * 1.1 + volumeBoost + speedPenalty);

      return {
        subject: t.subject,
        subjectName: SUBJECT_MAP.get(t.subject)?.shortName ?? t.subject,
        color: SUBJECT_MAP.get(t.subject)?.color ?? '#6366f1',
        topic: t.topic,
        attempted: t.attempted,
        correct: t.correct,
        accuracy,
        avgTimeSec,
        avgExpectedSec,
        speedRatio,
        quadrant,
        status,
        priorityScore,
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy || b.attempted - a.attempted);

  const recommendations = topicStats
    .filter((t) => t.accuracy < 80)
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, 4)
    .map((t) => {
      let actionTip = '';
      if (t.quadrant === 'critical') {
        actionTip = `ทั้งใช้เวลานาน (${t.avgTimeSec} วิ/ข้อ เทียบเกณฑ์ ${t.avgExpectedSec} วิ) และแม่นยำเพียง ${t.accuracy}% แนะนำทบทวนสรุปเนื้อหาบทนี้แล้วฝึกซ่อมทีละข้อ`;
      } else if (t.quadrant === 'careless') {
        actionTip = `ทำไวกว่าเกณฑ์ (${t.avgTimeSec} วิ/ข้อ) แต่พลาดบ่อย (แม่นยำ ${t.accuracy}%) มีแนวโน้มสะเพร่าหรือจำคอนเซปต์สลับ ลองอ่านโจทย์และเช็กเงื่อนไขให้ละเอียดขึ้น`;
      } else if (t.quadrant === 'need_speed') {
        actionTip = `เข้าใจเนื้อหาดีแล้ว (${t.accuracy}%) แต่ใช้เวลามากกว่าเกณฑ์ (${t.avgTimeSec} วิ/ข้อ) ควรจับเวลาฝึกทำซ้ำเพื่อเพิ่มความคล่อง`;
      } else {
        actionTip = `ความแม่นยำอยู่ที่ ${t.accuracy}% ฝึกโจทย์เพิ่มอีก 5–10 ข้อจะยกระดับเป็นจุดแข็ง (≥ 80%) ได้ทันที`;
      }

      const estimatedGain = Math.max(3, Math.round((85 - t.accuracy) * 0.25));
      return {
        ...t,
        actionTip,
        estimatedGain,
      };
    });

  const scoreTrend = attempts.slice(-20).map((a, idx) => ({
    id: a.id,
    index: idx + 1,
    date: a.submitted_at,
    label: `#${idx + 1}`,
    title: a.title,
    subject: a.subject,
    subjectName: SUBJECT_MAP.get(a.subject)?.shortName ?? a.subject,
    mode: a.mode,
    accuracy: a.max_score > 0 ? Math.round((a.score / a.max_score) * 100) : 0,
    score: a.score,
    maxScore: a.max_score,
  }));

  const overallAccuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
  const avgSpeedRatio =
    totalExpectedAll > 0 ? Number((totalTimeAll / totalExpectedAll).toFixed(2)) : 1;

  res.json({
    summary: {
      totalAttempts: attempts.length,
      totalAnswered,
      totalCorrect,
      overallAccuracy,
      avgSpeedRatio,
      strongTopics: topicStats.filter((t) => t.status === 'strong').length,
      moderateTopics: topicStats.filter((t) => t.status === 'moderate').length,
      weakTopics: topicStats.filter((t) => t.status === 'weak').length,
      activeWrongCount,
      bookmarkCount: bookmarkCountRow?.cnt ?? 0,
    },
    targetFaculty,
    targets: Object.fromEntries(targetMap.entries()),
    facultyPresets: FACULTY_PRESETS,
    subjectStats,
    topicStats,
    quadrantSummary: quadrantCounts,
    scoreTrend,
    recommendations,
  });
});

analyticsRouter.put('/targets', async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId!;
  const targetFaculty = req.body?.targetFaculty ? String(req.body.targetFaculty).trim() : null;
  const targets = req.body?.targets as Record<string, number> | undefined;

  const statements: Array<{ sql: string; args: (string | number)[] }> = [];

  if (targetFaculty) {
    statements.push({
      sql: 'UPDATE users SET target_faculty = ? WHERE id = ?',
      args: [targetFaculty, userId],
    });
  }

  if (targets && typeof targets === 'object') {
    statements.push({
      sql: 'DELETE FROM user_targets WHERE user_id = ?',
      args: [userId],
    });
    for (const [subject, rawVal] of Object.entries(targets)) {
      const val = Math.min(100, Math.max(0, Math.round(Number(rawVal))));
      if (Number.isFinite(val) && SUBJECT_MAP.has(subject)) {
        statements.push({
          sql: 'INSERT INTO user_targets (user_id, subject, target_score) VALUES (?, ?, ?)',
          args: [userId, subject, val],
        });
      }
    }
  }

  if (statements.length > 0) {
    await getDb().execBatch(statements);
  }

  res.json({ ok: true });
});

analyticsRouter.get('/mistakes', async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId!;

  const [answerRows, bookmarkRows] = await Promise.all([
    getDb().all<{
      id: number;
      question_id: string;
      selected_answer: string;
      is_correct: number;
      time_spent_sec: number;
      answered_at: string;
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
    }>(
      `SELECT aa.id, aa.question_id, aa.selected_answer, aa.is_correct, aa.time_spent_sec, aa.answered_at,
              q.subject, q.topic, q.subtopic, q.difficulty, q.question_type, q.passage,
              q.content_md, q.image_url, q.choices_json, q.correct_answer, q.explanation_md, q.expected_time_sec
       FROM attempt_answers aa
       INNER JOIN questions q ON aa.question_id = q.id
       WHERE aa.user_id = ?
       ORDER BY aa.id ASC`,
      [userId]
    ),
    getDb().all<{
      question_id: string;
      created_at: string;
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
    }>(
      `SELECT b.question_id, b.created_at,
              q.subject, q.topic, q.subtopic, q.difficulty, q.question_type, q.passage,
              q.content_md, q.image_url, q.choices_json, q.correct_answer, q.explanation_md, q.expected_time_sec
       FROM user_bookmarks b
       INNER JOIN questions q ON b.question_id = q.id
       WHERE b.user_id = ?`,
      [userId]
    ),
  ]);

  const bookmarkSet = new Set(bookmarkRows.map((b) => b.question_id));

  interface MistakeEntry {
    questionId: string;
    subject: string;
    subjectName: string;
    color: string;
    topic: string;
    subtopic: string;
    difficulty: string;
    questionType: string;
    passage: string;
    contentMd: string;
    imageUrl: string;
    choices: Array<{ key: string; text: string }>;
    correctAnswer: string;
    explanationMd: string;
    lastSelectedAnswer: string;
    latestIsCorrect: boolean;
    wrongCount: number;
    totalAttempts: number;
    isBookmarked: boolean;
    lastAnsweredAt: string;
  }

  const map = new Map<string, MistakeEntry>();

  for (const r of answerRows) {
    let choices = [];
    try {
      choices = JSON.parse(r.choices_json);
    } catch {
      choices = [];
    }
    const existing = map.get(r.question_id);
    if (!existing) {
      map.set(r.question_id, {
        questionId: r.question_id,
        subject: r.subject,
        subjectName: SUBJECT_MAP.get(r.subject)?.shortName ?? r.subject,
        color: SUBJECT_MAP.get(r.subject)?.color ?? '#6366f1',
        topic: r.topic,
        subtopic: r.subtopic,
        difficulty: r.difficulty,
        questionType: r.question_type,
        passage: r.passage,
        contentMd: r.content_md,
        imageUrl: r.image_url,
        choices,
        correctAnswer: r.correct_answer,
        explanationMd: r.explanation_md,
        lastSelectedAnswer: r.selected_answer,
        latestIsCorrect: Boolean(r.is_correct),
        wrongCount: r.is_correct ? 0 : 1,
        totalAttempts: 1,
        isBookmarked: bookmarkSet.has(r.question_id),
        lastAnsweredAt: r.answered_at,
      });
    } else {
      existing.totalAttempts += 1;
      if (!r.is_correct) existing.wrongCount += 1;
      existing.lastSelectedAnswer = r.selected_answer;
      existing.latestIsCorrect = Boolean(r.is_correct);
      existing.lastAnsweredAt = r.answered_at;
    }
  }

  // Add bookmarked questions that might not have been answered yet
  for (const b of bookmarkRows) {
    if (map.has(b.question_id)) continue;
    let choices = [];
    try {
      choices = JSON.parse(b.choices_json);
    } catch {
      choices = [];
    }
    map.set(b.question_id, {
      questionId: b.question_id,
      subject: b.subject,
      subjectName: SUBJECT_MAP.get(b.subject)?.shortName ?? b.subject,
      color: SUBJECT_MAP.get(b.subject)?.color ?? '#6366f1',
      topic: b.topic,
      subtopic: b.subtopic,
      difficulty: b.difficulty,
      questionType: b.question_type,
      passage: b.passage,
      contentMd: b.content_md,
      imageUrl: b.image_url,
      choices,
      correctAnswer: b.correct_answer,
      explanationMd: b.explanation_md,
      lastSelectedAnswer: '',
      latestIsCorrect: false,
      wrongCount: 0,
      totalAttempts: 0,
      isBookmarked: true,
      lastAnsweredAt: b.created_at,
    });
  }

  const allItems = Array.from(map.values()).filter(
    (item) => (!item.latestIsCorrect && item.wrongCount > 0) || item.isBookmarked
  );

  // Sort: unresolved wrong first, then wrong count descending
  allItems.sort((a, b) => {
    const aUnresolved = !a.latestIsCorrect && a.wrongCount > 0 ? 1 : 0;
    const bUnresolved = !b.latestIsCorrect && b.wrongCount > 0 ? 1 : 0;
    if (bUnresolved !== aUnresolved) return bUnresolved - aUnresolved;
    return b.wrongCount - a.wrongCount;
  });

  res.json({
    mistakes: allItems,
    summary: {
      unresolvedWrong: allItems.filter((i) => !i.latestIsCorrect && i.wrongCount > 0).length,
      bookmarked: allItems.filter((i) => i.isBookmarked).length,
    },
  });
});

analyticsRouter.post('/bookmarks/toggle', async (req: AuthedRequest, res) => {
  const userId = req.auth!.userId!;
  const questionId = String(req.body?.questionId ?? '').trim();
  if (!questionId) {
    res.status(400).json({ error: 'ไม่พบรหัสข้อสอบ' });
    return;
  }

  const existing = await getDb().get<{ question_id: string }>(
    'SELECT question_id FROM user_bookmarks WHERE user_id = ? AND question_id = ?',
    [userId, questionId]
  );

  if (existing) {
    await getDb().run('DELETE FROM user_bookmarks WHERE user_id = ? AND question_id = ?', [
      userId,
      questionId,
    ]);
    res.json({ bookmarked: false });
  } else {
    await getDb().run(
      'INSERT INTO user_bookmarks (user_id, question_id, note, created_at) VALUES (?, ?, ?, ?)',
      [userId, questionId, '', new Date().toISOString()]
    );
    res.json({ bookmarked: true });
  }
});
