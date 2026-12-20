import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Send,
  Strikethrough,
} from 'lucide-react';
import { api } from '../api/client';
import type { QuestionItem } from '../types';
import { MathContent } from '../components/MathContent';

function formatClock(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function ExamSessionPage() {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();

  const [examTitle, setExamTitle] = useState('');
  const [examSubject, setExamSubject] = useState('');
  const [examSubjectName, setExamSubjectName] = useState('');
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [eliminated, setEliminated] = useState<Record<string, Record<string, boolean>>>({});
  const [remainingSec, setRemainingSec] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resumedNotice, setResumedNotice] = useState(false);

  // Per-question time accumulator (ref to avoid re-renders every second for all questions)
  const timeSpentMapRef = useRef<Record<string, number>>({});
  const activeQuestionIdRef = useRef<string | null>(null);
  const autoSubmittedRef = useRef(false);
  const draftKey = examId ? `tcas_exam_draft_v1_${examId}` : '';

  useEffect(() => {
    if (!examId) return;
    let active = true;
    setLoading(true);
    api
      .getExamDetail(examId)
      .then((res) => {
        if (!active) return;
        setExamTitle(res.exam.title);
        setExamSubject(res.exam.subject);
        setExamSubjectName(res.exam.shortName);
        setQuestions(res.questions);

        // Restore saved draft for long 60-180 min full-length exams if present
        let restored = false;
        try {
          const rawDraft = localStorage.getItem(`tcas_exam_draft_v1_${examId}`);
          if (rawDraft) {
            const draft = JSON.parse(rawDraft) as {
              answers?: Record<string, string>;
              flagged?: Record<string, boolean>;
              remainingSec?: number;
              elapsedSec?: number;
              currentIndex?: number;
              timeMap?: Record<string, number>;
            };
            if (draft.remainingSec && draft.remainingSec > 0) {
              setAnswers(draft.answers ?? {});
              setFlagged(draft.flagged ?? {});
              setRemainingSec(draft.remainingSec);
              setElapsedSec(draft.elapsedSec ?? 0);
              setCurrentIndex(
                Math.min(draft.currentIndex ?? 0, Math.max(0, res.questions.length - 1))
              );
              timeSpentMapRef.current = draft.timeMap ?? {};
              setResumedNotice(true);
              restored = true;
            }
          }
        } catch {
          // ignore corrupted draft
        }

        if (!restored) {
          setRemainingSec(res.exam.durationMin * 60);
        }
        if (res.questions[0]) {
          activeQuestionIdRef.current = res.questions[0].id;
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'โหลดข้อสอบไม่สำเร็จ');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [examId]);

  // Auto-save draft every time answers/flags/index change or every 15s
  useEffect(() => {
    if (loading || questions.length === 0 || submitting || !draftKey) return;
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          answers,
          flagged,
          remainingSec,
          elapsedSec,
          currentIndex,
          timeMap: timeSpentMapRef.current,
        })
      );
    } catch {
      // ignore storage quota
    }
  }, [answers, flagged, currentIndex, loading, questions.length, submitting, draftKey, remainingSec, elapsedSec]);

  useEffect(() => {
    const q = questions[currentIndex];
    activeQuestionIdRef.current = q ? q.id : null;
  }, [currentIndex, questions]);

  // 1-second timer tick for exam countdown + active question time tracking
  useEffect(() => {
    if (loading || questions.length === 0 || submitting) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      setRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
      const qId = activeQuestionIdRef.current;
      if (qId) {
        timeSpentMapRef.current[qId] = (timeSpentMapRef.current[qId] ?? 0) + 1;
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loading, questions.length, submitting]);

  const handleSubmit = async () => {
    if (submitting || questions.length === 0) return;
    setSubmitting(true);
    try {
      const payloadAnswers = questions.map((q) => ({
        questionId: q.id,
        selectedAnswer: answers[q.id] ?? '',
        timeSpentSec: Math.max(1, timeSpentMapRef.current[q.id] ?? 0),
        isFlagged: Boolean(flagged[q.id]),
      }));
      const res = await api.submitAttempt({
        examId: examId ?? null,
        mode: 'mock',
        subject: examSubject,
        title: examTitle,
        durationSec: elapsedSec,
        answers: payloadAnswers,
      });
      if (draftKey) localStorage.removeItem(draftKey);
      navigate(`/result/${res.attemptId}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ส่งคำตอบไม่สำเร็จ');
      setSubmitting(false);
    }
  };

  // Auto submit when time runs out
  useEffect(() => {
    if (!loading && questions.length > 0 && remainingSec === 0 && elapsedSec > 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void handleSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSec, loading, questions.length, elapsedSec]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
        กำลังเตรียมกระดาษข้อสอบ...
      </div>
    );
  }

  if (error || questions.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <p className="text-sm text-rose-600 dark:text-rose-400">
          {error || 'ชุดข้อสอบนี้ยังไม่มีคำถาม'}
        </p>
        <Link
          to="/dashboard"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับคลังข้อสอบ
        </Link>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const answeredCount = questions.filter((q) => (answers[q.id] ?? '').trim() !== '').length;
  const flaggedCount = questions.filter((q) => flagged[q.id]).length;
  const isLowTime = remainingSec <= 120;

  const toggleEliminate = (qId: string, key: string) => {
    setEliminated((prev) => ({
      ...prev,
      [qId]: {
        ...(prev[qId] ?? {}),
        [key]: !prev[qId]?.[key],
      },
    }));
  };

  const handleResetDraft = () => {
    if (!window.confirm('ล้างคำตอบที่ทำค้างไว้และเริ่มจับเวลาใหม่ตั้งแต่ต้น?')) return;
    if (draftKey) localStorage.removeItem(draftKey);
    window.location.reload();
  };

  return (
    <div className="space-y-5">
      {resumedNotice && (
        <div className="neat-card flex flex-wrap items-center justify-between gap-2 border-l-4 !border-l-[#16B1FF] px-4 py-2.5 text-xs">
          <span className="text-[#3A3541] dark:text-[#E7E3FC]">
            💾 ระบบกู้คืนคำตอบและเวลาที่ทำค้างไว้ให้อัตโนมัติ (Auto-Save)
          </span>
          <div className="flex items-center gap-3">
            <button
              onClick={handleResetDraft}
              className="font-semibold text-[#FF4C51] hover:underline"
            >
              เริ่มสอบใหม่
            </button>
            <button
              onClick={() => setResumedNotice(false)}
              className="font-semibold text-[#2457F5] dark:text-[#4E8BFF]"
            >
              ปิดแจ้งเตือน
            </button>
          </div>
        </div>
      )}
      {/* Top Sticky Exam Bar */}
      <div className="neat-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            title="ออกจากห้องสอบ"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                {examSubjectName}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                ตอบแล้ว {answeredCount}/{questions.length} ข้อ
              </span>
            </div>
            <h1 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
              {examTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-mono text-sm font-bold ${
              isLowTime
                ? 'animate-pulse bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatClock(remainingSec)}
          </div>

          <button
            onClick={() => setConfirmOpen(true)}
            disabled={submitting}
            className="neat-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            ส่งกระดาษคำตอบ
          </button>
        </div>
      </div>

      {/* Main Layout: Question Card + Navigator */}
      <div className="grid gap-5 lg:grid-cols-[1fr_290px]">
        {/* Question Area */}
        <div className="space-y-4">
          <div className="neat-card p-5 sm:p-6">
            {/* Meta Header */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white dark:bg-indigo-600">
                  ข้อที่ {currentIndex + 1} / {questions.length}
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  บท: {currentQ.topic}
                </span>
                <span className="rounded-lg bg-[#2457F5]/12 px-2.5 py-1 text-[11px] font-bold text-[#2457F5] dark:bg-[#4E8BFF]/20 dark:text-[#8BB4FF]">
                  {currentQ.questionType === 'numeric' ? 'อัตนัยระบายตัวเลข' : `ปรนัย ${currentQ.choices.length} ตัวเลือก`} · {currentQ.points} คะแนน
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                    currentQ.difficulty === 'easy'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                      : currentQ.difficulty === 'hard'
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                  }`}
                >
                  {currentQ.difficulty === 'easy'
                    ? 'ระดับง่าย'
                    : currentQ.difficulty === 'hard'
                      ? 'ระดับยาก'
                      : 'ระดับกลาง'}
                </span>
              </div>

              <button
                onClick={() =>
                  setFlagged((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  flagged[currentQ.id]
                    ? 'border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {flagged[currentQ.id] ? 'ปักธงทบทวนแล้ว' : 'ปักธงทบทวน'}
              </button>
            </div>

            {/* Optional Shared Passage */}
            {currentQ.passage && (
              <div className="mb-5 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-sm text-slate-800 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-slate-200">
                <MathContent text={currentQ.passage} />
              </div>
            )}

            {/* Question Content */}
            <div className="text-base text-slate-900 dark:text-slate-100">
              <MathContent text={currentQ.contentMd} />
            </div>

            {currentQ.imageUrl && (
              <div className="mt-4">
                <img
                  src={currentQ.imageUrl}
                  alt="ภาพประกอบโจทย์"
                  className="max-h-80 rounded-xl border border-slate-200 object-contain dark:border-slate-700"
                />
              </div>
            )}

            {/* Answer Input: MCQ or Numeric */}
            <div className="mt-6">
              {currentQ.questionType === 'numeric' ? (
                <div className="max-w-sm space-y-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    พิมพ์คำตอบตัวเลข (เช่น 14 หรือ 0.5)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={answers[currentQ.id] ?? ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [currentQ.id]: e.target.value }))
                    }
                    placeholder="กรอกตัวเลขคำตอบ..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-lg font-bold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-indigo-900"
                  />
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-slate-400">
                    คลิกตัวเลือกเพื่อตอบ · กดปุ่มขีดฆ่าด้านขวาเพื่อตัดช้อยส์ที่ไม่ใช่ทิ้ง
                  </p>
                  {currentQ.choices.map((c) => {
                    const isSelected = answers[currentQ.id] === c.key;
                    const isCrossed = Boolean(eliminated[currentQ.id]?.[c.key]);
                    return (
                      <div key={c.key} className="flex items-stretch gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [currentQ.id]: c.key }))
                          }
                          className={`flex flex-1 items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-all ${
                            isSelected
                              ? 'border-[#2457F5] bg-[#2457F5]/10 text-[#1E293B] ring-2 ring-[#2457F5]/20 dark:border-[#4E8BFF] dark:bg-[#2457F5]/25 dark:text-white dark:ring-[#4E8BFF]/30'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-[#2457F5]/50 hover:bg-[#F4F5FA] dark:border-[#E7E3FC]/12 dark:bg-[#28243D]/80 dark:text-[#E7E3FC] dark:hover:border-[#4E8BFF]/60 dark:hover:bg-[#3A3558]'
                          } ${isCrossed ? 'opacity-45 line-through' : ''}`}
                        >
                          <span
                            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              isSelected
                                ? 'bg-[#2457F5] text-white'
                                : 'bg-slate-100 text-slate-600 dark:bg-[#3A3558] dark:text-[#E7E3FC]'
                            }`}
                          >
                            {c.key}
                          </span>
                          <MathContent text={c.text} className="flex-1" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleEliminate(currentQ.id, c.key)}
                          title={isCrossed ? 'ยกเลิกขีดฆ่าตัวเลือก' : 'ขีดฆ่าตัดตัวเลือกนี้'}
                          className={`flex w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                            isCrossed
                              ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-400'
                              : 'border-slate-200 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:border-slate-700 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Strikethrough className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom Prev / Next Bar */}
            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
                ข้อก่อนหน้า
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  ข้อถัดไป
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  ตรวจทานและส่งคำตอบ
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Question Navigator */}
        <aside className="neat-card h-fit p-4">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            กระดาษคำตอบ (Navigator)
          </h2>

          <div className="mt-2 grid max-h-[420px] grid-cols-5 gap-2 overflow-y-auto p-1.5">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = (answers[q.id] ?? '').trim() !== '';
              const isFlagged = Boolean(flagged[q.id]);

              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentIndex(idx)}
                  className={`relative flex h-10 items-center justify-center rounded-xl text-xs font-bold transition-all ${
                    isCurrent
                      ? 'ring-2 ring-[#4E8BFF] ring-offset-2 ring-offset-white dark:ring-offset-[#312D4B]'
                      : ''
                  } ${
                    isAnswered
                      ? 'neat-gradient text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#E7E3FC]/14 dark:bg-[#28243D] dark:text-[#E7E3FC]/85 dark:hover:bg-[#3A3558]'
                  }`}
                >
                  {idx + 1}
                  {isFlagged && (
                    <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-amber-400 dark:border-slate-900" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
                ตอบแล้ว
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{answeredCount} ข้อ</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                ยังไม่ตอบ
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {questions.length - answeredCount} ข้อ
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                ปักธงทบทวน
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{flaggedCount} ข้อ</span>
            </div>
          </div>
        </aside>
      </div>

      {/* Confirm Submit Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B172B]/65 p-4 backdrop-blur-xs">
          <div className="neat-card w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ยืนยันส่งกระดาษคำตอบ?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ตอบแล้ว {answeredCount} จาก {questions.length} ข้อ (ปักธงไว้ {flaggedCount} ข้อ)
                </p>
              </div>
            </div>

            {answeredCount < questions.length && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                ยังมีอีก <strong>{questions.length - answeredCount} ข้อ</strong> ที่ยังไม่ได้เลือกคำตอบ คุณต้องการส่งเลยหรือไม่?
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                กลับไปตรวจทาน
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? 'กำลังตรวจคะแนน...' : 'ยืนยันส่งและดูเฉลย'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
