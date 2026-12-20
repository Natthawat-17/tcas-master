import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import type { MistakeItem } from '../types';
import { MathContent } from '../components/MathContent';

export function MistakeBankPage() {
  const [items, setItems] = useState<MistakeItem[]>([]);
  const [summary, setSummary] = useState({ unresolvedWrong: 0, bookmarked: 0 });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'all' | 'wrong' | 'bookmarked'>('all');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const load = () => {
    setLoading(true);
    api
      .getMistakes()
      .then((res) => {
        setItems(res.mistakes);
        setSummary(res.summary);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const subjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) map.set(item.subject, item.subjectName);
    return Array.from(map.entries());
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (subjectFilter !== 'ALL' && item.subject !== subjectFilter) return false;
      if (tab === 'wrong') return !item.latestIsCorrect && item.wrongCount > 0;
      if (tab === 'bookmarked') return item.isBookmarked;
      return true;
    });
  }, [items, tab, subjectFilter]);

  const handleToggleBookmark = async (questionId: string) => {
    await api.toggleBookmark(questionId);
    load();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-14 text-center text-sm text-slate-500">
        กำลังโหลดคลังข้อผิดและข้อที่ปักธง...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="neat-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
            <BookmarkCheck className="h-4 w-4" />
            Wrong-Answer Notebook
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            คลังข้อที่เคยผิด & ข้อที่ปักธงทบทวน
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ข้อที่ยังแก้ไม่ผ่าน: <strong>{summary.unresolvedWrong} ข้อ</strong> · ปักธงไว้:{' '}
            <strong>{summary.bookmarked} ข้อ</strong> — เมื่อฝึกซ้ำจนตอบถูก ข้อนั้นจะหายจากรายการข้อผิดอัตโนมัติ
          </p>
        </div>

        {items.length > 0 && (
          <Link
            to={`/drill?onlyWrong=1&autoStart=1${subjectFilter !== 'ALL' ? `&subject=${encodeURIComponent(subjectFilter)}` : ''}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-amber-700"
          >
            <Play className="h-4 w-4" />
            ฝึกซ่อมข้อผิดทั้งหมด ({filtered.length} ข้อ)
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {([
            { id: 'all', label: `ทั้งหมด (${items.length})` },
            { id: 'wrong', label: `ยังแก้ไม่ผ่าน (${summary.unresolvedWrong})` },
            { id: 'bookmarked', label: `ปักธงไว้ (${summary.bookmarked})` },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'neat-gradient text-white'
                  : 'neat-card text-[#3A3541]/70 hover:text-[#2457F5] dark:text-[#E7E3FC]/75'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subjects.length > 0 && (
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">ทุกวิชา</option>
            {subjects.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="neat-card p-12 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            ยอดเยี่ยม! ไม่มีข้อผิดค้างอยู่ในหมวดนี้
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ลองกลับไปฝึกทำข้อสอบชุดใหม่ๆ ในคลังข้อสอบเพื่อเก็บข้อมูลวิเคราะห์เพิ่มได้เลย
          </p>
          <Link
            to="/dashboard"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            ไปคลังข้อสอบ
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const isOpen = Boolean(expanded[item.questionId]);
            return (
              <div
                key={item.questionId}
                className="neat-card p-5"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-md px-2 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: item.color }}
                    >
                      {item.subjectName}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {item.topic}
                    </span>
                    {!item.latestIsCorrect && item.wrongCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                        <XCircle className="h-3 w-3" />
                        เคยผิด {item.wrongCount} ครั้ง
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleBookmark(item.questionId)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                        item.isBookmarked
                          ? 'border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'border-slate-200 text-slate-500 dark:border-slate-700'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      {item.isBookmarked ? 'ปักธงอยู่' : 'ปักธง'}
                    </button>
                    <button
                      onClick={() =>
                        setExpanded((p) => ({ ...p, [item.questionId]: !p[item.questionId] }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-300"
                    >
                      {isOpen ? 'ซ่อนเฉลย' : 'ดูเฉลย'}
                      {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {item.passage && (
                  <div className="mb-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                    <MathContent text={item.passage} />
                  </div>
                )}

                <div className="text-sm text-slate-900 dark:text-slate-100">
                  <MathContent text={item.contentMd} />
                </div>

                {isOpen && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {item.questionType === 'mcq' && (
                      <div className="space-y-1.5">
                        {item.choices.map((c) => {
                          const isAns = c.key === item.correctAnswer;
                          const isLast = c.key === item.lastSelectedAnswer;
                          return (
                            <div
                              key={c.key}
                              className={`flex items-start gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                                isAns
                                  ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                                  : isLast && !isAns
                                    ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                                    : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                              }`}
                            >
                              <span className="font-bold">{c.key}.</span>
                              <MathContent text={c.text} className="flex-1" />
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="rounded-xl bg-indigo-50/70 p-3.5 text-xs text-slate-800 dark:bg-indigo-950/30 dark:text-slate-200">
                      <div className="mb-1 font-bold text-indigo-700 dark:text-indigo-300">
                        เฉลยที่ถูกต้อง: {item.correctAnswer}
                      </div>
                      <MathContent text={item.explanationMd} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
