import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { api } from '../api/client';
import type { QuestionItem } from '../types';
import { MathContent } from '../components/MathContent';

export function PrintExamPage() {
  const { examId } = useParams<{ examId: string }>();
  const [title, setTitle] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [year, setYear] = useState('');
  const [durationMin, setDurationMin] = useState(60);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [includeAnswers, setIncludeAnswers] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!examId) return;
    api
      .getExamDetail(examId, true)
      .then((res) => {
        setTitle(res.exam.title);
        setSubjectName(res.exam.subjectName);
        setYear(res.exam.year);
        setDurationMin(res.exam.durationMin);
        setQuestions(res.questions);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'โหลดข้อสอบไม่สำเร็จ'))
      .finally(() => setLoading(false));
  }, [examId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 text-center text-sm text-slate-500">
        กำลังจัดหน้ากระดาษข้อสอบสำหรับพิมพ์ PDF...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center text-sm text-rose-600">{error}</div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      {/* Control Toolbar (Hidden on Print) */}
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับคลังข้อสอบ
        </Link>

        <div className="flex items-center gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={includeAnswers}
              onChange={(e) => setIncludeAnswers(e.target.checked)}
              className="h-4 w-4 accent-indigo-600"
            />
            แนบหน้าเฉลยละเอียดท้ายชุด
          </label>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            พิมพ์ / บันทึกเป็น PDF
          </button>
        </div>
      </div>

      {/* Printable Sheet */}
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-900 shadow-xs print:border-none print:p-0 print:shadow-none">
        <div className="border-b-2 border-slate-900 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                TCAS MASTER — ชีทฝึกทำข้อสอบ ({subjectName})
              </div>
              <h1 className="mt-1 text-xl font-bold">{title}</h1>
              <p className="mt-1 text-xs text-slate-600">
                ปีการศึกษา {year} · จำนวน {questions.length} ข้อ · เวลาแนะนำ {durationMin} นาที
              </p>
            </div>
            <div className="text-right text-xs text-slate-600">
              <div>ชื่อผู้สอบ: ___________________________</div>
              <div className="mt-2">วันที่ทำ: _____ / _____ / _______ · คะแนน: _____ / {questions.length}</div>
            </div>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          {questions.map((q, idx) => (
            <div key={q.id} className="print-break-avoid border-b border-slate-200 pb-5 last:border-none">
              <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-500">
                <span className="rounded bg-slate-900 px-2 py-0.5 text-white">ข้อ {idx + 1}</span>
                <span>บท: {q.topic}</span>
                <span>· เวลาแนะนำ {q.expectedTimeSec} วิ</span>
              </div>

              {q.passage && (
                <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
                  <MathContent text={q.passage} />
                </div>
              )}

              <div className="text-sm text-slate-900">
                <MathContent text={q.contentMd} />
              </div>

              {q.questionType === 'mcq' ? (
                <div className="mt-3 grid gap-1.5 pl-4 text-sm sm:grid-cols-2">
                  {q.choices.map((c) => (
                    <div key={c.key} className="flex items-start gap-2">
                      <span className="font-bold">{c.key}.</span>
                      <MathContent text={c.text} className="flex-1" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-3 pl-4 text-xs text-slate-600">
                  คำตอบ: ________________________________
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Answer Key Section */}
        {includeAnswers && (
          <div className="print-page-break mt-10 border-t-2 border-slate-900 pt-6">
            <h2 className="text-lg font-bold text-slate-900">
              เฉลยและคำอธิบายละเอียด — {title}
            </h2>
            <div className="mt-4 space-y-4">
              {questions.map((q, idx) => (
                <div key={`ans-${q.id}`} className="print-break-avoid rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="font-bold text-slate-900">
                    ข้อ {idx + 1} ({q.topic}) — เฉลย: <span className="text-emerald-700">{q.correctAnswer}</span>
                  </div>
                  {q.explanationMd && (
                    <div className="mt-1 text-slate-700">
                      <MathContent text={q.explanationMd} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
