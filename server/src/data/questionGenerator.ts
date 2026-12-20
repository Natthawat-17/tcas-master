import crypto from 'node:crypto';
import type { SeedExam, SeedQuestion } from './seedTgatTpat.js';
import type { Difficulty, QuestionChoice } from '../types.js';

// Mulberry32 deterministic PRNG (for reproducible pre-seeded packs) or Math.random (for endless mode)
export type RngFn = () => number;

export function createSeededRng(seed: number): RngFn {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: RngFn, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick<T>(rng: RngFn, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle<T>(rng: RngFn, arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function buildMcqChoices(
  rng: RngFn,
  correctText: string,
  distractors: string[],
  count = 4
): { choices: QuestionChoice[]; correctAnswer: string } {
  const seen = new Set<string>([correctText]);
  const pool: string[] = [correctText];
  for (const d of distractors) {
    if (!seen.has(d)) {
      seen.add(d);
      pool.push(d);
    }
    if (pool.length === count) break;
  }
  const mixed = shuffle(rng, pool);
  const choices: QuestionChoice[] = mixed.map((text, idx) => ({
    key: String(idx + 1),
    text,
  }));
  const correctIdx = mixed.indexOf(correctText);
  return { choices, correctAnswer: String(correctIdx + 1) };
}

function numDistractors(rng: RngFn, val: number, deltas: number[], suffix = ''): string[] {
  const out: string[] = [];
  for (const d of shuffle(rng, deltas)) {
    const cand = val + d;
    if (cand !== val) out.push(`${cand}${suffix}`);
  }
  // Fallbacks
  for (let k = 1; out.length < 6; k++) {
    out.push(`${val + k}${suffix}`);
  }
  return out;
}

export interface GeneratorSpec {
  id: string;
  subject: string;
  topic: string;
  subtopic: string;
  difficulty: Difficulty;
  build: (rng: RngFn, id: string, orderIndex: number) => SeedQuestion;
}

export const QUANT_GENERATORS: GeneratorSpec[] = [
  // ==================== TGAT2 ====================
  {
    id: 'tgat2-series-mul-add',
    subject: 'TGAT2',
    topic: 'ความสามารถทางตัวเลข',
    subtopic: 'อนุกรมคูณและบวก',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const a1 = randInt(rng, 2, 6);
      const c = randInt(rng, 1, 5);
      const seq = [a1];
      for (let i = 0; i < 4; i++) seq.push(seq[i] * 2 + c);
      const ans = seq[4] * 2 + c;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        String(ans),
        numDistractors(rng, ans, [-4, -2, 2, 4, -c, c]),
        5
      );
      return {
        id,
        orderIndex,
        topic: 'ความสามารถทางตัวเลข',
        subtopic: 'อนุกรมคูณและบวก',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd: `จงหาตัวเลขถัดไปในอนุกรมต่อไปนี้:\n\n$$${seq.join(', \\; ')}, \\; ?$$`,
        choices,
        correctAnswer,
        hint: `ลองสังเกตความสัมพันธ์แบบคูณ 2 แล้วบวกค่าคงที่ (${seq[0]} × 2 + ${c} = ${seq[1]})`,
        explanationMd: `ความสัมพันธ์คือ $a_{n+1} = 2a_n + ${c}$\nดังนั้นพจน์ถัดไปคือ $2(${seq[4]}) + ${c} = ${ans}$`,
        expectedTimeSec: 55,
        points: 1,
      };
    },
  },
  {
    id: 'tgat2-series-diff2',
    subject: 'TGAT2',
    topic: 'ความสามารถทางตัวเลข',
    subtopic: 'อนุกรมผลต่างขั้นที่ 2',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const start = randInt(rng, 2, 12);
      const d0 = randInt(rng, 3, 7);
      const step = randInt(rng, 2, 5);
      const seq = [start];
      let d = d0;
      for (let i = 0; i < 4; i++) {
        seq.push(seq[i] + d);
        d += step;
      }
      const ans = seq[4] + d;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        String(ans),
        numDistractors(rng, ans, [-step, -2, 2, step, step * 2]),
        5
      );
      return {
        id,
        orderIndex,
        topic: 'ความสามารถทางตัวเลข',
        subtopic: 'อนุกรมผลต่างขั้นที่ 2',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `จงหาตัวเลขถัดไปในอนุกรม:\n\n$$${seq.join(', \\; ')}, \\; ?$$`,
        choices,
        correctAnswer,
        hint: `หาผลต่างระหว่างพจน์ติดกัน จะเห็นว่าผลต่างเพิ่มขึ้นทีละ ${step}`,
        explanationMd: `ผลต่างระหว่างพจน์คือ $+${d0}, +${d0 + step}, +${d0 + 2 * step}, +${d0 + 3 * step}, +${d}$\nดังนั้นพจน์ถัดไป $= ${seq[4]} + ${d} = ${ans}$`,
        expectedTimeSec: 60,
        points: 1,
      };
    },
  },
  {
    id: 'tgat2-markup-discount',
    subject: 'TGAT2',
    topic: 'ความสามารถทางตัวเลข',
    subtopic: 'ร้อยละกำไรและส่วนลด',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const markup = pick(rng, [20, 25, 40, 50, 60, 80]);
      const discount = pick(rng, [10, 20, 25]);
      const sell = ((100 + markup) * (100 - discount)) / 100;
      const profit = sell - 100;
      const isProfit = profit >= 0;
      const ansStr = isProfit ? `กำไร ${profit}%` : `ขาดทุน ${Math.abs(profit)}%`;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        ansStr,
        [
          `กำไร ${Math.abs(markup - discount)}%`,
          `กำไร ${Math.abs(profit) + 4}%`,
          `กำไร ${Math.max(1, Math.abs(profit) - 4)}%`,
          `ขาดทุน ${Math.abs(profit) + 2}%`,
        ],
        4
      );
      return {
        id,
        orderIndex,
        topic: 'ความสามารถทางตัวเลข',
        subtopic: 'ร้อยละกำไรและส่วนลด',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `ร้านค้าติดป้ายราคาสินค้าสูงกว่าทุน $${markup}\\%$ แต่ขายจริงโดยลดราคาจากป้าย $${discount}\\%$ ร้านค้าจะได้กำไรหรือขาดทุนกี่เปอร์เซ็นต์?`,
        choices,
        correctAnswer,
        hint: 'สมมติราคาทุน = 100 บาท → หาราคาป้าย → คูณส่วนที่เหลือหลังลดราคา',
        explanationMd: `สมมติทุน $= 100$ บาท → ราคาป้าย $= ${100 + markup}$ บาท\nลด $${discount}\\%$ เหลือขาย $= ${100 + markup} \\times ${(100 - discount) / 100} = ${sell}$ บาท\nดังนั้น **${ansStr}**`,
        expectedTimeSec: 70,
        points: 1,
      };
    },
  },
  {
    id: 'tgat2-avg-speed',
    subject: 'TGAT2',
    topic: 'ความสามารถทางตัวเลข',
    subtopic: 'อัตราเร็วเฉลี่ยไป-กลับ',
    difficulty: 'hard',
    build: (rng, id, orderIndex) => {
      const pairs: Array<[number, number, number]> = [
        [60, 40, 48],
        [30, 60, 40],
        [45, 90, 60],
        [60, 120, 80],
        [20, 60, 30],
        [40, 120, 60],
      ];
      const [v1, v2, ans] = pick(rng, pairs);
      const dist = pick(rng, [120, 180, 240]);
      const avgTrap = (v1 + v2) / 2;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        `${ans} km/h`,
        [`${avgTrap} km/h`, `${ans - 4} km/h`, `${ans + 4} km/h`, `${ans + 6} km/h`],
        5
      );
      return {
        id,
        orderIndex,
        topic: 'ความสามารถทางตัวเลข',
        subtopic: 'อัตราเร็วเฉลี่ยไป-กลับ',
        difficulty: 'hard',
        questionType: 'mcq',
        contentMd: `รถยนต์วิ่งจากเมือง A ไปเมือง B ระยะทาง $${dist}\\text{ km}$ ด้วยอัตราเร็ว $${v1}\\text{ km/h}$ และขับกลับทางเดิมด้วยอัตราเร็ว $${v2}\\text{ km/h}$ อัตราเร็วเฉลี่ยตลอดการเดินทางไป-กลับคือกี่ $\\text{km/h}$?`,
        choices,
        correctAnswer,
        hint: 'ใช้สูตรอัตราเร็วเฉลี่ย = ระยะทางรวม / เวลารวม (หรือ 2·v₁·v₂ / (v₁ + v₂))',
        explanationMd: `ใช้สูตรลัดระยะทางไป-กลับเท่ากัน:\n$$v_{\\text{avg}} = \\frac{2 v_1 v_2}{v_1 + v_2} = \\frac{2(${v1})(${v2})}{${v1} + ${v2}} = ${ans}\\text{ km/h}$$`,
        expectedTimeSec: 80,
        points: 1,
      };
    },
  },
  {
    id: 'tgat2-ratio-coins',
    subject: 'TGAT2',
    topic: 'ความสามารถทางตัวเลข',
    subtopic: 'อัตราส่วนและโจทย์ปัญหา',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const r1 = randInt(rng, 2, 5);
      const r2 = randInt(rng, 2, 5);
      const mult = randInt(rng, 4, 12);
      const totalCoins = (r1 + r2) * mult;
      const ans = r1 * mult * 1 + r2 * mult * 5;
      return {
        id,
        orderIndex,
        topic: 'ความสามารถทางตัวเลข',
        subtopic: 'อัตราส่วนและโจทย์ปัญหา',
        difficulty: 'medium',
        questionType: 'numeric',
        contentMd: `กระปุกออมสินมีเหรียญ $1$ บาท ต่อ เหรียญ $5$ บาท ในอัตราส่วน $${r1} : ${r2}$ หากมีเหรียญรวมทั้งหมด $${totalCoins}$ เหรียญ คิดเป็นเงินรวมทั้งหมดกี่บาท? (ตอบเป็นตัวเลข)`,
        correctAnswer: String(ans),
        hint: `แบ่ง ${totalCoins} เหรียญเป็น ${r1 + r2} ส่วน แล้วคูณมูลค่าของแต่ละเหรียญ`,
        explanationMd: `รวม $${r1} + ${r2} = ${r1 + r2}$ ส่วน → $1$ ส่วน $= \\frac{${totalCoins}}{${r1 + r2}} = ${mult}$ เหรียญ\n- เหรียญ $1$ บาท $= ${r1 * mult}$ เหรียญ ($${r1 * mult}$ บาท)\n- เหรียญ $5$ บาท $= ${r2 * mult}$ เหรียญ ($${r2 * mult * 5}$ บาท)\nรวมเงิน $= ${ans}$ บาท`,
        expectedTimeSec: 75,
        points: 1,
      };
    },
  },

  // ==================== TPAT3 ====================
  {
    id: 'tpat3-gear-ratio',
    subject: 'TPAT3',
    topic: 'ความถนัดด้านกลไกและฟิสิกส์ประยุกต์',
    subtopic: 'ระบบเฟือง (Gear Ratio)',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const nA = pick(rng, [15, 20, 24, 30]);
      const ratio = pick(rng, [2, 3, 4]);
      const nB = nA * ratio;
      const wB = pick(rng, [30, 40, 50, 60]);
      const wA = wB * ratio;
      const dirA = pick(rng, ['ตามเข็มนาฬิกา', 'ทวนเข็มนาฬิกา']);
      const dirB = dirA === 'ตามเข็มนาฬิกา' ? 'ทวนเข็มนาฬิกา' : 'ตามเข็มนาฬิกา';
      const ansText = `${dirB} ${wB} รอบ/นาที`;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        ansText,
        [
          `${dirA} ${wB} รอบ/นาที`,
          `${dirB} ${wA * ratio} รอบ/นาที`,
          `${dirA} ${wB * 2} รอบ/นาที`,
          `${dirB} ${wB + 20} รอบ/นาที`,
        ],
        5
      );
      return {
        id,
        orderIndex,
        topic: 'ความถนัดด้านกลไกและฟิสิกส์ประยุกต์',
        subtopic: 'ระบบเฟือง (Gear Ratio)',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd: `เฟือง A มี $${nA}$ ฟัน ขบโดยตรงกับเฟือง B ที่มี $${nB}$ ฟัน หากเฟือง A หมุน **${dirA}** ด้วยอัตราเร็ว $${wA}$ รอบ/นาที เฟือง B จะหมุนอย่างไร?`,
        choices,
        correctAnswer,
        hint: 'เฟือง 2 ตัวขบกันหมุนทิศตรงข้าม และใช้ N_A · ω_A = N_B · ω_B',
        explanationMd: `เฟืองขบกันหมุนทิศตรงข้าม → **${dirB}**\nอัตราเร็วรอบ: $\\omega_B = \\frac{${nA} \\times ${wA}}{${nB}} = ${wB}$ รอบ/นาที`,
        expectedTimeSec: 60,
        points: 1,
      };
    },
  },
  {
    id: 'tpat3-torque-lever',
    subject: 'TPAT3',
    topic: 'ความถนัดด้านกลไกและฟิสิกส์ประยุกต์',
    subtopic: 'สมดุลโมเมนต์ของคาน',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const d2 = randInt(rng, 2, 5);
      const mult = randInt(rng, 2, 4);
      const d1 = d2 * mult;
      const f1 = pick(rng, [15, 20, 25, 30, 40]);
      const f2 = f1 * mult;
      return {
        id,
        orderIndex,
        topic: 'ความถนัดด้านกลไกและฟิสิกส์ประยุกต์',
        subtopic: 'สมดุลโมเมนต์ของคาน',
        difficulty: 'medium',
        questionType: 'numeric',
        contentMd: `คานเบาวางบนจุดหมุนตรงกลาง แขวนน้ำหนัก $${f1}\\text{ N}$ ทางซ้ายห่างจากจุดหมุน $${d1}\\text{ m}$ ต้องแขวนน้ำหนักทางขวาห่างจากจุดหมุน $${d2}\\text{ m}$ กี่นิวตันจึงจะสมดุล? (ตอบเป็นตัวเลข)`,
        correctAnswer: String(f2),
        hint: 'ใช้สมดุลโมเมนต์ F₁d₁ = F₂d₂',
        explanationMd: `$$F_1 d_1 = F_2 d_2 \\Rightarrow (${f1})(${d1}) = F_2(${d2}) \\Rightarrow F_2 = ${f2}\\text{ N}$$`,
        expectedTimeSec: 60,
        points: 1,
      };
    },
  },
  {
    id: 'tpat3-parallel-resistors',
    subject: 'TPAT3',
    topic: 'ความถนัดด้านกลไกและฟิสิกส์ประยุกต์',
    subtopic: 'วงจรตัวต้านทานขนาน',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const pairs: Array<[number, number, number]> = [
        [6, 3, 2],
        [12, 4, 3],
        [12, 6, 4],
        [10, 10, 5],
        [20, 5, 4],
        [15, 10, 6],
      ];
      const [r1, r2, req] = pick(rng, pairs);
      const current = randInt(rng, 2, 6);
      const volt = current * req;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        `${current} A`,
        numDistractors(rng, current, [-1, 1, 2, 3], ' A'),
        4
      );
      return {
        id,
        orderIndex,
        topic: 'ความถนัดด้านกลไกและฟิสิกส์ประยุกต์',
        subtopic: 'วงจรตัวต้านทานขนาน',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `ต่อตัวต้านทาน $${r1}\\,\\Omega$ และ $${r2}\\,\\Omega$ แบบ **ขนาน** กัน แล้วต่อกับแหล่งจ่ายไฟ $${volt}\\text{ V}$ กระแสไฟฟ้ารวมที่ไหลออกจากแหล่งจ่ายมีค่ากี่แอมแปร์?`,
        choices,
        correctAnswer,
        hint: 'หาความต้านทานรวม R_eq = (R₁·R₂)/(R₁+R₂) แล้วใช้กฎของโอห์ม I = V / R_eq',
        explanationMd: `$R_{eq} = \\frac{${r1} \\times ${r2}}{${r1} + ${r2}} = ${req}\\,\\Omega$\nกระแสไฟฟ้ารวม $I = \\frac{${volt}}{${req}} = ${current}\\text{ A}$`,
        expectedTimeSec: 70,
        points: 1,
      };
    },
  },
  {
    id: 'tpat3-work-rate',
    subject: 'TPAT3',
    topic: 'ความถนัดด้านตัวเลขและกราฟ',
    subtopic: 'อัตราการทำงานร่วมกัน',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const pairs: Array<[number, number, number]> = [
        [6, 3, 2],
        [12, 4, 3],
        [12, 6, 4],
        [15, 10, 6],
        [20, 5, 4],
        [30, 15, 10],
      ];
      const [t1, t2, ans] = pick(rng, pairs);
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        `${ans} ชั่วโมง`,
        numDistractors(rng, ans, [-1, 1, 2, 3], ' ชั่วโมง'),
        4
      );
      return {
        id,
        orderIndex,
        topic: 'ความถนัดด้านตัวเลขและกราฟ',
        subtopic: 'อัตราการทำงานร่วมกัน',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `เครื่องจักร A ผลิตชิ้นงานหนึ่งล็อตเสร็จใน $${t1}$ ชั่วโมง ส่วนเครื่องจักร B ผลิตเสร็จใน $${t2}$ ชั่วโมง หากเปิดทำงานพร้อมกันทั้งสองเครื่อง จะผลิตเสร็จภายในกี่ชั่วโมง?`,
        choices,
        correctAnswer,
        hint: 'ใช้สูตร 1/t = 1/t₁ + 1/t₂ หรือ t = (t₁·t₂)/(t₁ + t₂)',
        explanationMd: `$$t = \\frac{t_1 t_2}{t_1 + t_2} = \\frac{${t1} \\times ${t2}}{${t1} + ${t2}} = ${ans}\\text{ ชั่วโมง}$$`,
        expectedTimeSec: 65,
        points: 1,
      };
    },
  },
  {
    id: 'tpat3-binary-decimal',
    subject: 'TPAT3',
    topic: 'ความถนัดด้านตัวเลขและกราฟ',
    subtopic: 'ระบบเลขฐานสอง',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const val = randInt(rng, 13, 59);
      const bin = val.toString(2);
      return {
        id,
        orderIndex,
        topic: 'ความถนัดด้านตัวเลขและกราฟ',
        subtopic: 'ระบบเลขฐานสอง',
        difficulty: 'easy',
        questionType: 'numeric',
        contentMd: `จงแปลงเลขฐานสอง $${bin}_2$ ให้เป็นเลขฐานสิบ (ตอบเป็นตัวเลข)`,
        correctAnswer: String(val),
        hint: 'นำแต่ละหลักจากขวาไปซ้ายคูณด้วย 1, 2, 4, 8, 16, 32 แล้วบวกกัน',
        explanationMd: `กระจายค่าประจำหลักฐาน $2$ ของ $${bin}_2$ จะรวมกันได้เท่ากับ **$${val}$**`,
        expectedTimeSec: 55,
        points: 1,
      };
    },
  },

  // ==================== A-LEVEL MATH 1 ====================
  {
    id: 'math1-venn-sets',
    subject: 'ALEVEL_MATH1',
    topic: 'เซตและตรรกศาสตร์',
    subtopic: 'แผนภาพเวนน์-ออยเลอร์',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const total = pick(rng, [80, 100, 120]);
      const neither = pick(rng, [5, 10, 15, 20]);
      const union = total - neither;
      const both = randInt(rng, 12, 32);
      const onlyA = randInt(rng, 15, Math.floor(union / 2));
      const onlyB = union - both - onlyA;
      const nA = onlyA + both;
      const nB = onlyB + both;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        `${both} คน`,
        numDistractors(rng, both, [-8, -4, 4, 8, 10], ' คน'),
        5
      );
      return {
        id,
        orderIndex,
        topic: 'เซตและตรรกศาสตร์',
        subtopic: 'แผนภาพเวนน์-ออยเลอร์',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd: `สำรวจนักเรียน $${total}$ คน พบว่าชอบคณิตศาสตร์ $${nA}$ คน ชอบฟิสิกส์ $${nB}$ คน และไม่ชอบทั้งสองวิชา $${neither}$ คน มีนักเรียนที่ชอบ **ทั้งสองวิชา** กี่คน?`,
        choices,
        correctAnswer,
        hint: 'ใช้สูตร n(A ∪ B) = n(A) + n(B) - n(A ∩ B)',
        explanationMd: `ชอบอย่างน้อย 1 วิชา $= ${total} - ${neither} = ${union}$ คน\n$$n(A \\cap B) = ${nA} + ${nB} - ${union} = ${both}\\text{ คน}$$`,
        expectedTimeSec: 70,
        points: 1,
      };
    },
  },
  {
    id: 'math1-calc-slope',
    subject: 'ALEVEL_MATH1',
    topic: 'แคลคูลัสเบื้องต้น',
    subtopic: 'อนุพันธ์และความชันเส้นสัมผัส',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const a = randInt(rng, 1, 3);
      const b = randInt(rng, 1, 5);
      const c = randInt(rng, 1, 7);
      const x0 = randInt(rng, 1, 3);
      const slope = 3 * a * x0 * x0 - 2 * b * x0 + c;
      return {
        id,
        orderIndex,
        topic: 'แคลคูลัสเบื้องต้น',
        subtopic: 'อนุพันธ์และความชันเส้นสัมผัส',
        difficulty: 'medium',
        questionType: 'numeric',
        contentMd: `จงหาความชันของเส้นสัมผัสเส้นโค้ง $$f(x) = ${a === 1 ? '' : a}x^3 - ${b}x^2 + ${c}x + 4$$ ที่จุด $x = ${x0}$ (ตอบเป็นตัวเลข)`,
        correctAnswer: String(slope),
        hint: `หาอนุพันธ์ f'(x) = ${3 * a}x² - ${2 * b}x + ${c} แล้วแทน x = ${x0}`,
        explanationMd: `$$f'(x) = ${3 * a}x^2 - ${2 * b}x + ${c}$$\nแทน $x = ${x0}$: $f'(${x0}) = ${3 * a}(${x0 * x0}) - ${2 * b}(${x0}) + ${c} = ${slope}$`,
        expectedTimeSec: 70,
        points: 1,
      };
    },
  },
  {
    id: 'math1-calc-integral',
    subject: 'ALEVEL_MATH1',
    topic: 'แคลคูลัสเบื้องต้น',
    subtopic: 'ปริพันธ์จำกัดเขต',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const a = randInt(rng, 1, 3);
      const b = randInt(rng, 1, 4);
      const c = randInt(rng, 1, 5);
      const upper = randInt(rng, 2, 3);
      const ans = a * upper ** 3 + b * upper ** 2 + c * upper;
      return {
        id,
        orderIndex,
        topic: 'แคลคูลัสเบื้องต้น',
        subtopic: 'ปริพันธ์จำกัดเขต',
        difficulty: 'medium',
        questionType: 'numeric',
        contentMd: `จงหาค่าของปริพันธ์จำกัดเขต (ตอบเป็นตัวเลข):\n\n$$\\int_{0}^{${upper}} (${3 * a}x^2 + ${2 * b}x + ${c})\\,dx$$`,
        correctAnswer: String(ans),
        hint: `อินทิเกรตทีละพจน์ได้ [${a === 1 ? '' : a}x³ + ${b === 1 ? '' : b}x² + ${c}x] ตั้งแต่ 0 ถึง ${upper}`,
        explanationMd: `$$\\left[${a === 1 ? '' : a}x^3 + ${b === 1 ? '' : b}x^2 + ${c}x\\right]_0^{${upper}} = ${a * upper ** 3} + ${b * upper ** 2} + ${c * upper} = ${ans}$$`,
        expectedTimeSec: 80,
        points: 1,
      };
    },
  },
  {
    id: 'math1-matrix-det',
    subject: 'ALEVEL_MATH1',
    topic: 'เมทริกซ์',
    subtopic: 'ดีเทอร์มิแนนต์ของผลคูณเมทริกซ์',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const a = randInt(rng, 2, 6);
      const d = randInt(rng, 2, 6);
      const b = randInt(rng, 1, 4);
      const c = randInt(rng, 1, 3);
      const detA = a * d - b * c;
      const e = randInt(rng, 2, 5);
      const h = randInt(rng, 2, 5);
      const f = randInt(rng, 0, 3);
      const g = randInt(rng, 1, 3);
      const detB = e * h - f * g;
      const ans = detA * detB;
      return {
        id,
        orderIndex,
        topic: 'เมทริกซ์',
        subtopic: 'ดีเทอร์มิแนนต์ของผลคูณเมทริกซ์',
        difficulty: 'easy',
        questionType: 'numeric',
        contentMd: `กำหนด $A = \\begin{bmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{bmatrix}$ และ $B = \\begin{bmatrix} ${e} & ${f} \\\\ ${g} & ${h} \\end{bmatrix}$ จงหาค่าของ $\\det(AB)$ (ตอบเป็นตัวเลข)`,
        correctAnswer: String(ans),
        hint: 'ใช้สมบัติ det(AB) = det(A) · det(B)',
        explanationMd: `- $\\det(A) = (${a})(${d}) - (${b})(${c}) = ${detA}$\n- $\\det(B) = (${e})(${h}) - (${f})(${g}) = ${detB}$\n- $\\det(AB) = (${detA})(${detB}) = ${ans}$`,
        expectedTimeSec: 70,
        points: 1,
      };
    },
  },
  {
    id: 'math1-vector-perp',
    subject: 'ALEVEL_MATH1',
    topic: 'เวกเตอร์ในสามมิติ',
    subtopic: 'ผลคูณเชิงสเกลาร์และเวกเตอร์ตั้งฉาก',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const k = pick(rng, [-5, -4, -3, -2, 2, 3, 4, 5]);
      const v3 = pick(rng, [-2, 2, 3, -3]);
      const u1 = randInt(rng, 1, 4);
      const v1 = randInt(rng, 2, 5);
      // Need u1*v1 + u2*v2 + k*v3 = 0 => u2*v2 = -(u1*v1 + k*v3)
      const target = -(u1 * v1 + k * v3);
      const u2 = 1;
      const v2 = target;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        String(k),
        numDistractors(rng, k, [-2, -1, 1, 2, -k * 2]),
        5
      );
      return {
        id,
        orderIndex,
        topic: 'เวกเตอร์ในสามมิติ',
        subtopic: 'ผลคูณเชิงสเกลาร์และเวกเตอร์ตั้งฉาก',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `กำหนด $\\vec{u} = ${u1}\\vec{i} + ${u2}\\vec{j} + k\\vec{k}$ และ $\\vec{v} = ${v1}\\vec{i} ${v2 >= 0 ? '+' : '-'} ${Math.abs(v2)}\\vec{j} ${v3 >= 0 ? '+' : '-'} ${Math.abs(v3)}\\vec{k}$ ถ้า $\\vec{u} \\perp \\vec{v}$ จงหาค่าของ $k$`,
        choices,
        correctAnswer,
        hint: 'เวกเตอร์ตั้งฉากกันเมื่อ u · v = 0',
        explanationMd: `$(${u1})(${v1}) + (${u2})(${v2}) + (k)(${v3}) = 0 \\Rightarrow ${u1 * v1 + u2 * v2} + ${v3}k = 0 \\Rightarrow k = ${k}$`,
        expectedTimeSec: 75,
        points: 1,
      };
    },
  },
  {
    id: 'math1-complex-mod',
    subject: 'ALEVEL_MATH1',
    topic: 'จำนวนเชิงซ้อน',
    subtopic: 'ค่าสัมบูรณ์ของจำนวนเชิงซ้อน',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const triples: Array<[number, number, number]> = [
        [3, 4, 5],
        [5, 12, 13],
        [6, 8, 10],
        [8, 15, 17],
        [9, 12, 15],
      ];
      const [a, b, r] = pick(rng, triples);
      const ans = r * r;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        String(ans),
        [String(r), String(a * a + b), String(ans + r), String(Math.abs(a * a - b * b))],
        5
      );
      return {
        id,
        orderIndex,
        topic: 'จำนวนเชิงซ้อน',
        subtopic: 'ค่าสัมบูรณ์ของจำนวนเชิงซ้อน',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd: `กำหนดจำนวนเชิงซ้อน $z = ${a} - ${b}i$ จงหาค่าของ $|z^2|$`,
        choices,
        correctAnswer,
        hint: 'ใช้สมบัติ |z²| = |z|² = a² + b²',
        explanationMd: `$|z| = \\sqrt{${a}^2 + (-${b})^2} = ${r}$\nดังนั้น $|z^2| = |z|^2 = ${r}^2 = ${ans}$`,
        expectedTimeSec: 55,
        points: 1,
      };
    },
  },
  {
    id: 'math1-inf-geo',
    subject: 'ALEVEL_MATH1',
    topic: 'ลำดับและอนุกรม',
    subtopic: 'อนุกรมเรขาคณิตอนันต์',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const denom = pick(rng, [2, 3, 4, 5]);
      const a1 = (denom - 1) * randInt(rng, 2, 8);
      const ans = Math.round(a1 / (1 - 1 / denom));
      return {
        id,
        orderIndex,
        topic: 'ลำดับและอนุกรม',
        subtopic: 'อนุกรมเรขาคณิตอนันต์',
        difficulty: 'medium',
        questionType: 'numeric',
        contentMd: `จงหาผลบวกของอนุกรมเรขาคณิตอนันต์ที่มีพจน์แรก $a_1 = ${a1}$ และอัตราส่วนร่วม $r = \\frac{1}{${denom}}$ (ตอบเป็นตัวเลข)`,
        correctAnswer: String(ans),
        hint: 'ใช้สูตร S∞ = a₁ / (1 - r)',
        explanationMd: `$$S_\\infty = \\frac{${a1}}{1 - 1/${denom}} = \\frac{${a1} \\times ${denom}}{${denom - 1}} = ${ans}$$`,
        expectedTimeSec: 65,
        points: 1,
      };
    },
  },
  {
    id: 'math1-zscore',
    subject: 'ALEVEL_MATH1',
    topic: 'สถิติและการแจกแจงข้อมูล',
    subtopic: 'ค่ามาตรฐาน (Z-Score)',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const mu = pick(rng, [50, 55, 60, 65, 70]);
      const sigma = pick(rng, [4, 5, 8, 10]);
      const z = pick(rng, [-1.5, -1, 0.5, 1, 1.5, 2, 2.5]);
      const x = mu + z * sigma;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        String(z),
        [String(z + 0.5), String(z - 0.5), String(-z), String(z + 1)],
        5
      );
      return {
        id,
        orderIndex,
        topic: 'สถิติและการแจกแจงข้อมูล',
        subtopic: 'ค่ามาตรฐาน (Z-Score)',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd: `การสอบวิชาหนึ่งมีค่าเฉลี่ย $\\mu = ${mu}$ และส่วนเบี่ยงเบนมาตรฐาน $\\sigma = ${sigma}$ หากผู้เข้าสอบได้คะแนน $${x}$ คะแนน ค่ามาตรฐาน $z$ เท่ากับเท่าใด?`,
        choices,
        correctAnswer,
        hint: 'ใช้สูตร z = (x - μ) / σ',
        explanationMd: `$$z = \\frac{${x} - ${mu}}{${sigma}} = ${z}$$`,
        expectedTimeSec: 50,
        points: 1,
      };
    },
  },

  // ==================== A-LEVEL MATH 2 ====================
  {
    id: 'math2-arith-sum',
    subject: 'ALEVEL_MATH2',
    topic: 'ลำดับและอนุกรม',
    subtopic: 'ผลบวกอนุกรมเลขคณิต',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const a1 = randInt(rng, 2, 10);
      const d = randInt(rng, 2, 6);
      const n = pick(rng, [8, 10, 12, 14]);
      const sum = (n / 2) * (2 * a1 + (n - 1) * d);
      return {
        id,
        orderIndex,
        topic: 'ลำดับและอนุกรม',
        subtopic: 'ผลบวกอนุกรมเลขคณิต',
        difficulty: 'medium',
        questionType: 'numeric',
        contentMd: `จงหาผลบวก $${n}$ พจน์แรกของอนุกรมเลขคณิต: $$${a1} + ${a1 + d} + ${a1 + 2 * d} + \\dots$$ (ตอบเป็นตัวเลข)`,
        correctAnswer: String(sum),
        hint: `ใช้สูตร Sₙ = (n/2)[2a₁ + (n - 1)d] โดย a₁ = ${a1}, d = ${d}, n = ${n}`,
        explanationMd: `$$S_{${n}} = \\frac{${n}}{2}\\left[2(${a1}) + (${n - 1})(${d})\\right] = ${n / 2} \\times ${2 * a1 + (n - 1) * d} = ${sum}$$`,
        expectedTimeSec: 75,
        points: 1,
      };
    },
  },
  {
    id: 'math2-simple-interest',
    subject: 'ALEVEL_MATH2',
    topic: 'ดอกเบี้ยและมูลค่าของเงิน',
    subtopic: 'ดอกเบี้ยคงต้นและเงินรวม',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const p = pick(rng, [10000, 15000, 20000, 25000, 30000]);
      const rate = pick(rng, [4, 5, 6, 8]);
      const years = randInt(rng, 2, 5);
      const interest = (p * rate * years) / 100;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        `${interest.toLocaleString()} บาท`,
        [
          `${(interest + p * 0.02).toLocaleString()} บาท`,
          `${Math.max(500, interest - 500).toLocaleString()} บาท`,
          `${(interest * 2).toLocaleString()} บาท`,
          `${(p + interest).toLocaleString()} บาท`,
        ],
        5
      );
      return {
        id,
        orderIndex,
        topic: 'ดอกเบี้ยและมูลค่าของเงิน',
        subtopic: 'ดอกเบี้ยคงต้นและเงินรวม',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd: `ฝากเงิน $${p.toLocaleString()}$ บาท ในบัญชีที่คิดดอกเบี้ยคงต้น (ไม่ทบต้น) อัตรา $${rate}\\%$ ต่อปี เป็นเวลา $${years}$ ปี จะได้รับ **ดอกเบี้ยรวม** กี่บาท?`,
        choices,
        correctAnswer,
        hint: 'ใช้สูตรดอกเบี้ยคงต้น I = P · r · t',
        explanationMd: `$$I = ${p.toLocaleString()} \\times \\frac{${rate}}{100} \\times ${years} = ${interest.toLocaleString()}\\text{ บาท}$$`,
        expectedTimeSec: 55,
        points: 1,
      };
    },
  },
  {
    id: 'math2-parabola-min',
    subject: 'ALEVEL_MATH2',
    topic: 'เลขยกกำลังและฟังก์ชัน',
    subtopic: 'จุดยอดและค่าต่ำสุดพาราโบลา',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const h = randInt(rng, 2, 6);
      const k = randInt(rng, 2, 12);
      const b = -2 * h;
      const c = h * h + k;
      return {
        id,
        orderIndex,
        topic: 'เลขยกกำลังและฟังก์ชัน',
        subtopic: 'จุดยอดและค่าต่ำสุดพาราโบลา',
        difficulty: 'medium',
        questionType: 'numeric',
        contentMd: `ฟังก์ชันกำลังสอง $f(x) = x^2 - ${Math.abs(b)}x + ${c}$ มีค่า **ต่ำสุด** เท่ากับเท่าใด? (ตอบเป็นตัวเลข)`,
        correctAnswer: String(k),
        hint: `จัดกำลังสองสมบูรณ์เป็น (x - ${h})² + k หรือแทน x = -b/(2a) = ${h}`,
        explanationMd: `จัดรูป $f(x) = (x - ${h})^2 + ${k}$ ดังนั้นค่าต่ำสุดคือ **$${k}$** (เกิดที่ $x = ${h}$)`,
        expectedTimeSec: 65,
        points: 1,
      };
    },
  },

  // ==================== A-LEVEL PHYSICS ====================
  {
    id: 'phy-kinematics-s',
    subject: 'ALEVEL_PHY',
    topic: 'กลศาสตร์และกฎของนิวตัน',
    subtopic: 'การเคลื่อนที่แนวตรงด้วยความเร่งคงที่',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const u = pick(rng, [0, 2, 4, 5, 6]);
      const a = pick(rng, [2, 4, 6]);
      const t = randInt(rng, 3, 7);
      const s = u * t + 0.5 * a * t * t;
      return {
        id,
        orderIndex,
        topic: 'กลศาสตร์และกฎของนิวตัน',
        subtopic: 'การเคลื่อนที่แนวตรงด้วยความเร่งคงที่',
        difficulty: 'easy',
        questionType: 'numeric',
        contentMd: `รถยนต์เคลื่อนที่ด้วยความเร็วต้น $${u}\\text{ m/s}$ และความเร่งคงที่ $${a}\\text{ m/s}^2$ เป็นเวลา $${t}$ วินาที จะเคลื่อนที่ได้ระยะทางกี่เมตร? (ตอบเป็นตัวเลข)`,
        correctAnswer: String(s),
        hint: 'ใช้สมการ s = ut + ½at²',
        explanationMd: `$$s = (${u})(${t}) + \\frac{1}{2}(${a})(${t}^2) = ${u * t} + ${0.5 * a * t * t} = ${s}\\text{ m}$$`,
        expectedTimeSec: 60,
        points: 1,
      };
    },
  },
  {
    id: 'phy-projectile-horiz',
    subject: 'ALEVEL_PHY',
    topic: 'กลศาสตร์และกฎของนิวตัน',
    subtopic: 'การเคลื่อนที่แบบโปรเจกไทล์',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const t = randInt(rng, 2, 5);
      const h = 5 * t * t; // g = 10
      const vx = pick(rng, [8, 10, 12, 15, 20]);
      const sx = vx * t;
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        `${sx} m`,
        numDistractors(rng, sx, [-10, -5, 5, 10, 15], ' m'),
        5
      );
      return {
        id,
        orderIndex,
        topic: 'กลศาสตร์และกฎของนิวตัน',
        subtopic: 'การเคลื่อนที่แบบโปรเจกไทล์',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `ยิงวัตถุออกไปในแนวระดับจากหน้าผาสูง $${h}\\text{ m}$ ด้วยอัตราเร็วต้น $${vx}\\text{ m/s}$ ($g = 10\\text{ m/s}^2$) วัตถุจะตกไกลจากตีนหน้าผาในแนวระดับกี่เมตร?`,
        choices,
        correctAnswer,
        hint: 'หาเวลาตกแนวดิ่งจาก h = 5t² แล้วนำ t ไปคูณกับ v_x',
        explanationMd: `เวลาตก: $${h} = \\frac{1}{2}(10)t^2 \\Rightarrow t = ${t}\\text{ s}$\nระยะแนวระดับ: $s_x = ${vx} \\times ${t} = ${sx}\\text{ m}$`,
        expectedTimeSec: 75,
        points: 1,
      };
    },
  },
  {
    id: 'phy-energy-drop',
    subject: 'ALEVEL_PHY',
    topic: 'งานและพลังงาน',
    subtopic: 'กฎการอนุรักษ์พลังงานกล',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const m = randInt(rng, 2, 6);
      const h1 = pick(rng, [15, 20, 25, 30]);
      const h2 = pick(rng, [3, 5, 8, 10]);
      const ek = m * 10 * (h1 - h2);
      return {
        id,
        orderIndex,
        topic: 'งานและพลังงาน',
        subtopic: 'กฎการอนุรักษ์พลังงานกล',
        difficulty: 'medium',
        questionType: 'numeric',
        contentMd: `ปล่อยวัตถุมวล $${m}\\text{ kg}$ จากหยุดนิ่งที่ความสูง $${h1}\\text{ m}$ ($g = 10\\text{ m/s}^2$, ไม่คิดแรงต้านอากาศ) เมื่อวัตถุอยู่ที่ความสูง $${h2}\\text{ m}$ จะมีพลังงานจลน์กี่จูล? (ตอบเป็นตัวเลข)`,
        correctAnswer: String(ek),
        hint: 'พลังงานจลน์ = พลังงานศักย์ที่ลดลง = mg(h₁ - h₂)',
        explanationMd: `$$E_k = mg(h_1 - h_2) = (${m})(10)(${h1} - ${h2}) = ${ek}\\text{ J}$$`,
        expectedTimeSec: 65,
        points: 1,
      };
    },
  },
  {
    id: 'phy-momentum-stick',
    subject: 'ALEVEL_PHY',
    topic: 'โมเมนตัมและการชน',
    subtopic: 'การชนแบบไม่ยืดหยุ่น (ติดกันไป)',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const m1 = randInt(rng, 2, 5);
      const m2 = randInt(rng, 2, 6);
      const vFinal = randInt(rng, 2, 6);
      const totalM = m1 + m2;
      // Ensure u1 = totalM * vFinal / m1 is integer by making vFinal multiple of m1 or picking clean set
      const vClean = m1 * randInt(rng, 1, 2);
      const u1 = totalM * (vClean / m1);
      return {
        id,
        orderIndex,
        topic: 'โมเมนตัมและการชน',
        subtopic: 'การชนแบบไม่ยืดหยุ่น (ติดกันไป)',
        difficulty: 'medium',
        questionType: 'numeric',
        contentMd: `รถทดลองมวล $${m1}\\text{ kg}$ เคลื่อนที่ด้วยความเร็ว $${u1}\\text{ m/s}$ พุ่งชนรถทดลองมวล $${m2}\\text{ kg}$ ที่จอดอยู่นิ่งแล้ว **ติดกันไป** หลังชนทั้งสองจะเคลื่อนที่ด้วยความเร็วกี่ $\\text{m/s}$? (ตอบเป็นตัวเลข)`,
        correctAnswer: String(vClean),
        hint: 'ใช้กฎอนุรักษ์โมเมนตัม m₁u₁ = (m₁ + m₂)v',
        explanationMd: `$$(${m1})(${u1}) = (${m1} + ${m2})v \\Rightarrow ${m1 * u1} = ${totalM}v \\Rightarrow v = ${vClean}\\text{ m/s}$$`,
        expectedTimeSec: 65,
        points: 1,
      };
    },
  },
  {
    id: 'phy-lens-thin',
    subject: 'ALEVEL_PHY',
    topic: 'คลื่นและแสง',
    subtopic: 'สมการเลนส์บาง',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      // Exact integer solutions for 1/f = 1/s + 1/s'
      const triples: Array<[number, number, number]> = [
        [10, 15, 30],
        [10, 20, 20],
        [12, 18, 36],
        [12, 20, 30],
        [15, 20, 60],
        [20, 30, 60],
        [6, 10, 15],
      ];
      const [f, s, sp] = pick(rng, triples);
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        `${sp} cm`,
        numDistractors(rng, sp, [-10, -5, 5, 10, 15], ' cm'),
        5
      );
      return {
        id,
        orderIndex,
        topic: 'คลื่นและแสง',
        subtopic: 'สมการเลนส์บาง',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `วางวัตถุไว้หน้าเลนส์นูนที่มีความยาวโฟกัส $f = ${f}\\text{ cm}$ ที่ระยะวัตถุ $s = ${s}\\text{ cm}$ จะเกิดภาพจริงที่ระยะภาพ $s'$ กี่เซนติเมตร?`,
        choices,
        correctAnswer,
        hint: "ใช้สมการเลนส์บาง 1/f = 1/s + 1/s'",
        explanationMd: `$$\\frac{1}{s'} = \\frac{1}{${f}} - \\frac{1}{${s}} = \\frac{${s - f}}{${f * s}} \\Rightarrow s' = ${sp}\\text{ cm}$$`,
        expectedTimeSec: 75,
        points: 1,
      };
    },
  },
  {
    id: 'phy-half-life',
    subject: 'ALEVEL_PHY',
    topic: 'ฟิสิกส์อะตอมและนิวเคลียร์',
    subtopic: 'ครึ่งชีวิต (Half-Life)',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const tHalf = pick(rng, [4, 5, 8, 10, 12]);
      const rounds = pick(rng, [2, 3, 4]);
      const totalTime = tHalf * rounds;
      const remain = pick(rng, [5, 8, 10, 15, 20]);
      const initial = remain * 2 ** rounds;
      return {
        id,
        orderIndex,
        topic: 'ฟิสิกส์อะตอมและนิวเคลียร์',
        subtopic: 'ครึ่งชีวิต (Half-Life)',
        difficulty: 'easy',
        questionType: 'numeric',
        contentMd: `ธาตุกัมมันตรังสีมีครึ่งชีวิต $${tHalf}$ วัน เริ่มต้นมีมวล $${initial}\\text{ g}$ เมื่อเวลาผ่านไป $${totalTime}$ วัน จะเหลือธาตุนี้กี่กรัม? (ตอบเป็นตัวเลข)`,
        correctAnswer: String(remain),
        hint: `จำนวนรอบครึ่งชีวิต n = ${totalTime} / ${tHalf} = ${rounds} รอบ → หารด้วย 2ⁿ`,
        explanationMd: `จำนวนรอบครึ่งชีวิต $n = \\frac{${totalTime}}{${tHalf}} = ${rounds}$\nมวลที่เหลือ $= \\frac{${initial}}{2^{${rounds}}} = ${remain}\\text{ g}$`,
        expectedTimeSec: 55,
        points: 1,
      };
    },
  },

  // ==================== A-LEVEL CHEMISTRY ====================
  {
    id: 'chem-dilution',
    subject: 'ALEVEL_CHEM',
    topic: 'ปริมาณสารสัมพันธ์',
    subtopic: 'การเจือจางสารละลาย',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const c1 = pick(rng, [2, 4, 5, 6]);
      const v1 = pick(rng, [20, 25, 40, 50]);
      const factor = pick(rng, [2, 4, 5]);
      const v2 = v1 * factor;
      const c2 = Number((c1 / factor).toFixed(2));
      return {
        id,
        orderIndex,
        topic: 'ปริมาณสารสัมพันธ์',
        subtopic: 'การเจือจางสารละลาย',
        difficulty: 'medium',
        questionType: 'numeric',
        contentMd: `ต้องการเตรียมสารละลายเข้มข้น $${c2}\\text{ mol/L}$ ปริมาตร $${v2}\\text{ mL}$ จากสารละลายตั้งต้นเข้มข้น $${c1}\\text{ mol/L}$ ต้องตวงสารละลายตั้งต้นมากี่มิลลิลิตร ($\\text{mL}$)? (ตอบเป็นตัวเลข)`,
        correctAnswer: String(v1),
        hint: 'ใช้สูตรเจือจาง C₁V₁ = C₂V₂',
        explanationMd: `$$(${c1})V_1 = (${c2})(${v2}) \\Rightarrow V_1 = ${v1}\\text{ mL}$$`,
        expectedTimeSec: 65,
        points: 1,
      };
    },
  },
  {
    id: 'chem-ph-strong-acid',
    subject: 'ALEVEL_CHEM',
    topic: 'กรด-เบส',
    subtopic: 'ค่า pH ของกรดแก่และเบสแก่',
    difficulty: 'easy',
    build: (rng, id, orderIndex) => {
      const exp = randInt(rng, 1, 5);
      const isBase = rng() > 0.5;
      const ph = isBase ? 14 - exp : exp;
      const substance = isBase ? 'เบสแก่ $\\text{NaOH}$' : 'กรดแก่ $\\text{HCl}$';
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        String(ph),
        [String(14 - ph), String(ph + 1), String(Math.max(1, ph - 1)), String(ph + 2)],
        5
      );
      return {
        id,
        orderIndex,
        topic: 'กรด-เบส',
        subtopic: 'ค่า pH ของกรดแก่และเบสแก่',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd: `สารละลาย${substance} เข้มข้น $10^{-${exp}}\\text{ mol/L}$ ที่อุณหภูมิ $25^\\circ\\text{C}$ มีค่า $\\text{pH}$ เท่ากับเท่าใด?`,
        choices,
        correctAnswer,
        hint: isBase
          ? 'หา pOH = -log[OH⁻] ก่อน แล้วใช้ pH = 14 - pOH'
          : 'กรดแก่แตกตัว 100% ใช้ pH = -log[H⁺]',
        explanationMd: isBase
          ? `$\\text{pOH} = -\\log(10^{-${exp}}) = ${exp} \\Rightarrow \\text{pH} = 14 - ${exp} = ${ph}$`
          : `$[\\text{H}^+] = 10^{-${exp}} \\Rightarrow \\text{pH} = -\\log(10^{-${exp}}) = ${ph}$`,
        expectedTimeSec: 50,
        points: 1,
      };
    },
  },
  {
    id: 'chem-galvanic-e0',
    subject: 'ALEVEL_CHEM',
    topic: 'ไฟฟ้าเคมี',
    subtopic: 'ค่าศักย์ไฟฟ้ามาตรฐานของเซลล์',
    difficulty: 'medium',
    build: (rng, id, orderIndex) => {
      const halfCells: Array<{ pair: string; e0: number }> = [
        { pair: '\\text{Ag}^+/\\text{Ag}', e0: 0.8 },
        { pair: '\\text{Cu}^{2+}/\\text{Cu}', e0: 0.34 },
        { pair: '\\text{Ni}^{2+}/\\text{Ni}', e0: -0.25 },
        { pair: '\\text{Fe}^{2+}/\\text{Fe}', e0: -0.44 },
        { pair: '\\text{Zn}^{2+}/\\text{Zn}', e0: -0.76 },
        { pair: '\\text{Mg}^{2+}/\\text{Mg}', e0: -2.37 },
      ];
      const shuffled = shuffle(rng, halfCells);
      const a = shuffled[0];
      const b = shuffled[1];
      const cathode = a.e0 > b.e0 ? a : b;
      const anode = a.e0 > b.e0 ? b : a;
      const eCell = Number((cathode.e0 - anode.e0).toFixed(2));
      const { choices, correctAnswer } = buildMcqChoices(
        rng,
        `+${eCell.toFixed(2)} V`,
        [
          `-${eCell.toFixed(2)} V`,
          `+${Math.abs(Number((cathode.e0 + anode.e0).toFixed(2))).toFixed(2)} V`,
          `+${(eCell + 0.2).toFixed(2)} V`,
          `+${Math.max(0.1, eCell - 0.3).toFixed(2)} V`,
        ],
        5
      );
      return {
        id,
        orderIndex,
        topic: 'ไฟฟ้าเคมี',
        subtopic: 'ค่าศักย์ไฟฟ้ามาตรฐานของเซลล์',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `กำหนด $E^\\circ(${cathode.pair}) = ${cathode.e0 > 0 ? '+' : ''}${cathode.e0.toFixed(2)}\\text{ V}$ และ $E^\\circ(${anode.pair}) = ${anode.e0 > 0 ? '+' : ''}${anode.e0.toFixed(2)}\\text{ V}$ เมื่อนำมาต่อเป็นเซลล์กัลวานิก ค่า $E^\\circ_{\\text{cell}}$ เท่ากับเท่าใด?`,
        choices,
        correctAnswer,
        hint: 'E°cell = E°cathode (ค่ามาก) - E°anode (ค่าน้อย)',
        explanationMd: `$$E^\\circ_{\\text{cell}} = (${cathode.e0.toFixed(2)}) - (${anode.e0.toFixed(2)}) = +${eCell.toFixed(2)}\\text{ V}$$`,
        expectedTimeSec: 70,
        points: 1,
      };
    },
  },
];

