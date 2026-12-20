import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  Gauge,
  Printer,
  Save,
  Sparkles,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { api } from '../api/client';
import type { AnalyticsOverview, TopicAnalytic } from '../types';
import { CircularProgress } from '../components/CircularProgress';

const QUADRANT_META: Record<
  TopicAnalytic['quadrant'],
  { label: string; bg: string; text: string; accent: string; desc: string }
> = {
  mastered: {
    label: '⚡ เร็ว & แม่น',
    bg: 'bg-[#56CA00]/12 dark:bg-[#56CA00]/15',
    text: 'text-[#3F9600] dark:text-[#7CE02B]',
    accent: '#56CA00',
    desc: 'จุดแข็งตัวจริง ทำได้ไวและแม่น ช่วยเซฟเวลาให้ข้ออื่น',
  },
  need_speed: {
    label: '🐢 ช้า แต่แม่น',
    bg: 'bg-[#16B1FF]/12 dark:bg-[#16B1FF]/15',
    text: 'text-[#0088CC] dark:text-[#56C8FF]',
    accent: '#16B1FF',
    desc: 'เข้าใจเนื้อหาดี แต่ใช้เวลาเกินเกณฑ์ ควรฝึกจับเวลาเพิ่มความเร็ว',
  },
  careless: {
    label: '⚠️ เร็ว แต่ผิด',
    bg: 'bg-[#FFB400]/14 dark:bg-[#FFB400]/16',
    text: 'text-[#B88000] dark:text-[#FFCA4A]',
    accent: '#FFB400',
    desc: 'รีบตอบ สะเพร่า หรือจำคอนเซปต์สลับ ควรอ่านโจทย์ให้รอบคอบขึ้น',
  },
  critical: {
    label: '🚨 ช้า & ผิด',
    bg: 'bg-[#FF4C51]/12 dark:bg-[#FF4C51]/16',
    text: 'text-[#E0353A] dark:text-[#FF787C]',
    accent: '#FF4C51',
    desc: 'จุดอ่อนหลัก เสียทั้งเวลาและคะแนน ต้องรีบทบทวนเนื้อหาบทนี้ก่อน',
  },
};

