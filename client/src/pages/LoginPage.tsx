import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Clock,
  GraduationCap,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Target,
  User,
} from 'lucide-react';
import { api, saveSession } from '../api/client';
import type { AuthSession, FacultyPreset } from '../types';

interface LoginPageProps {
  onLogin: (session: AuthSession) => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [pin, setPin] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [targetFaculty, setTargetFaculty] = useState('engineering');
  const [requireRoomCode, setRequireRoomCode] = useState(false);
  const [presets, setPresets] = useState<FacultyPreset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .getAuthConfig()
      .then((c) => setRequireRoomCode(c.requireRoomCode))
      .catch(() => {});
    api
      .getMeta()
      .then((m) => setPresets(m.facultyPresets))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.join({
        displayName: displayName.trim(),
        pin: pin.trim(),
        roomCode: requireRoomCode ? roomCode.trim() : undefined,
        targetFaculty,
      });
      const session: AuthSession = {
        token: res.token,
        role: 'student',
        displayName: res.user.displayName,
        userId: res.user.id,
      };
      saveSession(session);
      onLogin(session);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        {/* Left Feature Showcase (NEATLAB Style) */}
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <span className="neat-gradient flex h-11 w-11 items-center justify-center rounded-xl text-white">
              <GraduationCap className="h-6 w-6" />
            </span>
            <div>
              <div className="text-xl font-extrabold tracking-tight text-[#3A3541] dark:text-[#E7E3FC]">
                TCAS<span className="text-[#2457F5] dark:text-[#4E8BFF]">MASTER</span>
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-[#3A3541]/50 dark:text-[#E7E3FC]/50">
                SMART EXAM & ANALYTICS DASHBOARD
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#2457F5]/10 px-3 py-1 text-xs font-semibold text-[#2457F5] dark:bg-[#4E8BFF]/18 dark:text-[#8BB4FF]">
              <Sparkles className="h-3.5 w-3.5" />
              พร้อมฝึกทันที 54 ชุดข้อสอบ · 1,001 ข้อ (รวมสนามสอบ ทปอ. เต็มฉบับ 12 วิชา + สร้างโจทย์ ∞)
            </div>
            <h1 className="text-3xl font-extrabold leading-tight text-[#3A3541] sm:text-4xl dark:text-[#E7E3FC]">
              ฝึกทำข้อสอบ TCAS
              <span className="block text-[#2457F5] dark:text-[#4E8BFF]">
                วิเคราะห์จุดแข็ง-จุดอ่อนครบในเว็บเดียว
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-[#3A3541]/70 dark:text-[#E7E3FC]/70">
              ครบทั้ง <strong>TGAT1–3, TPAT3 และ A-Level สายวิทย์-สายศิลป์</strong> จับเวลาเสมือนจริง
              พร้อมแดชบอร์ดเจาะลึกความแม่นยำรายบทและเมทริกซ์ความเร็วแบบเรียลไทม์
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div className="neat-card flex items-start gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2457F5]/12 text-[#2457F5] dark:bg-[#4E8BFF]/20 dark:text-[#8BB4FF]">
                <Clock className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                  ห้องสอบเสมือนจริง
                </p>
                <p className="mt-0.5 text-[11px] text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
                  จับเวลาจริง ปักธง ตัดช้อยส์ และเก็บเวลาต่อข้อ
                </p>
              </div>
            </div>

            <div className="neat-card flex items-start gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#16B1FF]/14 text-[#16B1FF]">
                <BarChart3 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                  วิเคราะห์จุดแข็ง-อ่อน
                </p>
                <p className="mt-0.5 text-[11px] text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
                  Radar Chart + ความเร็ว vs ความแม่นยำ 4 กลุ่ม
                </p>
              </div>
            </div>

            <div className="neat-card flex items-start gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#56CA00]/14 text-[#56CA00]">
                <Target className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                  Target Score Gap
                </p>
                <p className="mt-0.5 text-[11px] text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
                  เทียบเกณฑ์คณะเป้าหมายพร้อมแนะนำบทที่ควรซ่อม
                </p>
              </div>
            </div>

            <div className="neat-card flex items-start gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFB400]/16 text-[#FFB400]">
                <BookOpen className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                  คลังข้อผิด & PDF
                </p>
                <p className="mt-0.5 text-[11px] text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
                  รวมข้อผิดมาฝึกซ้ำอัตโนมัติ + พิมพ์รายงานผลได้
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Paper Card */}
        <div className="neat-card p-7 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#3A3541] dark:text-[#E7E3FC]">
              ยินดีต้อนรับสู่ TCAS Master 👋
            </h2>
            <p className="mt-1 text-xs text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
              กรอกชื่อเล่นและตั้ง PIN 4 หลักเพื่อเริ่มฝึกทำข้อสอบและบันทึกสถิติของคุณทันที
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3A3541]/80 dark:text-[#E7E3FC]/80">
                ชื่อเล่น หรือ ชื่อผู้ใช้
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#3A3541]/45 dark:text-[#E7E3FC]/45" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="เช่น นัท, พลอย, Dek69"
                  className="w-full rounded-lg border border-[#3A3541]/20 bg-transparent py-2.5 pl-10 pr-3 text-sm text-[#3A3541] outline-none transition-colors focus:border-[#2457F5] dark:border-[#E7E3FC]/20 dark:text-[#E7E3FC] dark:focus:border-[#4E8BFF]"
                />
              </div>
            </div>

            <div className={requireRoomCode ? 'grid grid-cols-2 gap-3' : ''}>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3A3541]/80 dark:text-[#E7E3FC]/80">
                  รหัส PIN 4 หลัก
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#3A3541]/45 dark:text-[#E7E3FC]/45" />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="เช่น 1234"
                    className="w-full rounded-lg border border-[#3A3541]/20 bg-transparent py-2.5 pl-10 pr-3 font-mono text-sm tracking-widest text-[#3A3541] outline-none transition-colors focus:border-[#2457F5] dark:border-[#E7E3FC]/20 dark:text-[#E7E3FC] dark:focus:border-[#4E8BFF]"
                  />
                </div>
              </div>

              {requireRoomCode && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#3A3541]/80 dark:text-[#E7E3FC]/80">
                    Room Code
                  </label>
                  <input
                    type="text"
                    required
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    placeholder="TCAS69"
                    className="w-full rounded-lg border border-[#3A3541]/20 bg-transparent px-3 py-2.5 font-mono text-sm uppercase text-[#3A3541] outline-none focus:border-[#2457F5] dark:border-[#E7E3FC]/20 dark:text-[#E7E3FC]"
                  />
                </div>
              )}
            </div>

            {presets.length > 0 && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3A3541]/80 dark:text-[#E7E3FC]/80">
                  สายคณะเป้าหมาย
                </label>
                <select
                  value={targetFaculty}
                  onChange={(e) => setTargetFaculty(e.target.value)}
                  className="w-full rounded-lg border border-[#3A3541]/20 bg-white px-3 py-2.5 text-sm text-[#3A3541] outline-none focus:border-[#2457F5] dark:border-[#E7E3FC]/20 dark:bg-[#312D4B] dark:text-[#E7E3FC]"
                >
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {error && (
              <div className="rounded-lg bg-[#FF4C51]/12 px-3.5 py-2.5 text-xs font-semibold text-[#FF4C51]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="neat-btn-primary flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-60"
            >
              {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่แดชบอร์ดฝึกข้อสอบ'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-[#3A3541]/10 pt-4 text-xs text-[#3A3541]/60 dark:border-[#E7E3FC]/10 dark:text-[#E7E3FC]/60">
            <span>ผู้ดูแลระบบ / เพิ่มชุดข้อสอบ?</span>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 font-semibold text-[#2457F5] hover:underline dark:text-[#4E8BFF]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              เข้าหน้า Admin
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