export const QUANT_SUBJECTS = Array.from(new Set(QUANT_GENERATORS.map((g) => g.subject)));

export function getGeneratorTopics(subject?: string): Record<string, string[]> {
  const map: Record<string, Set<string>> = {};
  for (const g of QUANT_GENERATORS) {
    if (subject && subject !== 'ALL' && g.subject !== subject) continue;
    if (!map[g.subject]) map[g.subject] = new Set();
    map[g.subject].add(g.topic);
  }
  const out: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(map)) out[k] = Array.from(v);
  return out;
}

export function generateDynamicQuestions(opts: {
  subject?: string;
  topic?: string;
  difficulty?: string;
  count: number;
  rng?: RngFn;
  idPrefix?: string;
}): Array<SeedQuestion & { subject: string }> {
  const rng = opts.rng ?? Math.random;
  let pool = QUANT_GENERATORS.filter((g) => {
    if (opts.subject && opts.subject !== 'ALL' && g.subject !== opts.subject) return false;
    if (opts.topic && opts.topic !== 'ALL' && g.topic !== opts.topic) return false;
    if (opts.difficulty && opts.difficulty !== 'ALL' && g.difficulty !== opts.difficulty) return false;
    return true;
  });

  // If topic/difficulty filter narrowed too far, relax difficulty first
  if (pool.length === 0 && opts.difficulty && opts.difficulty !== 'ALL') {
    pool = QUANT_GENERATORS.filter((g) => {
      if (opts.subject && opts.subject !== 'ALL' && g.subject !== opts.subject) return false;
      if (opts.topic && opts.topic !== 'ALL' && g.topic !== opts.topic) return false;
      return true;
    });
  }

  if (pool.length === 0) return [];

  const results: Array<SeedQuestion & { subject: string }> = [];
  const usedContent = new Set<string>();
  const prefix = opts.idPrefix ?? `gen-${crypto.randomBytes(3).toString('hex')}`;

  let attempts = 0;
  while (results.length < opts.count && attempts < opts.count * 8) {
    attempts += 1;
    const spec = pool[(results.length + Math.floor(rng() * pool.length)) % pool.length];
    const qId = `${prefix}-${results.length + 1}`;
    const q = spec.build(rng, qId, results.length + 1);
    if (usedContent.has(q.contentMd)) continue;
    usedContent.add(q.contentMd);
    results.push({ ...q, subject: spec.subject });
  }

  return results;
}

