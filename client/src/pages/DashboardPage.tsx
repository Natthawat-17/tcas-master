import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Layers,
  Play,
  Printer,
  Search,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { api } from '../api/client';
import type { AnalyticsOverview, AttemptSummary, AuthSession, ExamSummary } from '../types';
import { CircularProgress } from '../components/CircularProgress';

interface DashboardPageProps {
  session: AuthSession;
}

export function DashboardPage({ session }: DashboardPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'OFFICIAL' | 'TGAT' | 'TPAT' | 'ALEVEL'>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [trackFilter, setTrackFilter] = useState<'ALL' | 'sci' | 'arts'>('ALL');
  const [search, setSearch] = useState('');

  // Sync URL query params from Sidebar / Topbar search
  useEffect(() => {
    const cat = searchParams.get('cat');
    const q = searchParams.get('q');
    if (cat === 'OFFICIAL' || cat === 'TGAT' || cat === 'TPAT' || cat === 'ALEVEL') {
      setCategoryFilter(cat);
      setSubjectFilter('ALL');
    } else if (!cat) {
      setCategoryFilter('ALL');
    }
    if (q !== null) {
      setSearch(q);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    Promise.all([api.getExams(), api.getAnalyticsOverview(), api.getAttempts()])
      .then(([exRes, anRes, atRes]) => {
        if (!active) return;
        setExams(exRes.exams);
        setAnalytics(anRes);
        setAttempts(atRes.attempts.slice(0, 6));
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalQuestionsBank = useMemo(
    () => exams.reduce((sum, e) => sum + e.questionCount, 0),
    [exams]
  );

  const uniqueSubjects = useMemo(() => {
    const map = new Map<string, { code: string; shortName: string; color: string; count: number }>();
    for (const e of exams) {
      const existing = map.get(e.subject);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(e.subject, { code: e.subject, shortName: e.shortName, color: e.color, count: 1 });
      }
    }
    return Array.from(map.values());
  }, [exams]);

  const filteredExams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exams.filter((e) => {
      if (categoryFilter === 'OFFICIAL' && !e.id.startsWith('official-full-')) return false;
      if (
        categoryFilter !== 'ALL' &&
        categoryFilter !== 'OFFICIAL' &&
        e.category !== categoryFilter
      ) {
        return false;
      }
      if (subjectFilter !== 'ALL' && e.subject !== subjectFilter) return false;
      if (trackFilter === 'sci' && e.track === 'arts') return false;
      if (trackFilter === 'arts' && e.track === 'sci') return false;
      if (q) {
        const hay = `${e.title} ${e.subjectName} ${e.shortName} ${e.topics.join(' ')} ${e.year}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exams, categoryFilter, subjectFilter, trackFilter, search]);

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
        กำลังโหลดแดชบอร์ดและคลังข้อสอบ TCAS...
      </div>
    );
  }

  if (error) {
    return <div className="py-16 text-center text-sm text-[#FF4C51]">{error}</div>;
  }

  const summary = analytics?.summary;
  const strongTopics = (analytics?.topicStats ?? [])
    .filter((t) => t.accuracy >= 70)
    .sort((a, b) => b.accuracy - a.accuracy)
    .slice(0, 4);
  const weakTopics = (analytics?.topicStats ?? [])
    .filter((t) => t.accuracy < 70)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 4);

  const subjectHighlights = (analytics?.subjectStats ?? [])
    .slice()
    .sort((a, b) => b.attempted - a.attempted || b.accuracy - a.accuracy)
    .slice(0, 5);

  const recommendedExam = exams.find((e) => e.progress.attempts === 0) ?? exams[0];

  return (
    <div className="space-y-6">
      {/* ROW 1: NEATLAB Welcome Gamification Card + 4-Tile Statistics Card */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Congratulations / Hero Card (4 cols) */}
        <div className="neat-card relative overflow-hidden p-5 lg:col-span-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-base font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                สวัสดี {session.displayName}! 🎉
              </h1>
              <p className="mt-0.5 text-xs text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
                {summary?.totalAnswered
                  ? `ความแม่นยำสะสมจาก ${summary.totalAttempts} รอบสอบ`
                  : 'คลังข้อสอบ TCAS พร้อมฝึกทันทีครบ 12 วิชา'}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFB400]/16 text-[#FFB400]">
              <Trophy className="h-6 w-6" />
            </div>
          </div>

          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-[#2457F5] dark:text-[#4E8BFF]">
              {summary?.totalAnswered ? `${summary.overallAccuracy}%` : `${totalQuestionsBank} ข้อ`}
            </span>
            <span className="text-xs font-medium text-[#56CA00]">
              {summary?.totalAnswered
                ? `ถูก ${summary.totalCorrect}/${summary.totalAnswered} ข้อ`
                : `${exams.length} ชุดข้อสอบ`}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {recommendedExam && (
              <Link
                to={`/exam/${recommendedExam.id}`}
                className="neat-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                เริ่มทำข้อสอบทันที
              </Link>
            )}
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 rounded-lg bg-[#2457F5]/10 px-3 py-2 text-xs font-semibold text-[#2457F5] hover:bg-[#2457F5]/16 dark:bg-[#4E8BFF]/16 dark:text-[#8BB4FF]"
            >
              ดูวิเคราะห์
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* NEATLAB Statistics 4-Tile Card (8 cols) */}
        <div className="neat-card flex flex-col justify-between p-5 lg:col-span-8">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                ภาพรวมความพร้อม TCAS
              </h2>
              <p className="mt-0.5 text-xs text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
                คลังพร้อมฝึก <strong className="text-[#3A3541] dark:text-[#E7E3FC]">{exams.length} ชุด ({totalQuestionsBank} ข้อ)</strong> · อัปเดตสถิติอัตโนมัติทุกครั้งที่ส่งตรวจ
              </p>
            </div>
            <Link
              to="/drill"
              className="hidden items-center gap-1 rounded-lg border border-[#3A3541]/12 px-3 py-1.5 text-xs font-semibold text-[#3A3541]/75 hover:border-[#2457F5] hover:text-[#2457F5] sm:inline-flex dark:border-[#E7E3FC]/14 dark:text-[#E7E3FC]/80"
            >
              <Target className="h-3.5 w-3.5" />
              ฝึกแยกบท
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2457F5] text-white shadow-sm shadow-[#2457F5]/30">
                <Layers className="h-5 w-5" />
              </span>
              <div>
                <div className="text-[11px] text-[#3A3541]/60 dark:text-[#E7E3FC]/60">ชุดข้อสอบ</div>
                <div className="text-lg font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                  {exams.length} ชุด
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#56CA00] text-white shadow-sm shadow-[#56CA00]/30">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <div>
                <div className="text-[11px] text-[#3A3541]/60 dark:text-[#E7E3FC]/60">บทจุดแข็ง</div>
                <div className="text-lg font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                  {summary?.strongTopics ?? 0} บท
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFB400] text-white shadow-sm shadow-[#FFB400]/30">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <div className="text-[11px] text-[#3A3541]/60 dark:text-[#E7E3FC]/60">บทต้องซ่อม</div>
                <div className="text-lg font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                  {(summary?.weakTopics ?? 0) + (summary?.moderateTopics ?? 0)} บท
                </div>
              </div>
            </div>

            <Link to="/mistakes" className="group flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#16B1FF] text-white shadow-sm shadow-[#16B1FF]/30 transition-transform group-hover:scale-105">
                <BookmarkCheck className="h-5 w-5" />
              </span>
              <div>
                <div className="text-[11px] text-[#3A3541]/60 dark:text-[#E7E3FC]/60">คลังข้อผิด</div>
                <div className="text-lg font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                  {summary?.activeWrongCount ?? 0} ข้อ
                </div>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* ROW 2: NEATLAB Deposit/Withdraw Split Card (Strengths vs Weaknesses) + Team Members Style Subject Rings */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Split Card: Strengths | Weaknesses (7 cols) */}
        <div className="neat-card grid divide-y divide-[#3A3541]/10 md:grid-cols-2 md:divide-x md:divide-y-0 lg:col-span-7 dark:divide-[#E7E3FC]/10">
          {/* Left: Strengths */}
          <div className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                จุดแข็ง (Strengths)
              </h3>
              <Link
                to="/analytics"
                className="text-xs font-semibold text-[#2457F5] hover:underline dark:text-[#4E8BFF]"
              >
                ดูทั้งหมด
              </Link>
            </div>
            {strongTopics.length === 0 ? (
              <div className="rounded-xl bg-[#F4F5FA] p-5 text-center text-xs text-[#3A3541]/55 dark:bg-[#28243D]/70 dark:text-[#E7E3FC]/55">
                ทำข้อสอบอย่างน้อย 1 ชุดเพื่อแสดงบทจุดแข็ง (≥ 70%)
              </div>
            ) : (
              <div className="space-y-3.5">
                {strongTopics.map((t) => (
                  <div
                    key={`str-${t.subject}-${t.topic}`}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                        style={{ backgroundColor: t.color }}
                      >
                        {t.subjectName.slice(0, 4)}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#3A3541] dark:text-[#E7E3FC]">
                          {t.topic}
                        </div>
                        <div className="text-[11px] text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
                          {t.subjectName} · ถูก {t.correct}/{t.attempted}
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-[#56CA00]">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      {t.accuracy}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Weaknesses */}
          <div className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                จุดอ่อนต้องซ่อม (Weaknesses)
              </h3>
              <Link
                to="/drill"
                className="text-xs font-semibold text-[#FF4C51] hover:underline"
              >
                ฝึกซ่อมเลย
              </Link>
            </div>
            {weakTopics.length === 0 ? (
              <div className="rounded-xl bg-[#F4F5FA] p-5 text-center text-xs text-[#3A3541]/55 dark:bg-[#28243D]/70 dark:text-[#E7E3FC]/55">
                {summary?.totalAnswered
                  ? 'เยี่ยมมาก! ยังไม่มีบทที่ต่ำกว่า 70% 🎉'
                  : 'ระบบจะดึงบทที่ควรรีบซ่อมมาขึ้นที่นี่ให้อัตโนมัติ'}
              </div>
            ) : (
              <div className="space-y-3.5">
                {weakTopics.map((t) => (
                  <div
                    key={`wk-${t.subject}-${t.topic}`}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FF4C51]/14 text-xs font-bold text-[#FF4C51]">
                        !
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#3A3541] dark:text-[#E7E3FC]">
                          {t.topic}
                        </div>
                        <div className="text-[11px] text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
                          {t.subjectName} · {t.avgTimeSec} วิ/ข้อ
                        </div>
                      </div>
                    </div>
                    <Link
                      to={`/drill?subject=${encodeURIComponent(t.subject)}&topic=${encodeURIComponent(t.topic)}&autoStart=1`}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#FF4C51]/12 px-2 py-1 text-xs font-bold text-[#FF4C51] hover:bg-[#FF4C51]/20"
                    >
                      <ArrowDownRight className="h-3.5 w-3.5" />
                      {t.accuracy}%
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Subject Mastery Rings Card (exact NEATLAB Team Members Table style, 5 cols) */}
        <div className="neat-card p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
              ความแม่นยำรายวิชา
            </h3>
            <Link
              to="/analytics"
              className="text-xs font-semibold text-[#2457F5] hover:underline dark:text-[#4E8BFF]"
            >
              เรดาร์ & เป้าหมาย →
            </Link>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-[#3A3541]/8 pb-2 text-[10.5px] font-bold uppercase tracking-wider text-[#3A3541]/45 dark:border-[#E7E3FC]/8 dark:text-[#E7E3FC]/45">
              <span>วิชา</span>
              <span className="text-right">ถูก/ทำ</span>
              <span className="w-10 text-center">ผล</span>
            </div>
            {subjectHighlights.map((s) => {
              const ringColor =
                s.attempted === 0
                  ? '#94a3b8'
                  : s.accuracy >= 80
                    ? '#56CA00'
                    : s.accuracy >= 50
                      ? '#FFB400'
                      : '#FF4C51';
              return (
                <div
                  key={s.code}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                      style={{ backgroundColor: s.color }}
                    >
                      {s.category === 'ALEVEL' ? 'AL' : s.category.slice(0, 2)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#3A3541] dark:text-[#E7E3FC]">
                        {s.shortName}
                      </div>
                      <div className="text-[10.5px] text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
                        {s.targetScore ? `เป้า ${s.targetScore}%` : s.category}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs font-semibold text-[#3A3541]/75 dark:text-[#E7E3FC]/75">
                    {s.correct}/{s.attempted}
                  </div>
                  <div className="flex w-10 justify-center">
                    <CircularProgress value={s.accuracy} size={32} strokeWidth={3.5} color={ringColor} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ROW 3: Exam Bank Filter Card */}
      <div className="neat-card space-y-3 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'OFFICIAL', 'TGAT', 'TPAT', 'ALEVEL'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setCategoryFilter(cat);
                  setSubjectFilter('ALL');
                  if (cat === 'ALL') setSearchParams({});
                  else setSearchParams({ cat });
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  categoryFilter === cat
                    ? cat === 'OFFICIAL'
                      ? 'bg-[#56CA00] text-white shadow-sm shadow-[#56CA00]/30'
                      : 'neat-gradient text-white'
                    : cat === 'OFFICIAL'
                      ? 'bg-[#56CA00]/14 text-[#3F9600] hover:bg-[#56CA00]/22 dark:text-[#7CE02B]'
                      : 'bg-[#F4F5FA] text-[#3A3541]/75 hover:bg-[#3A3541]/8 dark:bg-[#28243D] dark:text-[#E7E3FC]/75 dark:hover:bg-white/10'
                }`}
              >
                {cat === 'ALL'
                  ? `ทุกหมวด (${exams.length} ชุด)`
                  : cat === 'OFFICIAL'
                    ? '🎯 สนามสอบ ทปอ. เต็มฉบับ (12)'
                    : cat === 'ALEVEL'
                      ? 'A-Level'
                      : cat}
              </button>
            ))}

            <div className="mx-1 hidden h-5 w-px bg-[#3A3541]/12 sm:block dark:bg-[#E7E3FC]/12" />

            {([
              { id: 'ALL', label: 'ทุกสาย' },
              { id: 'sci', label: 'สายวิทย์-คณิต' },
              { id: 'arts', label: 'สายศิลป์' },
            ] as const).map((tr) => (
              <button
                key={tr.id}
                onClick={() => {
                  setTrackFilter(tr.id);
                  setSubjectFilter('ALL');
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  trackFilter === tr.id
                    ? 'bg-[#2457F5]/14 text-[#2457F5] dark:bg-[#4E8BFF]/20 dark:text-[#8BB4FF]'
                    : 'text-[#3A3541]/65 hover:bg-[#3A3541]/5 dark:text-[#E7E3FC]/65 dark:hover:bg-white/5'
                }`}
              >
                {tr.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#3A3541]/45 dark:text-[#E7E3FC]/45" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="กรองชื่อชุด, วิชา, บทเรียน..."
              className="w-full rounded-lg border border-[#3A3541]/14 bg-[#F4F5FA] py-2 pl-9 pr-3 text-xs text-[#3A3541] outline-none focus:border-[#2457F5] focus:bg-white dark:border-[#E7E3FC]/14 dark:bg-[#28243D] dark:text-[#E7E3FC] dark:focus:bg-[#312D4B]"
            />
          </div>
        </div>

        {/* Subject Quick Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#3A3541]/8 pt-3 dark:border-[#E7E3FC]/8">
          <button
            onClick={() => setSubjectFilter('ALL')}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
              subjectFilter === 'ALL'
                ? 'bg-[#2457F5]/14 text-[#2457F5] dark:bg-[#4E8BFF]/20 dark:text-[#8BB4FF]'
                : 'text-[#3A3541]/60 hover:bg-[#3A3541]/5 dark:text-[#E7E3FC]/60 dark:hover:bg-white/5'
            }`}
          >
            ทุกวิชา (12)
          </button>
          {uniqueSubjects.map((s) => (
            <button
              key={s.code}
              onClick={() => {
                setSubjectFilter(s.code);
                setCategoryFilter('ALL');
                setTrackFilter('ALL');
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                subjectFilter === s.code
                  ? 'bg-[#2457F5] text-white'
                  : 'border border-[#3A3541]/12 text-[#3A3541]/75 hover:border-[#2457F5]/40 dark:border-[#E7E3FC]/14 dark:text-[#E7E3FC]/75'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: subjectFilter === s.code ? '#ffffff' : s.color }}
              />
              {s.shortName} ({s.count})
            </button>
          ))}
        </div>
      </div>

      {/* ROW 4: Exam Cards Grid (NEATLAB Clean Elevated Paper Cards) */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredExams.map((exam) => {
          const done = exam.progress.attempts > 0;
          const badgeStyle =
            exam.progress.bestPct >= 80
              ? 'bg-[#56CA00]/15 text-[#43A000] dark:text-[#7CE02B]'
              : exam.progress.bestPct >= 50
                ? 'bg-[#FFB400]/16 text-[#C78A00] dark:text-[#FFCA4A]'
                : 'bg-[#FF4C51]/14 text-[#FF4C51]';

          return (
            <div
              key={exam.id}
              className="neat-card flex flex-col justify-between p-5 transition-transform duration-150 hover:-translate-y-0.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[10px] font-bold text-white shadow-xs"
                      style={{ backgroundColor: exam.color }}
                    >
                      {exam.category === 'ALEVEL' ? 'AL' : exam.category.slice(0, 2)}
                    </span>
                    <div>
                      <div className="text-xs font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                        {exam.shortName}
                      </div>
                      <div className="text-[10.5px] text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
                        ปี {exam.year} · {exam.questionCount} ข้อ
                      </div>
                    </div>
                  </div>

                  {done ? (
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeStyle}`}>
                      <Sparkles className="h-3 w-3" />
                      {exam.progress.bestPct}%
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#2457F5]/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#2457F5] dark:bg-[#4E8BFF]/16 dark:text-[#8BB4FF]">
                      ยังไม่เคยทำ
                    </span>
                  )}
                </div>

                <h3 className="mt-3.5 text-sm font-bold leading-snug text-[#3A3541] dark:text-[#E7E3FC]">
                  {exam.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
                  {exam.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {exam.topics.slice(0, 3).map((t) => (
                    <span
                      key={t}
                      className="rounded-md bg-[#F4F5FA] px-2 py-0.5 text-[10.5px] font-medium text-[#3A3541]/70 dark:bg-[#28243D] dark:text-[#E7E3FC]/70"
                    >
                      {t}
                    </span>
                  ))}
                  {exam.topics.length > 3 && (
                    <span className="px-1 py-0.5 text-[10.5px] text-[#3A3541]/45 dark:text-[#E7E3FC]/45">
                      +{exam.topics.length - 3} บท
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 border-t border-[#3A3541]/8 pt-3.5 dark:border-[#E7E3FC]/8">
                <div className="mb-3 flex items-center justify-between text-[11px] text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#16B1FF]" />
                    จับเวลา {exam.durationMin} นาที
                  </span>
                  <span className="flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5 text-[#2457F5] dark:text-[#4E8BFF]" />
                    ทำแล้ว {exam.progress.attempts} ครั้ง
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/exam/${exam.id}`}
                    className="neat-btn-primary flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {done ? 'ทำใหม่อีกครั้ง' : 'เริ่มจับเวลาสอบ'}
                  </Link>
                  <Link
                    to={`/drill?subject=${encodeURIComponent(exam.subject)}`}
                    title="ฝึกแยกบทวิชานี้"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#3A3541]/14 text-[#3A3541]/70 hover:border-[#2457F5] hover:text-[#2457F5] dark:border-[#E7E3FC]/14 dark:text-[#E7E3FC]/75"
                  >
                    <Target className="h-4 w-4" />
                  </Link>
                  <Link
                    to={`/print/${exam.id}`}
                    title="พิมพ์ชีทข้อสอบ PDF"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#3A3541]/14 text-[#3A3541]/70 hover:border-[#2457F5] hover:text-[#2457F5] dark:border-[#E7E3FC]/14 dark:text-[#E7E3FC]/75"
                  >
                    <Printer className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredExams.length === 0 && (
        <div className="neat-card p-10 text-center text-sm text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
          ไม่พบชุดข้อสอบที่ตรงกับเงื่อนไขการค้นหา
        </div>
      )}

      {/* ROW 5: NEATLAB Activity Timeline Card (Recent Attempts) */}
      {attempts.length > 0 && (
        <div className="neat-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
              Activity Timeline — ประวัติการฝึกทำล่าสุด
            </h2>
            <Link
              to="/analytics"
              className="text-xs font-semibold text-[#2457F5] hover:underline dark:text-[#4E8BFF]"
            >
              ดูรายงานวิเคราะห์เต็ม →
            </Link>
          </div>
          <div className="relative space-y-4 pl-5 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-[2px] before:bg-[#3A3541]/10 dark:before:bg-[#E7E3FC]/10">
            {attempts.map((a) => {
              const dotColor =
                a.accuracy >= 80
                  ? 'bg-[#56CA00]'
                  : a.accuracy >= 50
                    ? 'bg-[#FFB400]'
                    : 'bg-[#FF4C51]';
              return (
                <div
                  key={a.id}
                  className="relative flex flex-col justify-between gap-2 sm:flex-row sm:items-center"
                >
                  <span
                    className={`absolute -left-5 top-1.5 h-3 w-3 rounded-full ring-4 ring-white dark:ring-[#312D4B] ${dotColor}`}
                  />
                  <div>
                    <div className="text-xs font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                      {a.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
                      {a.mode === 'mock'
                        ? 'โหมดจับเวลาสอบ'
                        : a.mode === 'wrong_review'
                          ? 'ซ่อมข้อผิด'
                          : 'ฝึกแยกบท'}{' '}
                      · ถูก {a.correctCount}/{a.totalQuestions} ข้อ · เวลา{' '}
                      {Math.floor(a.durationSec / 60)}:{String(a.durationSec % 60).padStart(2, '0')} นาที
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        a.accuracy >= 80
                          ? 'bg-[#56CA00]/14 text-[#43A000] dark:text-[#7CE02B]'
                          : a.accuracy >= 50
                            ? 'bg-[#FFB400]/16 text-[#C78A00] dark:text-[#FFCA4A]'
                            : 'bg-[#FF4C51]/14 text-[#FF4C51]'
                      }`}
                    >
                      {a.accuracy}%
                    </span>
                    <Link
                      to={`/result/${a.id}`}
                      className="text-xs font-semibold text-[#2457F5] hover:underline dark:text-[#4E8BFF]"
                    >
                      ตรวจเฉลย →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
