import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Download,
  Edit3,
  FileUp,
  KeyRound,
  LogOut,
  Plus,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { api, getAdminToken, saveAdminToken } from '../api/client';
import type { AdminOverview, Difficulty, QuestionChoice, QuestionItem, QuestionType } from '../types';
import { MathContent } from '../components/MathContent';

const SAMPLE_JSON_TEMPLATE = JSON.stringify(
  [
    {
      topic: 'แคลคูลัสเบื้องต้น',
      subtopic: 'อนุพันธ์ของฟังก์ชันพหุนาม',
      difficulty: 'easy',
      questionType: 'mcq',
      contentMd: 'กำหนด $f(x) = 3x^2 + 4x - 5$ จงหาค่าของ $f\'(2)$',
      choices: [
        { key: '1', text: '10' },
        { key: '2', text: '12' },
        { key: '3', text: '16' },
        { key: '4', text: '18' },
      ],
      correctAnswer: '3',
      hint: 'ดิฟทีละพจน์จะได้ f\'(x) = 6x + 4 แล้วแทน x = 2',
      explanationMd: 'จาก $f\'(x) = 6x + 4$ แทน $x = 2$ จะได้ $f\'(2) = 6(2) + 4 = 16$',
      expectedTimeSec: 60,
    },
    {
      topic: 'จำนวนจริง',
      subtopic: 'สมการกำลังสอง',
      difficulty: 'medium',
      questionType: 'numeric',
      contentMd: 'ผลบวกของคำตอบทั้งหมดของสมการ $x^2 - 7x + 12 = 0$ เท่ากับเท่าใด?',
      correctAnswer: '7',
      hint: 'ใช้สูตรผลบวกราก -b/a',
      explanationMd: 'แยกตัวประกอบได้ $(x-3)(x-4)=0$ ผลบวกรากคือ $3 + 4 = 7$',
      expectedTimeSec: 50,
    },
  ],
  null,
  2
);

const SAMPLE_CSV_TEMPLATE = `topic,subtopic,difficulty,question_type,content_md,choice1,choice2,choice3,choice4,correct_answer,hint,explanation_md,expected_time_sec
"กลศาสตร์","กฎนิวตันข้อ 2","easy","mcq","ออกแรง $20\\text{ N}$ ผลักกล่องมวล $4\\text{ kg}$ บนพื้นลื่น จะเกิดความเร่งกี่ $\\text{m/s}^2$?","2","4","5","10","3","ใช้สูตร F = ma","จาก $a = F/m = 20/4 = 5\\text{ m/s}^2$",60
"ไฟฟ้ากระแสตรง","กฎของโอห์ม","easy","numeric","ความต่างศักย์ $12\\text{ V}$ ผ่านตัวต้านทาน $4\\,\\Omega$ มีกระแสกี่แอมแปร์?","","","","","3","ใช้สูตร I = V/R","$I = 12/4 = 3\\text{ A}$",45`;

