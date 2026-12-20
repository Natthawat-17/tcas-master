import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Flag,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import type { QuestionItem, SubjectMeta } from '../types';
import { MathContent } from '../components/MathContent';

interface CheckedState {
  isCorrect: boolean;
  correctAnswer: string;
  explanationMd: string;
}

export function TopicDrillPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<SubjectMeta[]>([]);
  const [topicsBySubject, setTopicsBySubject] = useState<
    Record<string, Array<{ topic: string; count: number }>>
  >({});
  const [generatorTopics, setGeneratorTopics] = useState<Record<string, string[]>>({});
  const [drillSource, setDrillSource] = useState<'bank' | 'endless'>('bank');

  const [selectedSubject, setSelectedSubject] = useState(
    () => searchParams.get('subject') || 'ALL'
  );
  const [selectedTopic, setSelectedTopic] = useState(() => searchParams.get('topic') || 'ALL');
  const [difficulty, setDifficulty] = useState('ALL');
  const [limit, setLimit] = useState(10);
  const [onlyWrong, setOnlyWrong] = useState(() => searchParams.get('onlyWrong') === '1');

  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, CheckedState>>({});
  const [hintShown, setHintShown] = useState<Record<string, boolean>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [checking, setChecking] = useState(false);
  const [savingSession, setSavingSession] = useState(false);

  const timeMapRef = useRef<Record<string, number>>({});
  const elapsedRef = useRef(0);
  const autoStartedRef = useRef(false);

  useEffect(() => {
    api
      .getMeta()
      .then((m) => {
        setSubjects(m.subjects);
        setTopicsBySubject(m.topicsBySubject);
        setGeneratorTopics(m.generatorTopics ?? {});
      })
      .catch(() => {});
  }, []);

  const supportsEndless = (() => {
    if (onlyWrong) return false;
    if (selectedSubject === 'ALL') return true;
    const topics = generatorTopics[selectedSubject];
    if (!topics || topics.length === 0) return false;
    if (selectedTopic === 'ALL') return true;
    return topics.includes(selectedTopic);
  })();

  const startDrill = async (opts?: {
    subject?: string;
    topic?: string;
    onlyWrong?: boolean;
    source?: 'bank' | 'endless';
  }) => {
    const subj = opts?.subject ?? selectedSubject;
    const top = opts?.topic ?? selectedTopic;
    const wrongFlag = opts?.onlyWrong ?? onlyWrong;
    const src = opts?.source ?? drillSource;

    setLoading(true);
    setError(null);
    try {
      const res =
        src === 'endless' && !wrongFlag
          ? await api.generateDrillQuestions({
              subject: subj,
              topic: top,
              difficulty,
              limit,
            })
          : await api.getDrillQuestions({
              subject: subj === 'ALL' ? undefined : subj,
              topic: top === 'ALL' ? undefined : top,
              difficulty: difficulty === 'ALL' ? undefined : difficulty,
              onlyWrong: wrongFlag,
              limit,
            });
      if (res.questions.length === 0) {
        setError(
          wrongFlag
            ? 'ยังไม่มีข้อที่เคยตอบผิดหรือปักธงตามเงื่อนไขนี้ ลองทำข้อสอบในคลังก่อนนะ!'
            : 'ไม่พบข้อสอบที่ตรงกับตัวกรองนี้ ลองเปลี่ยนบทหรือความยากดูครับ'
        );
        setLoading(false);
        return;
      }
      setQuestions(res.questions);
      setCurrentIndex(0);
      setAnswers({});
      setCheckedMap({});
      setHintShown({});
      setFlagged({});
      timeMapRef.current = {};
      elapsedRef.current = 0;
      setStarted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'โหลดชุดฝึกไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (searchParams.get('autoStart') === '1' && !autoStartedRef.current) {
      autoStartedRef.current = true;
      void startDrill({
        subject: searchParams.get('subject') || 'ALL',
        topic: searchParams.get('topic') || 'ALL',
        onlyWrong: searchParams.get('onlyWrong') === '1',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track time spent on active question while unanswered
  useEffect(() => {
    if (!started || questions.length === 0) return;
    const currentQ = questions[currentIndex];
    const timer = window.setInterval(() => {
      elapsedRef.current += 1;
      if (currentQ && !checkedMap[currentQ.id]) {
        timeMapRef.current[currentQ.id] = (timeMapRef.current[currentQ.id] ?? 0) + 1;
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [started, questions, currentIndex, checkedMap]);

  const handleCheckCurrent = async () => {
    const q = questions[currentIndex];
    const ans = (answers[q.id] ?? '').trim();
    if (!ans || checking) return;
    setChecking(true);
    try {
      const res = await api.checkSingleAnswer(q.id, ans);
      setCheckedMap((prev) => ({
        ...prev,
        [q.id]: {
          isCorrect: res.isCorrect,
          correctAnswer: res.correctAnswer,
          explanationMd: res.explanationMd,
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ตรวจคำตอบไม่สำเร็จ');
    } finally {
      setChecking(false);
    }
  };

  const handleFinishDrill = async () => {
    if (savingSession) return;
    setSavingSession(true);
    try {
      const subjName =
        selectedSubject === 'ALL'
          ? 'รวมหลายวิชา'
          : subjects.find((s) => s.code === selectedSubject)?.shortName ?? selectedSubject;
      const drillTitle = onlyWrong
        ? `ซ่อมข้อผิด (${subjName})`
        : selectedTopic !== 'ALL'
          ? `ฝึกแยกบท: ${selectedTopic} (${subjName})`
          : `ฝึกแยกวิชา: ${subjName}`;

      const res = await api.submitAttempt({
        examId: null,
        mode: onlyWrong ? 'wrong_review' : 'drill',
        subject: selectedSubject === 'ALL' ? questions[0]?.subject : selectedSubject,
        title: drillTitle,
        durationSec: elapsedRef.current,
        answers: questions.map((q) => ({
          questionId: q.id,
          selectedAnswer: answers[q.id] ?? '',
          timeSpentSec: Math.max(1, timeMapRef.current[q.id] ?? 0),
          isFlagged: Boolean(flagged[q.id]),
        })),
      });
      navigate(`/result/${res.attemptId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกผลการฝึกไม่สำเร็จ');
      setSavingSession(false);
    }
  };

  const availableTopics =
    selectedSubject === 'ALL'
      ? Object.values(topicsBySubject).flat()
      : topicsBySubject[selectedSubject] ?? [];

  if (!started) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 py-4">
        <div className="neat-card p-6">
          <div className="flex items-center gap-3">
            <div className="neat-gradient flex h-11 w-11 items-center justify-center rounded-xl text-white">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                โหมดฝึกแยกบท (Topic Drill)
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                เจาะฝึกเฉพาะบทที่ยังไม่แม่น มีคำใบ้และเฉลยละเอียดทันทีทีละข้อ พร้อมอัปเดตกราฟจุดแข็ง-จุดอ่อน
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                เลือกวิชา
              </label>
              <select
                value={selectedSubject}
                onChange={(e) => {
                  setSelectedSubject(e.target.value);
                  setSelectedTopic('ALL');
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="ALL">ทุกวิชา (สุ่มรวม)</option>
                {subjects.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                เลือกบทเรียน (Topic)
              </label>
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="ALL">ทุกบทเรียน</option>
                {availableTopics.map((t, i) => {
                  const hasGen =
                    selectedSubject !== 'ALL' &&
                    (generatorTopics[selectedSubject] ?? []).includes(t.topic);
                  return (
                    <option key={`${t.topic}-${i}`} value={t.topic}>
                      {t.topic} ({t.count} ข้อ{hasGen ? ' + ∞ สุ่มสร้างเพิ่มได้' : ''})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                ระดับความยาก
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="ALL">ทุกระดับ</option>
                <option value="easy">ง่าย (พื้นฐาน)</option>
                <option value="medium">กลาง (แนวข้อสอบจริง)</option>
                <option value="hard">ยาก (ข้อปราบเซียน)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                จำนวนข้อต่อรอบ
              </label>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {[5, 10, 15, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} ข้อ
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            <input
              type="checkbox"
              checked={onlyWrong}
              onChange={(e) => setOnlyWrong(e.target.checked)}
              className="h-4 w-4 rounded accent-amber-600"
            />
            ดึงเฉพาะข้อที่เคยตอบผิดหรือปักธงไว้ (โหมดล้างจุดอ่อน)
          </label>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => {
                setDrillSource('bank');
                void startDrill({ source: 'bank' });
              }}
              disabled={loading}
              className="neat-btn-primary flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-xs font-bold disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {loading && drillSource === 'bank' ? 'กำลังจัดชุดข้อสอบ...' : 'ฝึกจากคลังข้อสอบ'}
            </button>

            <button
              onClick={() => {
                setDrillSource('endless');
                void startDrill({ source: 'endless' });
              }}
              disabled={loading || !supportsEndless}
              title={
                supportsEndless
                  ? 'สุ่มสร้างโจทย์คำนวณตัวเลขใหม่พร้อมเฉลย LaTeX ไม่จำกัดข้อ!'
                  : 'โหมดสร้างโจทย์อัตโนมัติรองรับวิชาคำนวณ (TGAT2, TPAT3, คณิต 1-2, ฟิสิกส์, เคมี)'
              }
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#56CA00] px-4 py-3 text-xs font-bold text-white shadow-sm shadow-[#56CA00]/30 transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Sparkles className="h-4 w-4" />
              {loading && drillSource === 'endless'
                ? 'กำลังสร้างโจทย์ใหม่...'
                : 'สร้างโจทย์คำนวณใหม่ (∞ ไม่ซ้ำ)'}
            </button>
          </div>
          {!supportsEndless && !onlyWrong && (
            <p className="mt-2 text-center text-[11px] text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
              * บทนี้เป็นโจทย์ภาษา/เนื้อหา กด <strong>"ฝึกจากคลังข้อสอบ"</strong> ได้เลย (โหมดสร้างโจทย์ใหม่ ∞ รองรับบทคำนวณใน TGAT2, TPAT3, คณิต 1-2, ฟิสิกส์, เคมี)
            </p>
          )}
        </div>
      </div>
    );
  }

  const q = questions[currentIndex];
  const checked = checkedMap[q.id];
  const checkedCount = Object.keys(checkedMap).length;
  const correctSoFar = Object.values(checkedMap).filter((c) => c.isCorrect).length;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Progress Header */}
      <div className="neat-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setStarted(false)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-[#E7E3FC]/15 dark:text-[#E7E3FC]/80 dark:hover:bg-[#3A3558]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            เปลี่ยนชุดฝึก
          </button>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            ข้อ {currentIndex + 1} / {questions.length}
          </span>
          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            ถูกแล้ว {correctSoFar}/{checkedCount}
          </span>
        </div>

        <button
          onClick={handleFinishDrill}
          disabled={savingSession}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {savingSession ? 'กำลังบันทึก...' : 'จบการฝึกและบันทึกสถิติ'}
        </button>
      </div>

      {/* Progress Bar */}
      <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-indigo-600 transition-all"
          style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="neat-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
              {q.subjectName || q.subject}
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {q.topic}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {q.hint && (
              <button
                onClick={() => setHintShown((p) => ({ ...p, [q.id]: !p[q.id] }))}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {hintShown[q.id] ? 'ซ่อนคำใบ้' : 'ดูคำใบ้'}
              </button>
            )}
            <button
              onClick={() => setFlagged((p) => ({ ...p, [q.id]: !p[q.id] }))}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                flagged[q.id]
                  ? 'border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              ปักธง
            </button>
          </div>
        </div>

        {q.passage && (
          <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-sm text-slate-800 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-slate-200">
            <MathContent text={q.passage} />
          </div>
        )}

        <div className="text-base text-slate-900 dark:text-slate-100">
          <MathContent text={q.contentMd} />
        </div>

        {hintShown[q.id] && q.hint && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            <strong>💡 คำใบ้:</strong> {q.hint}
          </div>
        )}

        {/* Choices or Numeric */}
        <div className="mt-5">
          {q.questionType === 'numeric' ? (
            <input
              type="text"
              inputMode="decimal"
              disabled={Boolean(checked)}
              value={answers[q.id] ?? ''}
              onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
              placeholder="กรอกคำตอบตัวเลข..."
              className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          ) : (
            <div className="space-y-2.5">
              {q.choices.map((c) => {
                const selected = answers[q.id] === c.key;
                let cls =
                  'border-slate-200 bg-white text-slate-800 hover:border-[#2457F5]/50 hover:bg-[#F4F5FA] dark:border-[#E7E3FC]/12 dark:bg-[#28243D]/80 dark:text-[#E7E3FC] dark:hover:border-[#4E8BFF]/60 dark:hover:bg-[#3A3558]';
                if (checked) {
                  if (c.key === checked.correctAnswer) {
                    cls =
                      'border-[#56CA00] bg-[#56CA00]/12 text-[#235700] dark:border-[#56CA00] dark:bg-[#56CA00]/20 dark:text-[#D5FFAF]';
                  } else if (selected && !checked.isCorrect) {
                    cls =
                      'border-[#FF4C51] bg-[#FF4C51]/12 text-[#8C1D20] dark:border-[#FF4C51] dark:bg-[#FF4C51]/20 dark:text-[#FFC2C4]';
                  }
                } else if (selected) {
                  cls =
                    'border-[#2457F5] bg-[#2457F5]/10 text-[#1E293B] ring-2 ring-[#2457F5]/20 dark:border-[#4E8BFF] dark:bg-[#2457F5]/25 dark:text-white dark:ring-[#4E8BFF]/30';
                }

                return (
                  <button
                    key={c.key}
                    type="button"
                    disabled={Boolean(checked)}
                    onClick={() => setAnswers((p) => ({ ...p, [q.id]: c.key }))}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-all ${cls}`}
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      {c.key}
                    </span>
                    <MathContent text={c.text} className="flex-1" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Instant Explanation Box */}
        {checked && (
          <div
            className={`mt-5 rounded-xl border p-4 text-xs ${
              checked.isCorrect
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
            }`}
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-sm font-bold">
              {checked.isCorrect ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  ถูกต้อง! ยอดเยี่ยมมาก
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                  ยังไม่ถูก — คำตอบที่ถูกต้องคือ {checked.correctAnswer}
                </>
              )}
            </div>
            <MathContent text={checked.explanationMd} />
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
          {!checked ? (
            <button
              onClick={handleCheckCurrent}
              disabled={!(answers[q.id] ?? '').trim() || checking}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              {checking ? 'กำลังตรวจ...' : 'ตรวจคำตอบข้อนี้'}
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              บันทึกคำตอบแล้ว · พร้อมไปข้อถัดไป
            </span>
          )}

          {currentIndex < questions.length - 1 ? (
            <button
              onClick={() => setCurrentIndex((i) => i + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              ข้อถัดไป
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={handleFinishDrill}
              disabled={savingSession}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              สรุปผลและอัปเดตจุดอ่อน
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