export function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedFaculty, setSelectedFaculty] = useState('engineering');
  const [editableTargets, setEditableTargets] = useState<Record<string, number>>({});
  const [savingTargets, setSavingTargets] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [topicSubjectFilter, setTopicSubjectFilter] = useState('ALL');
  const [topicStatusFilter, setTopicStatusFilter] = useState<'ALL' | 'weak' | 'moderate' | 'strong'>(
    'ALL'
  );

  const load = () => {
    setLoading(true);
    api
      .getAnalyticsOverview()
      .then((res) => {
        setData(res);
        setSelectedFaculty(res.targetFaculty);
        setEditableTargets(res.targets);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'โหลดข้อมูลวิเคราะห์ไม่สำเร็จ'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleApplyPreset = (presetId: string) => {
    setSelectedFaculty(presetId);
    const found = data?.facultyPresets.find((p) => p.id === presetId);
    if (found) setEditableTargets({ ...found.targets });
  };

  const handleSaveTargets = async () => {
    setSavingTargets(true);
    setSavedNotice(false);
    try {
      await api.saveTargets({ targetFaculty: selectedFaculty, targets: editableTargets });
      setSavedNotice(true);
      load();
      window.setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSavingTargets(false);
    }
  };

  const testedSubjects = useMemo(
    () => (data?.subjectStats ?? []).filter((s) => s.attempted > 0),
    [data]
  );

  const radarData = useMemo(() => {
    const base =
      testedSubjects.length >= 3
        ? testedSubjects
        : (data?.subjectStats ?? []).filter((s) => s.targetScore !== null);
    return base.map((s) => ({
      subject: s.shortName,
      accuracy: s.accuracy,
      target: s.targetScore ?? 75,
    }));
  }, [testedSubjects, data]);

  const filteredTopics = useMemo(() => {
    return (data?.topicStats ?? []).filter((t) => {
      if (topicSubjectFilter !== 'ALL' && t.subject !== topicSubjectFilter) return false;
      if (topicStatusFilter !== 'ALL' && t.status !== topicStatusFilter) return false;
      return true;
    });
  }, [data, topicSubjectFilter, topicStatusFilter]);

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
        กำลังประมวลผลกราฟจุดแข็ง-จุดอ่อน...
      </div>
    );
  }

  if (error || !data) {
    return <div className="py-16 text-center text-sm text-[#FF4C51]">{error || 'ไม่พบข้อมูล'}</div>;
  }

  const { summary, quadrantSummary, scoreTrend, recommendations, subjectStats, facultyPresets } = data;
  const hasData = summary.totalAnswered > 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2457F5] dark:text-[#4E8BFF]">
            <BarChart3 className="h-4 w-4" />
            ANALYTICS & DIAGNOSTICS
          </div>
          <h1 className="mt-0.5 text-xl font-extrabold text-[#3A3541] sm:text-2xl dark:text-[#E7E3FC]">
            ศูนย์วิเคราะห์จุดแข็ง-จุดอ่อน TCAS
          </h1>
          <p className="text-xs text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
            วิเคราะห์ความแม่นยำรายบท พฤติกรรมการบริหารเวลา และระยะห่างจากคะแนนคณะเป้าหมาย
          </p>
        </div>

        <div className="no-print flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="neat-card inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#3A3541] hover:text-[#2457F5] dark:text-[#E7E3FC]"
          >
            <Printer className="h-4 w-4" />
            พิมพ์รายงาน PDF
          </button>
          <Link
            to="/drill"
            className="neat-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
          >
            <Target className="h-4 w-4" />
            ฝึกแยกบทเพิ่ม
          </Link>
        </div>
      </div>

      {!hasData && (
        <div className="neat-card p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2457F5]/12 text-[#2457F5] dark:bg-[#4E8BFF]/20 dark:text-[#8BB4FF]">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-base font-bold text-[#3A3541] dark:text-[#E7E3FC]">
            ยังไม่มีข้อมูลการทำข้อสอบสำหรับการวิเคราะห์
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
            ลองทำข้อสอบจำลองอย่างน้อย 1 ชุด ระบบจะคำนวณกราฟเรดาร์ เมทริกซ์ความเร็ว และแนะนำบทที่ควรซ่อมให้ทันที
          </p>
          <Link
            to="/dashboard"
            className="neat-btn-primary mt-4 inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-xs font-semibold"
          >
            เลือกชุดข้อสอบในคลัง
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* KPI Row (NEATLAB 4-Widget Strip) */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="neat-card flex items-center gap-3.5 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2457F5]/14 text-[#2457F5] dark:bg-[#4E8BFF]/20 dark:text-[#8BB4FF]">
            <TrendingUp className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-medium text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
              ความแม่นยำรวม
            </div>
            <div className="text-2xl font-extrabold text-[#3A3541] dark:text-[#E7E3FC]">
              {hasData ? `${summary.overallAccuracy}%` : '—'}
            </div>
            <div className="text-[11px] text-[#3A3541]/50 dark:text-[#E7E3FC]/50">
              ถูก {summary.totalCorrect}/{summary.totalAnswered} ข้อ
            </div>
          </div>
        </div>

        <div className="neat-card flex items-center gap-3.5 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#16B1FF]/14 text-[#16B1FF]">
            <Gauge className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-medium text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
              ความเร็วเทียบเกณฑ์
            </div>
            <div className="text-2xl font-extrabold text-[#3A3541] dark:text-[#E7E3FC]">
              {hasData ? `${summary.avgSpeedRatio}x` : '—'}
            </div>
            <div className="text-[11px] text-[#3A3541]/50 dark:text-[#E7E3FC]/50">
              {summary.avgSpeedRatio <= 1.15 ? 'ทันเวลาสอบจริง' : 'ช้ากว่าเกณฑ์เล็กน้อย'}
            </div>
          </div>
        </div>

        <div className="neat-card flex items-center gap-3.5 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#56CA00]/15 text-[#56CA00]">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-medium text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
              บทจุดแข็ง (≥ 80%)
            </div>
            <div className="text-2xl font-extrabold text-[#56CA00]">
              {summary.strongTopics} บท
            </div>
            <div className="text-[11px] text-[#3A3541]/50 dark:text-[#E7E3FC]/50">
              พอใช้: {summary.moderateTopics} บท
            </div>
          </div>
        </div>

        <div className="neat-card flex items-center gap-3.5 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF4C51]/14 text-[#FF4C51]">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-medium text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
              บทจุดอ่อน (&lt; 50%)
            </div>
            <div className="text-2xl font-extrabold text-[#FF4C51]">
              {summary.weakTopics} บท
            </div>
            <div className="text-[11px] text-[#3A3541]/50 dark:text-[#E7E3FC]/50">
              รอซ่อม {summary.activeWrongCount} ข้อ
            </div>
          </div>
        </div>
      </div>

      {/* Priority Study Action Plan */}
      {recommendations.length > 0 && (
        <div className="neat-card print-break-avoid p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF4C51]/14 text-[#FF4C51]">
              <Flame className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                แผนแนะนำการซ่อมจุดอ่อนอัตโนมัติ (Priority Study Plan)
              </h2>
              <p className="text-xs text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
                จัดอันดับบทที่ควรเก็บก่อนเพื่อให้คะแนนรวมพุ่งเร็วที่สุด
              </p>
            </div>
          </div>

          <div className="grid gap-3.5 md:grid-cols-2">
            {recommendations.map((rec, idx) => {
              const qm = QUADRANT_META[rec.quadrant];
              return (
                <div
                  key={`${rec.subject}-${rec.topic}`}
                  className="flex flex-col justify-between rounded-xl border border-[#3A3541]/10 bg-[#F4F5FA]/70 p-4 dark:border-[#E7E3FC]/10 dark:bg-[#28243D]/70"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF4C51] text-xs font-bold text-white">
                          {idx + 1}
                        </span>
                        <span
                          className="rounded-md px-2 py-0.5 text-[10.5px] font-bold text-white"
                          style={{ backgroundColor: rec.color }}
                        >
                          {rec.subjectName}
                        </span>
                        <span className="text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                          {rec.topic}
                        </span>
                      </div>
                      <span className="rounded-full bg-[#56CA00]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#43A000] dark:text-[#7CE02B]">
                        +{rec.estimatedGain}% ROI
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#3A3541]/70 dark:text-[#E7E3FC]/70">
                      {rec.actionTip}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#3A3541]/8 pt-3 dark:border-[#E7E3FC]/8">
                    <span className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${qm.bg} ${qm.text}`}>
                      {qm.label}
                    </span>
                    <Link
                      to={`/drill?subject=${encodeURIComponent(rec.subject)}&topic=${encodeURIComponent(rec.topic)}&autoStart=1`}
                      className="no-print neat-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      ฝึกซ่อมบทนี้
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Charts Row: NEATLAB Performance Radar + Score Trend */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="neat-card print-break-avoid p-5">
          <h2 className="text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
            Performance Radar — ความพร้อมรายวิชาเทียบเป้าหมาย
          </h2>
          <p className="text-xs text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
            สีน้ำเงินคือคะแนนปัจจุบัน เทียบกับเส้นเป้าหมายสีฟ้าครามของคณะที่เลือก
          </p>

          <div className="mt-4 h-72 w-full">
            {radarData.length >= 3 ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(148,163,184,0.35)" />
                  <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fill: '#8e8a9e' }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <Radar
                    name="เป้าหมาย (%)"
                    dataKey="target"
                    stroke="#16B1FF"
                    fill="#16B1FF"
                    fillOpacity={0.18}
                    strokeDasharray="4 4"
                  />
                  <Radar
                    name="คะแนนปัจจุบัน (%)"
                    dataKey="accuracy"
                    stroke="#2457F5"
                    fill="#2457F5"
                    fillOpacity={0.38}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={radarData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                  <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="accuracy" name="คะแนนปัจจุบัน (%)" fill="#2457F5" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="target" name="เป้าหมาย (%)" fill="#16B1FF" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="neat-card print-break-avoid p-5">
          <h2 className="text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
            Score Trend — แนวโน้มพัฒนาการคะแนน
          </h2>
          <p className="text-xs text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
            เปอร์เซ็นต์ความแม่นยำย้อนหลังแต่ละรอบ (เส้นประสีเขียวคือเกณฑ์จุดแข็ง 80%)
          </p>

          <div className="mt-4 h-72 w-full">
            {scoreTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip
                    formatter={(val: number) => [`${val}%`, 'ความแม่นยำ']}
                    labelFormatter={(lbl) => {
                      const item = scoreTrend.find((s) => s.label === lbl);
                      return item ? `${item.label}: ${item.title}` : String(lbl);
                    }}
                  />
                  <ReferenceLine y={80} stroke="#56CA00" strokeDasharray="4 4" />
                  <Line
                    type="monotone"
                    dataKey="accuracy"
                    stroke="#2457F5"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#2457F5' }}
                    activeDot={{ r: 6, fill: '#16B1FF' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[#3A3541]/45 dark:text-[#E7E3FC]/45">
                ทำข้อสอบอย่างน้อย 1 ชุดเพื่อดูกราฟแนวโน้มคะแนน
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Speed vs Accuracy Quadrant */}
      <div className="neat-card print-break-avoid p-5">
        <div className="mb-4">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
            <Zap className="h-4 w-4 text-[#FFB400]" />
            เมทริกซ์ ความเร็ว vs ความแม่นยำ (Speed vs Accuracy Quadrant)
          </h2>
          <p className="text-xs text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
            แยกพฤติกรรมการทำข้อสอบออกเป็น 4 กลุ่ม (เกณฑ์เวลาปกติ = 1.0x)
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
          <div className="grid grid-cols-2 gap-3">
            {(['mastered', 'need_speed', 'careless', 'critical'] as const).map((key) => {
              const count = quadrantSummary[key];
              const meta = QUADRANT_META[key];
              return (
                <div key={key} className={`rounded-xl p-4 ${meta.bg}`}>
                  <div className={`text-xs font-bold ${meta.text}`}>{meta.label}</div>
                  <div className={`mt-1 text-2xl font-extrabold ${meta.text}`}>{count} ข้อ</div>
                  <p className="mt-1 text-[11px] text-[#3A3541]/70 dark:text-[#E7E3FC]/75">
                    {meta.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="h-64 w-full rounded-xl border border-[#3A3541]/8 bg-[#F4F5FA]/60 p-2 dark:border-[#E7E3FC]/10 dark:bg-[#28243D]/60">
            {data.topicStats.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 12, right: 16, bottom: 12, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.3)" />
                  <XAxis
                    type="number"
                    dataKey="speedRatio"
                    name="อัตราเวลา"
                    unit="x"
                    domain={[0, 'auto']}
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="accuracy"
                    name="ความแม่นยำ"
                    unit="%"
                    domain={[0, 100]}
                    tick={{ fontSize: 11 }}
                  />
                  <ZAxis type="number" dataKey="attempted" range={[70, 240]} name="จำนวนข้อ" />
                  <ReferenceLine x={1.15} stroke="#FFB400" strokeDasharray="4 4" />
                  <ReferenceLine y={70} stroke="#56CA00" strokeDasharray="4 4" />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    content={({ payload }) => {
                      if (!payload || !payload.length) return null;
                      const pt = payload[0].payload as TopicAnalytic;
                      return (
                        <div className="neat-card p-2.5 text-xs">
                          <div className="font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                            {pt.subjectName} · {pt.topic}
                          </div>
                          <div className="mt-1 text-[#3A3541]/70 dark:text-[#E7E3FC]/75">
                            แม่นยำ: <strong>{pt.accuracy}%</strong> ({pt.correct}/{pt.attempted})
                          </div>
                          <div className="text-[#3A3541]/70 dark:text-[#E7E3FC]/75">
                            ความเร็ว: <strong>{pt.speedRatio}x</strong> ({pt.avgTimeSec} วิ / เกณฑ์ {pt.avgExpectedSec} วิ)
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Scatter name="บทเรียน" data={data.topicStats} fill="#2457F5" />
                </ScatterChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[#3A3541]/45 dark:text-[#E7E3FC]/45">
                กราฟการกระจายบทเรียนจะปรากฏเมื่อมีข้อมูลการทำข้อสอบ
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Target Score Gap with Circular Rings */}
      <div className="neat-card print-break-avoid p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
              <Target className="h-4 w-4 text-[#56CA00]" />
              Target Score Gap — เทียบคะแนนคณะเป้าหมาย
            </h2>
            <p className="text-xs text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
              เลือกสายคณะเป้าหมายหรือปรับคะแนนเป้าหมายรายวิชาได้อิสระ
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <select
              value={selectedFaculty}
              onChange={(e) => handleApplyPreset(e.target.value)}
              className="rounded-lg border border-[#3A3541]/16 bg-white px-3 py-1.5 text-xs text-[#3A3541] dark:border-[#E7E3FC]/16 dark:bg-[#28243D] dark:text-[#E7E3FC]"
            >
              {facultyPresets.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <button
              onClick={handleSaveTargets}
              disabled={savingTargets}
              className="neat-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {savingTargets ? 'กำลังบันทึก...' : savedNotice ? 'บันทึกแล้ว!' : 'บันทึกเป้าหมาย'}
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {subjectStats.map((s) => {
            const target = editableTargets[s.code] ?? 0;
            const gap = target > 0 && s.attempted > 0 ? target - s.accuracy : null;
            const ringColor =
              s.attempted === 0
                ? '#94a3b8'
                : target > 0 && s.accuracy >= target
                  ? '#56CA00'
                  : s.accuracy >= 50
                    ? '#2457F5'
                    : '#FF4C51';
            return (
              <div
                key={s.code}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#3A3541]/10 bg-[#F4F5FA]/50 p-3.5 dark:border-[#E7E3FC]/10 dark:bg-[#28243D]/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="truncate">{s.shortName}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[#3A3541]/60 dark:text-[#E7E3FC]/60">
                    <span>เป้า:</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={target}
                      onChange={(e) =>
                        setEditableTargets((prev) => ({
                          ...prev,
                          [s.code]: Math.min(100, Math.max(0, Number(e.target.value || 0))),
                        }))
                      }
                      className="w-12 rounded-md border border-[#3A3541]/16 bg-white px-1.5 py-0.5 text-center font-mono text-xs font-bold text-[#3A3541] dark:border-[#E7E3FC]/16 dark:bg-[#312D4B] dark:text-[#E7E3FC]"
                    />
                    <span>%</span>
                  </div>
                  <div className="mt-1 text-[11px]">
                    {gap !== null ? (
                      <span
                        className={`font-bold ${gap <= 0 ? 'text-[#56CA00]' : 'text-[#FF4C51]'}`}
                      >
                        {gap <= 0 ? '✓ ถึงเป้าแล้ว' : `ขาดอีก ${gap}%`}
                      </span>
                    ) : (
                      <span className="text-[#3A3541]/45 dark:text-[#E7E3FC]/45">ยังไม่ได้ทดสอบ</span>
                    )}
                  </div>
                </div>
                <CircularProgress
                  value={s.accuracy}
                  size={48}
                  strokeWidth={4.5}
                  color={ringColor}
                  showLabel
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Topic Mastery Table */}
      <div className="neat-card p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-bold text-[#3A3541] dark:text-[#E7E3FC]">
              ตารางวิเคราะห์รายบททั้งหมด ({filteredTopics.length} บท)
            </h2>
            <p className="text-xs text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
              เรียงจากบทที่แม่นยำน้อยที่สุดไปมากที่สุด พร้อมปุ่มเข้าฝึกซ่อมรายบท
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <select
              value={topicSubjectFilter}
              onChange={(e) => setTopicSubjectFilter(e.target.value)}
              className="rounded-lg border border-[#3A3541]/16 bg-white px-3 py-1.5 text-xs text-[#3A3541] dark:border-[#E7E3FC]/16 dark:bg-[#28243D] dark:text-[#E7E3FC]"
            >
              <option value="ALL">ทุกวิชา</option>
              {testedSubjects.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.shortName}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              {([
                { id: 'ALL', label: 'ทั้งหมด' },
                { id: 'weak', label: 'จุดอ่อน' },
                { id: 'moderate', label: 'พอใช้' },
                { id: 'strong', label: 'จุดแข็ง' },
              ] as const).map((st) => (
                <button
                  key={st.id}
                  onClick={() => setTopicStatusFilter(st.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    topicStatusFilter === st.id
                      ? 'neat-gradient text-white'
                      : 'bg-[#F4F5FA] text-[#3A3541]/70 dark:bg-[#28243D] dark:text-[#E7E3FC]/70'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredTopics.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#3A3541]/45 dark:text-[#E7E3FC]/45">
            ยังไม่มีข้อมูลบทเรียนตามตัวกรองที่เลือก
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#3A3541]/10 text-[11px] uppercase tracking-wider text-[#3A3541]/50 dark:border-[#E7E3FC]/10 dark:text-[#E7E3FC]/50">
                  <th className="py-2.5 pr-4 font-semibold">วิชา / บทเรียน</th>
                  <th className="py-2.5 pr-4 font-semibold">ความแม่นยำ</th>
                  <th className="py-2.5 pr-4 font-semibold">เวลาเฉลี่ย / เกณฑ์</th>
                  <th className="py-2.5 pr-4 font-semibold">กลุ่มพฤติกรรม</th>
                  <th className="no-print py-2.5 text-right font-semibold">ฝึกซ่อม</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3A3541]/8 dark:divide-[#E7E3FC]/8">
                {filteredTopics.map((t) => {
                  const qm = QUADRANT_META[t.quadrant];
                  return (
                    <tr
                      key={`${t.subject}-${t.topic}`}
                      className="hover:bg-[#3A3541]/[0.025] dark:hover:bg-white/[0.025]"
                    >
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                            style={{ backgroundColor: t.color }}
                          >
                            {t.subjectName}
                          </span>
                          <span className="font-semibold text-[#3A3541] dark:text-[#E7E3FC]">
                            {t.topic}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2.5">
                          <CircularProgress
                            value={t.accuracy}
                            size={28}
                            strokeWidth={3}
                            color={
                              t.status === 'strong'
                                ? '#56CA00'
                                : t.status === 'moderate'
                                  ? '#FFB400'
                                  : '#FF4C51'
                            }
                          />
                          <span className="font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                            {t.accuracy}%
                          </span>
                          <span className="text-[#3A3541]/45 dark:text-[#E7E3FC]/45">
                            ({t.correct}/{t.attempted})
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-[#3A3541]/70 dark:text-[#E7E3FC]/75">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[#16B1FF]" />
                          {t.avgTimeSec} วิ / {t.avgExpectedSec} วิ ({t.speedRatio}x)
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-block rounded-md px-2.5 py-0.5 text-[11px] font-bold ${qm.bg} ${qm.text}`}
                        >
                          {qm.label}
                        </span>
                      </td>
                      <td className="no-print py-3 text-right">
                        <Link
                          to={`/drill?subject=${encodeURIComponent(t.subject)}&topic=${encodeURIComponent(t.topic)}&autoStart=1`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#2457F5]/12 px-2.5 py-1 text-[11px] font-bold text-[#2457F5] hover:bg-[#2457F5]/20 dark:bg-[#4E8BFF]/18 dark:text-[#8BB4FF]"
                        >
                          ฝึกบทนี้ →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