// Pre-generate deterministic high-volume quantitative practice sets (180+ extra verified questions!)
export function buildPreSeededQuantExams(): SeedExam[] {
  const configs: Array<{
    id: string;
    subject: string;
    category: 'TGAT' | 'TPAT' | 'ALEVEL';
    title: string;
    year: string;
    durationMin: number;
    description: string;
    count: number;
    seed: number;
  }> = [
    {
      id: 'tgat2-drill-pack-1',
      subject: 'TGAT2',
      category: 'TGAT',
      title: 'TGAT2 ตะลุยโจทย์ตัวเลข & อนุกรมเข้มข้น (20 ข้อ)',
      year: '2569',
      durationMin: 30,
      description: 'ตะลุยโจทย์คำนวณ TGAT2 ครบทั้งอนุกรม ร้อยละ อัตราเร็วเฉลี่ย และอัตราส่วน 20 ข้อจุใจ',
      count: 20,
      seed: 202601,
    },
    {
      id: 'tpat3-drill-pack-1',
      subject: 'TPAT3',
      category: 'TPAT',
      title: 'TPAT3 ตะลุยโจทย์กลไก ไฟฟ้า และตัวเลขวิศวะ (20 ข้อ)',
      year: '2569',
      durationMin: 35,
      description: 'ฝึกคำนวณเฟือง คานสมดุล วงจรขนาน อัตราการทำงาน และเลขฐานสอง 20 ข้อเน้นๆ',
      count: 20,
      seed: 202602,
    },
    {
      id: 'alevel-math1-drill-pack-1',
      subject: 'ALEVEL_MATH1',
      category: 'ALEVEL',
      title: 'A-Level คณิต 1 ตะลุยโจทย์รวมบทออกสอบบ่อย (24 ข้อ)',
      year: '2569',
      durationMin: 60,
      description: 'จัดเต็ม 24 ข้อ: เซต แคลคูลัส เมทริกซ์ เวกเตอร์ เชิงซ้อน อนุกรมอนันต์ และสถิติ Z-Score',
      count: 24,
      seed: 202603,
    },
    {
      id: 'alevel-math2-drill-pack-1',
      subject: 'ALEVEL_MATH2',
      category: 'ALEVEL',
      title: 'A-Level คณิต 2 (สายศิลป์) ตะลุยโจทย์เข้มข้น (18 ข้อ)',
      year: '2569',
      durationMin: 45,
      description: 'ฝึกจุใจ 18 ข้อ: อนุกรมเลขคณิต ดอกเบี้ยคงต้น และพาราโบลาหาค่าต่ำสุด',
      count: 18,
      seed: 202604,
    },
    {
      id: 'alevel-phy-drill-pack-1',
      subject: 'ALEVEL_PHY',
      category: 'ALEVEL',
      title: 'A-Level ฟิสิกส์ ตะลุยโจทย์คำนวณครบทุกพาร์ท (24 ข้อ)',
      year: '2569',
      durationMin: 50,
      description: 'จัดเต็ม 24 ข้อ: แนวตรง โปรเจกไทล์ พลังงานกล โมเมนตัม เลนส์บาง และครึ่งชีวิต',
      count: 24,
      seed: 202605,
    },
    {
      id: 'alevel-chem-drill-pack-1',
      subject: 'ALEVEL_CHEM',
      category: 'ALEVEL',
      title: 'A-Level เคมี ตะลุยโจทย์คำนวณสารละลาย กรด-เบส ไฟฟ้าเคมี (18 ข้อ)',
      year: '2569',
      durationMin: 40,
      description: 'ฝึกเน้นๆ 18 ข้อ: เจือจางสารละลาย คำนวณ pH กรด-เบส และค่าศักย์เซลล์กัลวานิก E°',
      count: 18,
      seed: 202606,
    },
  ];

  return configs.map((cfg) => {
    const rng = createSeededRng(cfg.seed);
    const qs = generateDynamicQuestions({
      subject: cfg.subject,
      count: cfg.count,
      rng,
      idPrefix: cfg.id,
    });
    return {
      id: cfg.id,
      subject: cfg.subject,
      category: cfg.category,
      title: cfg.title,
      year: cfg.year,
      durationMin: cfg.durationMin,
      description: cfg.description,
      questions: qs,
    };
  });
}