export function AdminPage() {
  const [authed, setAuthed] = useState(Boolean(getAdminToken()));
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'overview' | 'bank' | 'import' | 'settings'>('overview');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Exam & Question manager states
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [examQuestions, setExamQuestions] = useState<QuestionItem[]>([]);
  const [showNewExamForm, setShowNewExamForm] = useState(false);
  const [newExam, setNewExam] = useState({
    subject: 'TGAT1',
    title: '',
    year: '2568',
    durationMin: 60,
    description: '',
    isPublished: true,
  });

  const [editingQ, setEditingQ] = useState<Partial<QuestionItem> | null>(null);

  // Bulk Import states
  const [importFormat, setImportFormat] = useState<'json' | 'csv'>('json');
  const [importExamId, setImportExamId] = useState('');
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);

  // Settings states
  const [requireRoomCode, setRequireRoomCode] = useState(false);
  const [roomCode, setRoomCode] = useState('TCAS69');
  const [newAdminPassword, setNewAdminPassword] = useState('');

  const flash = (msg: string) => {
    setErrorMsg(null);
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await api.adminGetOverview();
      setOverview(res);
      setRequireRoomCode(res.settings.requireRoomCode);
      setRoomCode(res.settings.roomCode);
      if (!selectedExamId && res.exams[0]) {
        setSelectedExamId(res.exams[0].id);
      }
      if (!importExamId && res.exams[0]) {
        setImportExamId(res.exams[0].id);
      }
    } catch (err) {
      saveAdminToken(null);
      setAuthed(false);
      setAuthError(err instanceof Error ? err.message : 'เซสชัน Admin หมดอายุ');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authed) void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  useEffect(() => {
    if (!authed || !selectedExamId) return;
    api
      .adminGetExamQuestions(selectedExamId)
      .then((r) => setExamQuestions(r.questions))
      .catch(() => {});
  }, [authed, selectedExamId]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoggingIn(true);
    try {
      const res = await api.adminLogin(password);
      saveAdminToken(res.token);
      setAuthed(true);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'รหัสผ่านไม่ถูกต้อง');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleCreateExam = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await api.adminCreateExam(newExam);
      setShowNewExamForm(false);
      setNewExam({
        subject: 'TGAT1',
        title: '',
        year: '2568',
        durationMin: 60,
        description: '',
        isPublished: true,
      });
      await loadOverview();
      setSelectedExamId(res.id);
      setImportExamId(res.id);
      flash('สร้างชุดข้อสอบใหม่เรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'สร้างชุดข้อสอบไม่สำเร็จ');
    }
  };

  const handleDeleteExam = async (id: string) => {
    if (!window.confirm('ยืนยันลบชุดข้อสอบนี้และคำถามทั้งหมดภายในชุด?')) return;
    try {
      await api.adminDeleteExam(id);
      if (selectedExamId === id) setSelectedExamId('');
      await loadOverview();
      flash('ลบชุดข้อสอบเรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ลบไม่สำเร็จ');
    }
  };

  const startNewQuestion = () => {
    setEditingQ({
      examId: selectedExamId,
      orderIndex: examQuestions.length + 1,
      topic: '',
      subtopic: '',
      difficulty: 'medium',
      questionType: 'mcq',
      passage: '',
      contentMd: '',
      imageUrl: '',
      choices: [
        { key: '1', text: '' },
        { key: '2', text: '' },
        { key: '3', text: '' },
        { key: '4', text: '' },
      ],
      correctAnswer: '1',
      hint: '',
      explanationMd: '',
      expectedTimeSec: 75,
      points: 1,
    });
  };

  const handleSaveQuestion = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingQ || !selectedExamId) return;
    setErrorMsg(null);
    try {
      const cleanChoices =
        editingQ.questionType === 'mcq'
          ? (editingQ.choices ?? []).filter((c) => c.text.trim() !== '')
          : [];
      if (editingQ.id) {
        await api.adminUpdateQuestion(editingQ.id, { ...editingQ, choices: cleanChoices });
        flash('อัปเดตข้อสอบเรียบร้อยแล้ว');
      } else {
        await api.adminCreateQuestion({
          ...editingQ,
          examId: selectedExamId,
          choices: cleanChoices,
        });
        flash('เพิ่มข้อสอบใหม่เรียบร้อยแล้ว');
      }
      setEditingQ(null);
      const qRes = await api.adminGetExamQuestions(selectedExamId);
      setExamQuestions(qRes.questions);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'บันทึกข้อสอบไม่สำเร็จ');
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!window.confirm('ยืนยันลบข้อสอบข้อนี้?')) return;
    await api.adminDeleteQuestion(id);
    const qRes = await api.adminGetExamQuestions(selectedExamId);
    setExamQuestions(qRes.questions);
    await loadOverview();
    flash('ลบข้อสอบแล้ว');
  };

  const handleBulkImport = async () => {
    if (!importExamId || !importText.trim()) {
      setErrorMsg('กรุณาเลือกชุดข้อสอบปลายทางและวางข้อมูลก่อนนำเข้า');
      return;
    }
    setImporting(true);
    setErrorMsg(null);
    try {
      if (importFormat === 'json') {
        const parsed = JSON.parse(importText);
        const list = Array.isArray(parsed) ? parsed : parsed?.questions;
        if (!Array.isArray(list)) {
          throw new Error('JSON ต้องเป็น Array ของข้อสอบ หรือ Object ที่มี key "questions"');
        }
        const res = await api.adminImportQuestions({
          format: 'json',
          examId: importExamId,
          questions: list,
        });
        flash(`นำเข้าข้อสอบจาก JSON สำเร็จ ${res.imported} ข้อ!`);
      } else {
        const res = await api.adminImportQuestions({
          format: 'csv',
          examId: importExamId,
          csvText: importText,
        });
        flash(`นำเข้าข้อสอบจาก CSV สำเร็จ ${res.imported} ข้อ!`);
      }
      setImportText('');
      await loadOverview();
      if (selectedExamId === importExamId) {
        const qRes = await api.adminGetExamQuestions(importExamId);
        setExamQuestions(qRes.questions);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'นำเข้าข้อมูลไม่สำเร็จ');
    } finally {
      setImporting(false);
    }
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.csv')) setImportFormat('csv');
    if (file.name.toLowerCase().endsWith('.json')) setImportFormat('json');
    const reader = new FileReader();
    reader.onload = () => setImportText(String(reader.result ?? ''));
    reader.readAsText(file, 'utf-8');
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.adminUpdateSettings({
        requireRoomCode,
        roomCode,
        adminPassword: newAdminPassword.trim() || undefined,
      });
      setNewAdminPassword('');
      await loadOverview();
      flash('บันทึกการตั้งค่าระบบแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'บันทึกตั้งค่าไม่สำเร็จ');
    }
  };

  const handleExportCsv = async () => {
    try {
      const blob = await api.adminExportCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'tcas-students-report.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export CSV ไม่สำเร็จ');
    }
  };

  if (!authed) {
    return (
      <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center px-4 py-10">
        <div className="neat-card w-full max-w-md p-7">
          <div className="mb-5 flex items-center gap-3">
            <div className="neat-gradient flex h-10 w-10 items-center justify-center rounded-xl text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                เข้าสู่ระบบหลังบ้าน (Admin)
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                จัดการคลังข้อสอบ TCAS นำเข้า JSON/CSV และดูสถิติผู้เรียน
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3A3541]/80 dark:text-[#E7E3FC]/80">
                รหัสผ่านผู้ดูแลระบบ
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  placeholder="กรอกรหัสผ่าน..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#2457F5] dark:border-[#E7E3FC]/20 dark:bg-[#28243D] dark:text-[#E7E3FC] dark:focus:border-[#4E8BFF]"
                />
              </div>
            </div>

            {authError && (
              <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="neat-btn-primary w-full rounded-lg py-2.5 text-sm font-semibold"
            >
              {loggingIn ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ Admin'}
            </button>
          </form>

          <div className="mt-4 text-center">
            <Link
              to="/"
              className="text-xs font-medium text-[#3A3541]/60 hover:text-[#2457F5] dark:text-[#E7E3FC]/60 dark:hover:text-[#4E8BFF]"
            >
              ← กลับหน้าเข้าสู่ระบบผู้เรียน
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="neat-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <div className="neat-gradient flex h-10 w-10 items-center justify-center rounded-xl text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-white">
              TCAS Master Admin Dashboard
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {overview
                ? `${overview.stats.totalExams} ชุดข้อสอบ · ${overview.stats.totalQuestions} ข้อ · ${overview.stats.totalUsers} ผู้เรียน`
                : 'กำลังโหลด...'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { id: 'overview', label: 'ภาพรวมผู้เรียน', icon: Users },
            { id: 'bank', label: 'จัดการข้อสอบ', icon: BookOpen },
            { id: 'import', label: 'นำเข้า JSON/CSV', icon: FileUp },
            { id: 'settings', label: 'ตั้งค่า', icon: Settings },
          ] as const).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'neat-gradient text-white'
                    : 'bg-[#F4F5FA] text-[#3A3541]/75 hover:bg-[#3A3541]/8 dark:bg-[#28243D] dark:text-[#E7E3FC]/75 dark:hover:bg-[#3A3558]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}

          <button
            onClick={() => {
              saveAdminToken(null);
              setAuthed(false);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-[#E7E3FC]/15 dark:text-rose-400 dark:hover:bg-rose-950/60"
          >
            <LogOut className="h-3.5 w-3.5" />
            ออก
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
          ✓ {notice}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
          ✕ {errorMsg}
        </div>
      )}

      {loading && !overview ? (
        <div className="py-12 text-center text-sm text-slate-500">กำลังโหลดข้อมูลหลังบ้าน...</div>
      ) : null}

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="neat-card p-4">
              <div className="text-xs text-[#3A3541]/55 dark:text-[#E7E3FC]/55">ชุดข้อสอบทั้งหมด</div>
              <div className="mt-1 text-2xl font-bold text-[#2457F5] dark:text-[#4E8BFF]">{overview.stats.totalExams}</div>
            </div>
            <div className="neat-card p-4">
              <div className="text-xs text-[#3A3541]/55 dark:text-[#E7E3FC]/55">จำนวนข้อในคลัง</div>
              <div className="mt-1 text-2xl font-bold text-[#56CA00]">{overview.stats.totalQuestions}</div>
            </div>
            <div className="neat-card p-4">
              <div className="text-xs text-[#3A3541]/55 dark:text-[#E7E3FC]/55">ผู้เรียนทั้งหมด</div>
              <div className="mt-1 text-2xl font-bold text-[#16B1FF]">{overview.stats.totalUsers}</div>
            </div>
            <div className="neat-card p-4">
              <div className="text-xs text-[#3A3541]/55 dark:text-[#E7E3FC]/55">ครั้งที่ส่งตรวจทั้งหมด</div>
              <div className="mt-1 text-2xl font-bold text-[#FFB400]">{overview.stats.totalAttempts}</div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <div className="neat-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  สถิติผู้เรียนทั้งหมด
                </h2>
                <button
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV (Excel)
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-3">ชื่อผู้เรียน</th>
                      <th className="py-2 pr-3">คณะเป้า</th>
                      <th className="py-2 pr-3">รอบสอบ</th>
                      <th className="py-2 pr-3">จำนวนข้อ</th>
                      <th className="py-2 text-right">ความแม่นยำ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3 font-semibold">{u.displayName}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{u.targetFaculty}</td>
                        <td className="py-2.5 pr-3">{u.attempts}</td>
                        <td className="py-2.5 pr-3">{u.totalAnswered}</td>
                        <td className="py-2.5 text-right font-bold text-indigo-600 dark:text-indigo-400">
                          {u.totalAnswered > 0 ? `${u.accuracy}%` : '—'}
                        </td>
                      </tr>
                    ))}
                    {overview.users.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-400">
                          ยังไม่มีผู้เรียนสมัครใช้งาน
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="neat-card p-5">
              <h2 className="mb-3 text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                บทที่ผู้เรียนตอบผิดมากที่สุด (Hardest Topics)
              </h2>
              {overview.hardestTopics.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">ยังไม่มีข้อมูลคำตอบ</p>
              ) : (
                <div className="space-y-2.5">
                  {overview.hardestTopics.map((t) => (
                    <div
                      key={`${t.subject}-${t.topic}`}
                      className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                    >
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {t.topic}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {t.subjectName} · ทำแล้ว {t.total} ครั้ง
                        </div>
                      </div>
                      <span className="rounded-md bg-rose-50 px-2 py-0.5 font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                        {t.accuracy}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EXAMS & QUESTIONS CRUD */}
      {tab === 'bank' && overview && (
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
          {/* Exam List Sidebar */}
          <div className="neat-card space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">ชุดข้อสอบ ({overview.exams.length})</h2>
              <button
                onClick={() => setShowNewExamForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                สร้างชุดใหม่
              </button>
            </div>

            {showNewExamForm && (
              <form
                onSubmit={handleCreateExam}
                className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-xs dark:border-indigo-900 dark:bg-indigo-950/30"
              >
                <select
                  value={newExam.subject}
                  onChange={(e) => setNewExam({ ...newExam, subject: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                >
                  {overview.subjects.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="ชื่อชุดข้อสอบ เช่น A-Level คณิต1 ปี 67"
                  value={newExam.title}
                  onChange={(e) => setNewExam({ ...newExam, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="ปี พ.ศ."
                    value={newExam.year}
                    onChange={(e) => setNewExam({ ...newExam, year: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  />
                  <input
                    type="number"
                    min={5}
                    placeholder="เวลา (นาที)"
                    value={newExam.durationMin}
                    onChange={(e) => setNewExam({ ...newExam, durationMin: Number(e.target.value) })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="คำอธิบายสั้นๆ..."
                  value={newExam.description}
                  onChange={(e) => setNewExam({ ...newExam, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-indigo-600 py-1.5 font-semibold text-white"
                >
                  บันทึกชุดข้อสอบ
                </button>
              </form>
            )}

            <div className="max-h-[600px] space-y-1.5 overflow-y-auto pr-1">
              {overview.exams.map((ex) => (
                <div
                  key={ex.id}
                  onClick={() => {
                    setSelectedExamId(ex.id);
                    setEditingQ(null);
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 text-xs transition-colors ${
                    selectedExamId === ex.id
                      ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-500 dark:bg-indigo-500/20'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-800 dark:text-slate-100">
                      {ex.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {ex.subjectName} · {ex.questionCount} ข้อ · ปี {ex.year}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteExam(ex.id);
                    }}
                    title="ลบชุดข้อสอบ"
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Questions List + Editor */}
          <div className="neat-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                รายการข้อสอบ ({examQuestions.length} ข้อ)
              </h2>
              {selectedExamId && (
                <button
                  onClick={startNewQuestion}
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  เพิ่มข้อสอบใหม่
                </button>
              )}
            </div>

            {editingQ && (
              <form
                onSubmit={handleSaveQuestion}
                className="space-y-3 rounded-2xl border border-indigo-200 bg-slate-50 p-4 text-xs dark:border-indigo-900 dark:bg-slate-800/50"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-indigo-700 dark:text-indigo-300">
                    {editingQ.id ? 'แก้ไขข้อสอบ' : 'เพิ่มข้อสอบใหม่'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingQ(null)}
                    className="text-slate-500 hover:underline"
                  >
                    ยกเลิก
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="บทเรียน (Topic) เช่น แคลคูลัส"
                    value={editingQ.topic ?? ''}
                    onChange={(e) => setEditingQ({ ...editingQ, topic: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
                  />
                  <select
                    value={editingQ.difficulty ?? 'medium'}
                    onChange={(e) =>
                      setEditingQ({ ...editingQ, difficulty: e.target.value as Difficulty })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="easy">ง่าย</option>
                    <option value="medium">กลาง</option>
                    <option value="hard">ยาก</option>
                  </select>
                  <select
                    value={editingQ.questionType ?? 'mcq'}
                    onChange={(e) =>
                      setEditingQ({ ...editingQ, questionType: e.target.value as QuestionType })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="mcq">ปรนัย (ตัวเลือก)</option>
                    <option value="numeric">เติมคำตอบตัวเลข</option>
                  </select>
                </div>

                <textarea
                  rows={2}
                  placeholder="บทความร่วม (Passage - ไม่บังคับ)"
                  value={editingQ.passage ?? ''}
                  onChange={(e) => setEditingQ({ ...editingQ, passage: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
                />

                <div>
                  <textarea
                    rows={3}
                    required
                    placeholder="เนื้อหาโจทย์ (รองรับ LaTeX เช่น $x^2 + 1 = 0$ หรือ $$\\int_0^1 x\\,dx$$)"
                    value={editingQ.contentMd ?? ''}
                    onChange={(e) => setEditingQ({ ...editingQ, contentMd: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  {editingQ.contentMd && (
                    <div className="mt-1.5 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                      <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                        Live Math Preview
                      </div>
                      <MathContent text={editingQ.contentMd} />
                    </div>
                  )}
                </div>

                {editingQ.questionType === 'mcq' && (
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-600 dark:text-slate-300">
                      ตัวเลือก (1–5)
                    </div>
                    {(editingQ.choices ?? []).map((c: QuestionChoice, idx: number) => (
                      <div key={c.key} className="flex items-center gap-2">
                        <span className="w-6 text-center font-bold">{c.key}.</span>
                        <input
                          type="text"
                          value={c.text}
                          onChange={(e) => {
                            const next = [...(editingQ.choices ?? [])];
                            next[idx] = { ...c, text: e.target.value };
                            setEditingQ({ ...editingQ, choices: next });
                          }}
                          placeholder={`ตัวเลือกที่ ${c.key}`}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="คำตอบที่ถูก (เช่น 2 หรือ 14)"
                    value={editingQ.correctAnswer ?? ''}
                    onChange={(e) => setEditingQ({ ...editingQ, correctAnswer: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono font-bold dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="number"
                    min={15}
                    placeholder="เวลาแนะนำ (วินาที)"
                    value={editingQ.expectedTimeSec ?? 75}
                    onChange={(e) =>
                      setEditingQ({ ...editingQ, expectedTimeSec: Number(e.target.value) })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="text"
                    placeholder="คำใบ้ (Hint)"
                    value={editingQ.hint ?? ''}
                    onChange={(e) => setEditingQ({ ...editingQ, hint: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>

                <textarea
                  rows={2}
                  placeholder="เฉลยละเอียด (รองรับ LaTeX)"
                  value={editingQ.explanationMd ?? ''}
                  onChange={(e) => setEditingQ({ ...editingQ, explanationMd: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-900"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
                  >
                    <Save className="h-3.5 w-3.5" />
                    บันทึกข้อสอบ
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {examQuestions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-bold text-white dark:bg-indigo-600">
                        ข้อ {q.orderIndex}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-medium dark:bg-slate-800">
                        {q.topic}
                      </span>
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                        เฉลย: {q.correctAnswer}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setEditingQ(q)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => void handleDeleteQuestion(q.id)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 text-slate-800 dark:text-slate-200">
                    <MathContent text={q.contentMd} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BULK JSON / CSV IMPORT */}
      {tab === 'import' && overview && (
        <div className="neat-card p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            นำเข้าข้อสอบเป็นชุดด้วย JSON / CSV (Bulk Import)
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            เพิ่มข้อสอบจริงทีละ 30–100 ข้อได้ในคลิกเดียว รองรับทั้งไฟล์ JSON และ CSV จาก Excel / Google Sheets
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">ชุดข้อสอบปลายทาง</label>
              <select
                value={importExamId}
                onChange={(e) => setImportExamId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {overview.exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    [{ex.subjectName}] {ex.title} ({ex.questionCount} ข้อ)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">รูปแบบไฟล์นำเข้า</label>
              <div className="flex items-center gap-2">
                {(['json', 'csv'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => setImportFormat(fmt)}
                    className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold uppercase ${
                      importFormat === fmt
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#E7E3FC]/15 dark:bg-[#28243D] dark:text-[#E7E3FC] dark:hover:bg-[#3A3558]">
              <Upload className="h-3.5 w-3.5" />
              เลือกไฟล์ .json / .csv จากเครื่อง
              <input
                type="file"
                accept=".json,.csv,.txt"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() =>
                setImportText(importFormat === 'json' ? SAMPLE_JSON_TEMPLATE : SAMPLE_CSV_TEMPLATE)
              }
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              ใส่ข้อมูลตัวอย่าง {importFormat.toUpperCase()} Template
            </button>
          </div>

          <textarea
            rows={12}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={`วางข้อมูล ${importFormat.toUpperCase()} ที่นี่ หรือกด "ใส่ข้อมูลตัวอย่าง" เพื่อดูโครงสร้าง...`}
            className="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />

          <div className="mt-4 flex justify-end">
            <button
              onClick={handleBulkImport}
              disabled={importing || !importText.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <FileUp className="h-4 w-4" />
              {importing ? 'กำลังนำเข้าข้อสอบ...' : `นำเข้าข้อสอบ (${importFormat.toUpperCase()})`}
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: SETTINGS */}
      {tab === 'settings' && overview && (
        <form
          onSubmit={handleSaveSettings}
          className="neat-card max-w-xl space-y-5 p-6"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              ตั้งค่าการเข้าใช้งานและรหัสผ่าน
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              สลับระหว่างโหมดเปิดสมัครอิสระ กับโหมดจำกัดห้องเรียนด้วย Room Code ได้ตลอดเวลา
            </p>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                บังคับใช้รหัสห้องเรียน (Room Code)
              </div>
              <div className="text-xs text-slate-500">
                หากปิดไว้ ผู้เรียนทุกคนสามารถสมัครด้วยชื่อ + PIN 4 หลักได้ทันที
              </div>
            </div>
            <input
              type="checkbox"
              checked={requireRoomCode}
              onChange={(e) => setRequireRoomCode(e.target.checked)}
              className="h-5 w-5 accent-indigo-600"
            />
          </label>

          <div>
            <label className="mb-1.5 block text-xs font-semibold">รหัสห้องเรียน (Room Code)</label>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold">
              เปลี่ยนรหัสผ่าน Admin ใหม่ (เว้นว่างถ้าไม่เปลี่ยน)
            </label>
            <input
              type="password"
              value={newAdminPassword}
              onChange={(e) => setNewAdminPassword(e.target.value)}
              placeholder="อย่างน้อย 4 ตัวอักษร"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Save className="h-4 w-4" />
            บันทึกการตั้งค่า
          </button>
        </form>
      )}
    </div>
  );
}
