import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Bookmark,
  CheckCircle2,
  Clock,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import type { AttemptResultDetail } from '../types';
import { MathContent } from '../components/MathContent';

export function ExamResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = useState<AttemptResultDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'wrong' | 'flagged'>('all');
  const [bookmarkedMap, setBookmarkedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!attemptId) return;
    let active = true;
    api
      .getAttemptDetail(Number(attemptId))
      .then((res) => {
        if (!active) return;
        setData(res);
        const initial: Record<string, boolean> = {};
        for (const item of res.items) {
          if (item.isFlagged) initial[item.questionId] = true;
        }
        setBookmarkedMap(initial);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'โหลดผลสอบไม่สำเร็จ');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attemptId]);

  const handleToggleBookmark = async (questionId: string) => {
    try {
      const res = await api.toggleBookmark(questionId);
      setBookmarkedMap((prev) => ({ ...prev, [questionId]: res.bookmarked }));
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-14 text-center text-sm text-slate-500">
        กำลังสรุปผลคะแนนและวิเคราะห์รายบท...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <p className="text-sm text-rose-600">{error || 'ไม่พบข้อมูลผลสอบ'}</p>
        <Link to="/dashboard" className="mt-4 inline-block text-xs font-semibold text-indigo-600">
          ← กลับคลังข้อสอบ
        </Link>
      </div>
    );
  }

  const { attempt, topicBreakdown, items } = data;
  const visibleItems = items.filter((item) => {
    if (filter === 'wrong') return !item.isCorrect;
    if (filter === 'flagged') return item.isFlagged || bookmarkedMap[item.questionId];
    return true;
  });

  const scoreTone =
    attempt.accuracy >= 80
      ? 'from-[#56CA00] to-[#3DA600]'
      : attempt.accuracy >= 50
        ? 'from-[#FFB400] to-[#E69500]'
        : 'from-[#FF4C51] to-[#E0353A]';

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับคลังข้อสอบ
        </Link>
        <div className="flex items-center gap-2">
          <Link
            to="/analytics"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            ดูวิเคราะห์ภาพรวมทั้งหมด
          </Link>
          <Link
            to="/mistakes"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#E7E3FC]/15 dark:bg-[#312D4B] dark:text-[#E7E3FC] dark:hover:bg-[#3A3558]"
          >
            ไปคลังข้อผิด
          </Link>
        </div>
      </div>

      {/* Score Banner */}
      <div className={`rounded-2xl bg-gradient-to-r ${scoreTone} p-6 text-white shadow-sm`}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <Trophy className="h-3.5 w-3.5" />
              สรุปผลการฝึกทำข้อสอบ
            </div>
            <h1 className="mt-2 text-xl font-bold sm:text-2xl">{attempt.title}</h1>
            <p className="mt-1 text-xs text-white/85">
              ใช้เวลาทั้งหมด {Math.floor(attempt.durationSec / 60)} นาที {attempt.durationSec % 60} วินาที · เฉลี่ย{' '}
              {Math.round(attempt.durationSec / Math.max(1, attempt.totalQuestions))} วินาที/ข้อ
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 px-5 py-3 text-center backdrop-blur-xs">
              <div className="text-3xl font-extrabold">
                {Math.round(attempt.maxScore) === 100
                  ? `${Number(attempt.score.toFixed(2))} / 100`
                  : `${attempt.accuracy}%`}
              </div>
              <div className="text-xs text-white/90">
                ถูก {attempt.correctCount} / {attempt.totalQuestions} ข้อ ({attempt.accuracy}%)
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Topic Breakdown for This Attempt */}
      <div className="neat-card p-5">
        <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
          วิเคราะห์จุดแข็ง-จุดอ่อนแยกบทของชุดนี้
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topicBreakdown.map((t) => {
            const pill =
              t.status === 'strong'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-900'
                : t.status === 'moderate'
                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-900'
                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-900';

            return (
              <div
                key={`${t.subject}-${t.topic}`}
                className="flex flex-col justify-between rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {t.topic}
                    </span>
                    <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${pill}`}>
                      {t.accuracy}%
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    ถูก {t.correct}/{t.total} ข้อ · เฉลี่ย {t.avgTimeSec} วิ/ข้อ (เกณฑ์ {t.avgExpectedSec} วิ)
                  </p>
                </div>
                {t.status !== 'strong' && (
                  <Link
                    to={`/drill?subject=${encodeURIComponent(t.subject)}&topic=${encodeURIComponent(t.topic)}&autoStart=1`}
                    className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    <Target className="h-3 w-3" />
                    ฝึกซ่อมบทนี้เพิ่ม
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Detailed Solutions Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          เฉลยละเอียดทีละข้อ ({visibleItems.length} ข้อ)
        </h2>
        <div className="flex items-center gap-1.5">
          {([
            { id: 'all', label: `ทั้งหมด (${items.length})` },
            { id: 'wrong', label: `เฉพาะข้อที่ผิด (${items.filter((i) => !i.isCorrect).length})` },
            { id: 'flagged', label: `ที่ปักธง (${items.filter((i) => i.isFlagged).length})` },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-4">
        {visibleItems.map((item) => {
          const isSlow = item.timeSpentSec > item.expectedTimeSec * 1.15;
          return (
            <div
              key={`${item.index}-${item.questionId}`}
              className={`neat-card p-5 ${
                item.isCorrect
                  ? 'border-l-4 !border-l-[#56CA00]'
                  : 'border-l-4 !border-l-[#FF4C51]'
              }`}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                      item.isCorrect
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                    }`}
                  >
                    {item.isCorrect ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    ข้อ {item.index}: {item.isCorrect ? 'ตอบถูก' : 'ตอบผิด'}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {item.topic}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                      isSlow
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    ใช้ {item.timeSpentSec} วิ (เกณฑ์ {item.expectedTimeSec} วิ)
                  </span>
                </div>

                <button
                  onClick={() => handleToggleBookmark(item.questionId)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    bookmarkedMap[item.questionId]
                      ? 'border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-[#E7E3FC]/15 dark:text-[#E7E3FC]/70 dark:hover:bg-[#3A3558]'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  {bookmarkedMap[item.questionId] ? 'บันทึกในคลังแล้ว' : 'บันทึกไว้อ่านซ้ำ'}
                </button>
              </div>

              {item.passage && (
                <div className="mb-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                  <MathContent text={item.passage} />
                </div>
              )}

              <div className="text-sm text-slate-900 dark:text-slate-100">
                <MathContent text={item.contentMd} />
              </div>

              {item.questionType === 'mcq' ? (
                <div className="mt-3 space-y-1.5">
                  {item.choices.map((c) => {
                    const isCorrectChoice = c.key === item.correctAnswer;
                    const isUserChoice = c.key === item.selectedAnswer;
                    let cls =
                      'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300';
                    if (isCorrectChoice) {
                      cls =
                        'border-emerald-400 bg-emerald-50 text-emerald-900 font-medium dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200';
                    } else if (isUserChoice && !item.isCorrect) {
                      cls =
                        'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-200';
                    }

                    return (
                      <div
                        key={c.key}
                        className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs ${cls}`}
                      >
                        <span className="font-bold">{c.key}.</span>
                        <MathContent text={c.text} className="flex-1" />
                        {isCorrectChoice && (
                          <span className="shrink-0 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            เฉลย
                          </span>
                        )}
                        {isUserChoice && !isCorrectChoice && (
                          <span className="shrink-0 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            คำตอบคุณ
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-3 text-xs">
                  <div className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                    คำตอบคุณ:{' '}
                    <strong className="font-mono">{item.selectedAnswer || '(ไม่ได้ตอบ)'}</strong>
                  </div>
                  <div className="rounded-lg bg-emerald-100 px-3 py-1.5 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    เฉลยที่ถูกต้อง: <strong className="font-mono">{item.correctAnswer}</strong>
                  </div>
                </div>
              )}

              {item.explanationMd && (
                <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-xs text-slate-800 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-slate-200">
                  <div className="mb-1 font-bold text-indigo-700 dark:text-indigo-300">
                    💡 คำอธิบายเฉลยละเอียด
                  </div>
                  <MathContent text={item.explanationMd} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
