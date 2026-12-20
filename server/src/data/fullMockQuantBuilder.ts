import {
  createSeededRng,
  generateDynamicQuestions,
  type RngFn,
} from './questionGenerator.js';
import type { SeedExam, SeedQuestion } from './seedTgatTpat.js';
import type { QuestionChoice } from '../types.js';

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

function make5Choices(
  rng: RngFn,
  correct: string,
  wrongs: string[]
): { choices: QuestionChoice[]; correctAnswer: string } {
  const seen = new Set<string>([correct]);
  const pool = [correct];
  for (const w of wrongs) {
    if (!seen.has(w)) {
      seen.add(w);
      pool.push(w);
    }
    if (pool.length === 5) break;
  }
  let pad = 1;
  while (pool.length < 5) {
    const candidate = `${correct} (${pad++})`;
    if (!seen.has(candidate)) {
      seen.add(candidate);
      pool.push(candidate);
    }
  }
  const mixed = shuffle(rng, pool);
  return {
    choices: mixed.map((text, idx) => ({ key: String(idx + 1), text })),
    correctAnswer: String(mixed.indexOf(correct) + 1),
  };
}

// Convert any numeric question into a clean 5-choice MCQ (or keep numeric if desired)
function to5ChoiceMcq(rng: RngFn, q: SeedQuestion, points: number): SeedQuestion {
  if (q.questionType === 'mcq' && q.choices && q.choices.length === 5) {
    return { ...q, points };
  }
  if (q.questionType === 'mcq' && q.choices && q.choices.length === 4) {
    // Add 5th plausible distractor cleanly
    const numericAns = Number(q.choices[0].text.replace(/[^\d.-]/g, ''));
    const unit = q.choices[0].text.replace(/^[\d.\s-]+/, '').trim();
    const extraText = Number.isFinite(numericAns)
      ? `${numericAns + 7}${unit ? ' ' + unit : ''}`
      : 'ไม่มีข้อใดถูก';
    const exists = q.choices.some((c) => c.text === extraText);
    return {
      ...q,
      points,
      choices: [...q.choices, { key: '5', text: exists ? 'ข้อมูลไม่เพียงพอ' : extraText }],
    };
  }
  // Convert numeric question to 5-choice MCQ
  const val = Number(q.correctAnswer);
  const step = Math.abs(val) >= 50 ? 10 : Math.abs(val) >= 15 ? 4 : 2;
  const wrongs = [
    String(val - step),
    String(val + step),
    String(val + step * 2),
    String(Math.max(0, val - step * 2)),
    String(val + 1),
    String(val + 3),
  ].filter((w) => w !== String(val));
  const { choices, correctAnswer } = make5Choices(rng, String(val), wrongs);
  return {
    ...q,
    questionType: 'mcq',
    contentMd: q.contentMd.replace(/\s*\(ตอบเป็นตัวเลข\)/g, ''),
    choices,
    correctAnswer,
    points,
  };
}

function toNumericGridIn(q: SeedQuestion, points: number): SeedQuestion {
  if (q.questionType === 'numeric') return { ...q, points };
  // Extract numeric value from correct MCQ choice if possible
  const correctChoice = (q.choices ?? []).find((c) => c.key === q.correctAnswer);
  const numMatch = correctChoice?.text.match(/^[+-]?\d+(\.\d+)?/);
  if (numMatch) {
    return {
      ...q,
      questionType: 'numeric',
      choices: [],
      correctAnswer: numMatch[0],
      contentMd: `${q.contentMd}\n\n*(ตอนที่ 2: ระบายคำตอบเป็นตัวเลข — ข้อละ ${points} คะแนน)*`,
      points,
    };
  }
  return { ...q, points };
}

// Extra specialized generators for TGAT2 (80 Qs: Language, Numeric, Spatial, Logic) & TPAT3 (70 Qs)
function generateTgat2ExtraPool(rng: RngFn, prefix: string): SeedQuestion[] {
  const out: SeedQuestion[] = [];
  let idx = 1;

  // 1) Verbal Analogies (20 unique items for TGAT2 Part 1: ความสามารถทางภาษา)
  const analogies: Array<[string, string, string, string, string[]]> = [
    ['แพทย์', 'หูฟังตรวจโรค', 'สถาปนิก', 'ไม้บรรทัดและแบบแปลน', ['โรงพยาบาล', 'อิฐมวลเบา', 'ผู้ป่วย', 'ถนน']],
    ['เมล็ดพันธุ์', 'ต้นไม้', 'ตัวอ่อน', 'ผีเสื้อ', ['ดอกไม้', 'ดินร่วน', 'ใบไม้', 'แสงแดด']],
    ['พจนานุกรม', 'ความหมายของคำ', 'สารานุกรม', 'ความรู้รอบตัว', ['สมุดบันทึก', 'ดินสอ', 'หน้าปก', 'ตู้หนังสือ']],
    ['กวี', 'บทกลอน', 'ประติมากร', 'รูปปั้น', ['สีน้ำมัน', 'พิพิธภัณฑ์', 'เวที', 'หนังสือพิมพ์']],
    ['เทอร์มอมิเตอร์', 'อุณหภูมิ', 'บารอมิเตอร์', 'ความกดอากาศ', ['ความยาว', 'น้ำหนัก', 'ระยะทาง', 'ความเร็ว']],
    ['น้ำแข็ง', 'หลอมเหลว', 'น้ำเดือด', 'ระเหย', ['แข็งตัว', 'ควบแน่น', 'จมน้ำ', 'ตกตะกอน']],
    ['ผู้พิพากษา', 'ศาลยุติธรรม', 'ศัลยแพทย์', 'ห้องผ่าตัด', ['สถานีตำรวจ', 'โรงเรียน', 'ธนาคาร', 'โรงงาน']],
    ['เขื่อน', 'กักเก็บน้ำ', 'แบตเตอรี่', 'กักเก็บพลังงานไฟฟ้า', ['สายไฟ', 'หลอดไฟ', 'พัดลม', 'แผงวงจร']],
    ['นาฬิกา', 'เวลา', 'ตาชั่ง', 'มวลและน้ำหนัก', ['ความสูง', 'อุณหภูมิ', 'ทิศทาง', 'ความดัน']],
    ['แผนที่', 'ภูมิศาสตร์', 'ตารางธาตุ', 'เคมี', ['ประวัติศาสตร์', 'ดนตรี', 'วรรณคดี', 'พลศึกษา']],
    ['ราก', 'ดูดซึมน้ำ', 'ใบ', 'สังเคราะห์ด้วยแสง', ['ลำต้น', 'ดอกไม้', 'ผลไม้', 'เปลือกไม้']],
    ['แป้นพิมพ์', 'พิมพ์ข้อความ', 'ไมโครโฟน', 'รับสัญญาณเสียง', ['หน้าจอ', 'ลำโพง', 'สายชาร์จ', 'แบตเตอรี่']],
    ['ความมืด', 'แสงสว่าง', 'ความเงียบ', 'เสียงดัง', ['ความร้อน', 'ความเย็น', 'ความเร็ว', 'ความสูง']],
    ['กัปตัน', 'เรือเดินสมุทร', 'นักบิน', 'เครื่องบิน', ['รถยนต์', 'รถไฟ', 'สนามบิน', 'ท่าเรือ']],
    ['หนังสือ', 'บทและหน้า', 'ละครเวที', 'องก์และฉาก', ['โรงละคร', 'ผู้ชม', 'ตั๋วเข้าชม', 'เวที']],
    ['วัคซีน', 'ป้องกันโรค', 'เข็มขัดนิรภัย', 'ลดอันตรายจากอุบัติเหตุ', ['พวงมาลัย', 'น้ำมัน', 'กระจก', 'ล้อรถ']],
    ['กรรไกร', 'ตัดกระดาษ', 'ไขควง', 'ขันสกรู', ['ตอกตะปู', 'วัดระยะ', 'ทาสี', 'เจาะผนัง']],
    ['ดวงอาทิตย์', 'ระบบสุริยะ', 'นิวเคลียส', 'อะตอม', ['โมเลกุล', 'ดาวหาง', 'เมฆ', 'มหาสมุทร']],
    ['พายุ', 'ความเสียหาย', 'ความขยัน', 'ความสำเร็จ', ['ความง่วง', 'ฝนตก', 'เวลา', 'หนังสือ']],
    ['ผู้กำกับ', 'ภาพยนตร์', 'วาทยกร', 'วงออร์เคสตรา', ['เปียโน', 'โรงหนัง', 'นักแสดง', 'ไมโครโฟน']],
  ];

  for (const [a, b, c, ans, wrongs] of analogies) {
    const { choices, correctAnswer } = make5Choices(
      rng,
      `${c} : ${ans}`,
      wrongs.map((w) => `${c} : ${w}`)
    );
    out.push({
      id: `${prefix}-lang-${idx}`,
      orderIndex: idx++,
      topic: 'ความสามารถทางภาษา',
      subtopic: 'อุปมาอุปไมยและเหตุผลทางภาษา',
      difficulty: 'easy',
      questionType: 'mcq',
      contentMd: `**${a} : ${b}** มีความสัมพันธ์สอดคล้องกับคู่ใดมากที่สุด?`,
      choices,
      correctAnswer,
      hint: `วิเคราะห์ความสัมพันธ์ระหว่าง "${a}" กับ "${b}" แล้วนำไปเทียบกับ "${c}"`,
      explanationMd: `คู่คำ **${a} : ${b}** มีลักษณะความสัมพันธ์แบบเดียวกันกับ **${c} : ${ans}**`,
      expectedTimeSec: 40,
      points: 1.25,
    });
  }

  // 2) Spatial & Cube / Clock / Direction Reasoning (20 unique items for TGAT2 Part 3: มิติสัมพันธ์)
  const cubeConfigs: Array<[number, number]> = [
    [3, 0], [4, 0], [5, 0], [6, 0],
    [3, 1], [4, 1], [5, 1],
    [3, 2], [4, 2], [5, 2],
  ];
  for (let i = 0; i < cubeConfigs.length; i++) {
    const [n, mode] = cubeConfigs[i];
    if (mode === 0) {
      const inner = (n - 2) ** 3;
      const { choices, correctAnswer } = make5Choices(rng, `${inner} ลูก`, [
        `${(n - 1) ** 3} ลูก`,
        `${inner + 6} ลูก`,
        `${Math.max(1, inner - 4)} ลูก`,
        `${n * n} ลูก`,
      ]);
      out.push({
        id: `${prefix}-spat-${idx}`,
        orderIndex: idx++,
        topic: 'มิติสัมพันธ์',
        subtopic: 'ลูกบาศก์ทาสี 3 มิติ',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `นำลูกบาศก์ขนาด $1\\times1\\times1$ มาประกอบเป็นลูกบาศก์ใหญ่ขนาด $${n}\\times${n}\\times${n}$ แล้วทาสีภายนอกทุกด้าน จะมีลูกบาศก์เล็กที่ **ไม่โดนสีเลย** กี่ลูก?`,
        choices,
        correctAnswer,
        hint: 'ลูกที่ไม่โดนสีเลยคือแกนใน = (n - 2)³',
        explanationMd: `จำนวนลูกบาศก์แกนใน $= (${n} - 2)^3 = ${n - 2}^3 = ${inner}$ ลูก`,
        expectedTimeSec: 50,
        points: 1.25,
      });
    } else if (mode === 1) {
      const oneFace = 6 * (n - 2) ** 2;
      const { choices, correctAnswer } = make5Choices(rng, `${oneFace} ลูก`, [
        `${4 * (n - 2) ** 2} ลูก`,
        `${12 * (n - 2)} ลูก`,
        `${oneFace + 6} ลูก`,
        `${n ** 2} ลูก`,
      ]);
      out.push({
        id: `${prefix}-spat-${idx}`,
        orderIndex: idx++,
        topic: 'มิติสัมพันธ์',
        subtopic: 'ลูกบาศก์ทาสี 1 ด้าน',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `ลูกบาศก์ใหญ่ขนาด $${n}\\times${n}\\times${n}$ ทาสีแดงครบทั้ง 6 ด้าน เมื่อแยกออกเป็นลูกบาศก์เล็ก $1\\times1\\times1$ จะมีลูกที่โดนสี **เพียง 1 ด้านเท่านั้น** กี่ลูก?`,
        choices,
        correctAnswer,
        hint: 'แต่ละหน้ามีลูกตรงกลางโดนสี 1 ด้าน = (n-2)² คูณ 6 หน้า',
        explanationMd: `ลูกที่โดนสี 1 ด้านอยู่กลางแต่ละหน้า $= 6(${n} - 2)^2 = 6(${(n - 2) ** 2}) = ${oneFace}$ ลูก`,
        expectedTimeSec: 55,
        points: 1.25,
      });
    } else {
      const twoFace = 12 * (n - 2);
      const { choices, correctAnswer } = make5Choices(rng, `${twoFace} ลูก`, [
        `${8} ลูก`,
        `${6 * (n - 2)} ลูก`,
        `${twoFace + 12} ลูก`,
        `${12 * n} ลูก`,
      ]);
      out.push({
        id: `${prefix}-spat-${idx}`,
        orderIndex: idx++,
        topic: 'มิติสัมพันธ์',
        subtopic: 'ลูกบาศก์ทาสี 2 ด้าน (สันขอบ)',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd: `ลูกบาศก์ใหญ่ขนาด $${n}\\times${n}\\times${n}$ ทาสีฟ้าทุกด้านด้านนอก เมื่อแยกเป็นลูกเล็ก $1\\times1\\times1$ จะมีลูกที่โดนสี **2 ด้านพอดี** กี่ลูก?`,
        choices,
        correctAnswer,
        hint: 'ลูกบาศก์มี 12 สันขอบ แต่ละสันมี (n - 2) ลูกที่โดนสี 2 ด้าน',
        explanationMd: `จำนวนลูกที่อยู่ตามสันขอบทั้ง 12 สัน $= 12(${n} - 2) = ${twoFace}$ ลูก`,
        expectedTimeSec: 50,
        points: 1.25,
      });
    }
  }

  // Clock angle & rotation problems (10 more spatial items)
  const clockHours = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11];
  for (let i = 0; i < 10; i++) {
    const hr = clockHours[i];
    const min = pick(rng, [0, 20, 30, 40]);
    const rawAngle = Math.abs(30 * hr - 5.5 * min);
    const angle = Math.min(rawAngle, 360 - rawAngle);
    const { choices, correctAnswer } = make5Choices(rng, `${angle}°`, [
      `${Math.abs(angle - 15)}°`,
      `${angle + 15}°`,
      `${angle + 30}°`,
      `${Math.abs(180 - angle)}°`,
    ]);
    out.push({
      id: `${prefix}-clock-${idx}`,
      orderIndex: idx++,
      topic: 'มิติสัมพันธ์',
      subtopic: 'มุมเข็มนาฬิกาและการหมุน',
      difficulty: 'medium',
      questionType: 'mcq',
      contentMd: `เวลา **${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')} น.** มุมเล็กที่สุดระหว่างเข็มสั้นกับเข็มยาวของนาฬิกาเท่ากับกี่องศา?`,
      choices,
      correctAnswer,
      hint: 'ใช้สูตรมุมเข็มนาฬิกา = |30H - 5.5M| (ถ้าเกิน 180° ให้เอา 360° ลบออก)',
      explanationMd: `$$\\theta = |30(${hr}) - 5.5(${min})| = |${30 * hr} - ${5.5 * min}| = ${rawAngle}^\\circ \\Rightarrow \\text{มุมเล็กสุด} = ${angle}^\\circ$$`,
      expectedTimeSec: 50,
      points: 1.25,
    });
  }

  // 3) Logical / Syllogism / Ordering (20 unique items for TGAT2 Part 4: ความสามารถทางเหตุผล)
  const days = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];
  for (let i = 0; i < 10; i++) {
    const startIdx = i % 7;
    const addDays = randInt(rng, 18, 120);
    const targetDay = days[(startIdx + addDays) % 7];
    const { choices, correctAnswer } = make5Choices(
      rng,
      `วัน${targetDay}`,
      days.filter((d) => d !== targetDay).map((d) => `วัน${d}`)
    );
    out.push({
      id: `${prefix}-logic-day-${idx}`,
      orderIndex: idx++,
      topic: 'ความสามารถทางเหตุผล',
      subtopic: 'ตรรกะปฏิทินและคาบซ้ำ (Modulo)',
      difficulty: 'easy',
      questionType: 'mcq',
      contentMd: `หากวันนี้เป็น **วัน${days[startIdx]}** อีก $${addDays}$ วันข้างหน้าจะตรงกับวันใดของสัปดาห์?`,
      choices,
      correctAnswer,
      hint: `นำ ${addDays} หารด้วย 7 แล้วดูเศษ (${addDays % 7}) จากนั้นนับถัดจากวัน${days[startIdx]}`,
      explanationMd: `$${addDays} \\div 7$ เหลือเศษ $${addDays % 7}$ นับถัดจากวัน${days[startIdx]} ไป $${addDays % 7}$ วัน คือ **วัน${targetDay}**`,
      expectedTimeSec: 40,
      points: 1.25,
    });
  }

  const syllogisms: Array<[string, string, string, string[]]> = [
    [
      '1. นักเรียนทุนทุกคนเรียนภาษาอังกฤษได้เกรด 4\n2. ฟ้าได้เกรด 3 วิชาภาษาอังกฤษ',
      'ฟ้าไม่ได้เป็นนักเรียนทุน',
      'Contrapositive (P → Q, ~Q ∴ ~P)',
      ['ฟ้ากำลังจะสมัครทุน', 'นักเรียนที่ได้เกรด 4 ทุกคนเป็นนักเรียนทุน', 'ฟ้าไม่ชอบภาษาอังกฤษ', 'สรุปไม่ได้'],
    ],
    [
      '1. สัตว์เลี้ยงลูกด้วยนมทุกชนิดหายใจด้วยปอด\n2. โลมาเป็นสัตว์เลี้ยงลูกด้วยนม',
      'โลมาหายใจด้วยปอด',
      'Modus Ponens (P → Q, P ∴ Q)',
      ['สัตว์ที่หายใจด้วยปอดทุกชนิดคือโลมา', 'โลมาเป็นปลา', 'โลมาหายใจด้วยเหงือก', 'สรุปไม่ได้'],
    ],
    [
      '1. ถ้าฝนตกหนัก การแข่งขันกีฬากลางแจ้งจะถูกเลื่อน\n2. การแข่งขันกีฬากลางแจ้งไม่ถูกเลื่อน',
      'ฝนไม่ตกหนัก',
      'Modus Tollens (P → Q, ~Q ∴ ~P)',
      ['ฝนตกหนักมาก', 'ย้ายสนามแข่งเข้าในร่ม', 'นักกีฬาไม่มาแข่ง', 'สรุปไม่ได้'],
    ],
    [
      '1. พนักงานฝ่ายไอทีทุกคนเขียนโปรแกรมได้\n2. สมาชิกชมรมถ่ายภาพบางคนเป็นพนักงานฝ่ายไอที',
      'สมาชิกชมรมถ่ายภาพบางคนเขียนโปรแกรมได้',
      'ตรรกะเซต (All A are B, Some C are A ∴ Some C are B)',
      ['สมาชิกชมรมถ่ายภาพทุกคนเขียนโปรแกรมได้', 'คนที่เขียนโปรแกรมได้ทุกคนอยู่ชมรมถ่ายภาพ', 'ไม่มีใครในชมรมถ่ายภาพเขียนโปรแกรมได้', 'พนักงานไอทีทุกคนชอบถ่ายภาพ'],
    ],
    [
      '1. ถ้าเข้าห้องสอบสายเกิน 30 นาที จะไม่มีสิทธิ์เข้าสอบ\n2. นนท์มาถึงห้องสอบช้าไป 35 นาที',
      'นนท์ไม่มีสิทธิ์เข้าสอบ',
      'เงื่อนไขตรงตัว (35 > 30)',
      ['นนท์ยังเข้าสอบได้', 'นนท์มาตรงเวลา', 'กรรมการต้องเลื่อนเวลาสอบ', 'สรุปไม่ได้'],
    ],
    [
      '1. วิศวกรโครงสร้างทุกคนต้องผ่านการสอบใบประกอบวิชาชีพ\n2. ต้นยังไม่ผ่านการสอบใบประกอบวิชาชีพ',
      'ต้นยังไม่ได้เป็นวิศวกรโครงสร้าง',
      'Modus Tollens (~Q ∴ ~P)',
      ['ต้นเรียนไม่จบมหาวิทยาลัย', 'คนที่สอบผ่านทุกคนเป็นวิศวกรโครงสร้าง', 'ต้นเป็นสถาปนิก', 'สรุปไม่ได้'],
    ],
    [
      '1. รถยนต์ไฟฟ้าทุกคันไม่ปล่อยไอเสียจากท่อไอเสีย\n2. รถคันนี้ปล่อยควันดำจากท่อไอเสีย',
      'รถคันนี้ไม่ใช่รถยนต์ไฟฟ้า',
      'Modus Tollens',
      ['รถคันนี้เป็นรถยนต์ไฟฟ้ารุ่นเก่า', 'รถทุกคันที่ไม่ปล่อยควันคือรถไฟฟ้า', 'รถคันนี้แบตเตอรี่เสื่อม', 'สรุปไม่ได้'],
    ],
    [
      '1. ก สูงกว่า ข\n2. ค เตี้ยกว่า ข แต่สูงกว่า ง',
      'ก สูงที่สุด และ ง เตี้ยที่สุด',
      'เรียงลำดับ: ก > ข > ค > ง',
      ['ข สูงที่สุด', 'ค สูงกว่า ก', 'ง สูงกว่า ข', 'สรุปไม่ได้ว่าใครสูงที่สุด'],
    ],
    [
      '1. ราคาสินค้า A แพงกว่า B\n2. ราคาสินค้า C ถูกกว่า D แต่แพงกว่า A',
      'D แพงที่สุด และ B ถูกที่สุด',
      'เรียงราคา: D > C > A > B',
      ['C แพงที่สุด', 'A แพงกว่า D', 'B แพงกว่า C', 'A และ D ราคาเท่ากัน'],
    ],
    [
      '1. ชมรมหุ่นยนต์ฝึกซ้อมทุกวันอังคารและวันพฤหัสบดี\n2. วันนี้ชมรมหุ่นยนต์ไม่ได้ฝึกซ้อม',
      'วันนี้ไม่ใช่วันอังคารและไม่ใช่วันพฤหัสบดี',
      'ปฏิเสธผลลัพธ์ (Modus Tollens)',
      ['วันนี้คือวันอังคาร', 'วันนี้คือวันเสาร์แน่นอน', 'ชมรมยุบไปแล้ว', 'สรุปไม่ได้'],
    ],
  ];

  for (const [prem, ans, hint, wrongs] of syllogisms) {
    const { choices, correctAnswer } = make5Choices(rng, ans, wrongs);
    out.push({
      id: `${prefix}-syl-${idx}`,
      orderIndex: idx++,
      topic: 'ความสามารถทางเหตุผล',
      subtopic: 'ตรรกศาสตร์นิรนัยและการเรียงลำดับ',
      difficulty: 'medium',
      questionType: 'mcq',
      contentMd: `กำหนดเหตุต่อไปนี้เป็นจริง:\n${prem}\n\nข้อสรุปใด **สมเหตุสมผลแน่นอน**?`,
      choices,
      correctAnswer,
      hint,
      explanationMd: `จากหลักเหตุผล (${hint}) สรุปได้แน่นอนว่า **${ans}**`,
      expectedTimeSec: 45,
      points: 1.25,
    });
  }

  return out;
}

// Extra Science-Tech Reasoning & Knowledge pool for TPAT3 Part 2 (25 Qs)
function generateTpat3Part2Pool(rng: RngFn, prefix: string): SeedQuestion[] {
  const items: Array<[string, string, string, string, string[], string]> = [
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'การออกแบบการทดลอง (Control Group)',
      'ในการทดสอบประสิทธิภาพปุ๋ยสูตรใหม่กับต้นมะเขือเทศ เหตุใดต้องมี **"กลุ่มควบคุม (Control Group)"** ที่ไม่ใส่ปุ๋ยสูตรใหม่?',
      'เพื่อใช้เป็นฐานเปรียบเทียบยืนยันว่าการเจริญเติบโตที่เปลี่ยนไปเกิดจากปุ๋ยจริง ไม่ใช่ปัจจัยอื่น',
      ['เพื่อประหยัดค่าปุ๋ยในการทดลอง', 'เพื่อให้ได้ผลผลิตน้อยลงตั้งใจ', 'เพื่อลดจำนวนต้นไม้ที่ต้องรดน้ำ', 'เพราะกฎหมายบังคับเฉพาะพืชสวน'],
      'กลุ่มควบคุมช่วยตัดตัวแปรแทรกซ้อนและยืนยันผลของตัวแปรต้น',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'ความแม่นยำ vs ความเที่ยง (Accuracy vs Precision)',
      'ยิงธนู 5 ดอกไปกระจุกติดกันแน่นมากที่มุมบนซ้าย ห่างจากจุดศูนย์กลางเป้ามาก ผลลัพธ์นี้มีลักษณะอย่างไร?',
      'มีความเที่ยงสูง (High Precision) แต่ความแม่นยำต่ำ (Low Accuracy)',
      ['มีความแม่นยำสูง แต่ความเที่ยงต่ำ', 'สูงทั้งความแม่นยำและความเที่ยง', 'ต่ำทั้งความแม่นยำและความเที่ยง', 'ไม่สามารถประเมินได้'],
      'Precision = เกาะกลุ่มใกล้กันเอง | Accuracy = ใกล้ค่าจริง/กลางเป้า',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'ความสัมพันธ์เชิงสหสัมพันธ์ vs เหตุและผล',
      'ข้อมูลสถิติพบว่าเดือนที่ยอดขายไอศกรีมสูง มักมียอดผู้จมน้ำทะเลสูงขึ้นด้วย ข้อสรุปเชิงวิทยาศาสตร์ใดถูกต้องที่สุด?',
      'เป็นเพียงสหสัมพันธ์ (Correlation) โดยมีตัวแปรร่วมคือฤดูร้อน/อากาศร้อน ไม่ใช่ไอศกรีมทำให้คนจมน้ำ',
      ['การกินไอศกรีมเป็นสาเหตุโดยตรงที่ทำให้คนจมน้ำ', 'ควรสั่งห้ามขายไอศกรีมริมชายหาดเพื่อลดคนจมน้ำเหลือศูนย์', 'คนจมน้ำมักซื้อไอศกรีมก่อนลงน้ำเสมอ', 'ข้อมูลสถิติเชื่อถือไม่ได้ทุกกรณี'],
      'Correlation does not imply causation — ระวังตัวแปรแฝง (Confounding Variable)',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'วิศวกรรมโครงสร้าง (Truss / สามเหลี่ยม)',
      'เหตุใดโครงสร้างสะพานเหล็กและเสาส่งไฟฟ้าแรงสูงจึงนิยมออกแบบโครงถัก (Truss) เป็นรูป **สามเหลี่ยม** มากกว่าสี่เหลี่ยม?',
      'รูปสามเหลี่ยมกระจายแรงได้ดีและไม่เสียรูปทรงเมื่อมีแรงกดด้านข้างโดยไม่ต้องยึดมุมให้แข็งเกร็งมาก',
      ['เพราะใช้เหล็กมากกว่าสี่เหลี่ยมถึงสามเท่า', 'เพราะเชื่อมง่ายกว่าวงกลมเท่านั้น', 'เพราะสามเหลี่ยมมีน้ำหนักเป็นศูนย์', 'เพื่อความสวยงามทางศิลปะเพียงอย่างเดียว'],
      'รูปสามเหลี่ยมเป็นรูปทรงเรขาคณิตเดียวที่คงรูปเมื่อความยาวด้านคงที่',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'หลักอากาศพลศาสตร์ (Aerodynamics)',
      'การออกแบบส่วนหน้าของรถไฟความเร็วสูงและเครื่องบินให้เรียวแหลม (Streamlined) มีจุดประสงค์หลักเพื่อลดแรงใด?',
      'แรงต้านอากาศ (Aerodynamic Drag) เพื่อประหยัดพลังงานและเพิ่มความเร็วสูงสุด',
      ['แรงโน้มถ่วงของโลกให้เหลือศูนย์', 'แรงแม่เหล็กจากรางเหล็ก', 'แรงลอยตัวในชั้นบรรยากาศ', 'แรงตึงผิวของอากาศ'],
      'รูปทรงลู่ลมลดการปั่นป่วนของกระแสอากาศด้านหลังและลดแรงต้านอากาศ',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'กฎของเคอร์ชอฟฟ์และการต่อหลอดไฟในบ้าน',
      'เหตุใดระบบไฟฟ้าในบ้านเรือนจึงต่อหลอดไฟและเต้ารับแต่ละจุดแบบ **ขนาน** มากกว่าแบบอนุกรม?',
      'เพื่อให้แต่ละอุปกรณ์ได้รับแรงดัน 220V เท่ากัน และเมื่อหลอดหนึ่งขาด อุปกรณ์อื่นยังทำงานต่อได้',
      ['เพื่อลดค่าไฟฟ้าลงครึ่งหนึ่งอัตโนมัติ', 'เพื่อใช้สายไฟสั้นกว่าการต่ออนุกรม', 'เพื่อให้กระแสไฟฟ้าไหลผ่านทุกเครื่องเท่ากันเป๊ะ', 'เพื่อป้องกันไม่ให้เบรกเกอร์ตัดไฟ'],
      'การต่อขนานแยกสาขาวงจรอิสระและรักษาแรงดันคร่อมเท่าแหล่งจ่าย',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'ระบบควบคุมป้อนกลับ (Feedback Control)',
      'เครื่องปรับอากาศแบบ Inverter ที่วัดอุณหภูมิห้องตลอดเวลาแล้วค่อยๆ ปรับรอบคอมเพรสเซอร์ให้คงที่ จัดเป็นระบบควบคุมแบบใด?',
      'ระบบควบคุมแบบวงปิด (Closed-Loop Feedback Control)',
      ['ระบบควบคุมแบบวงเปิด (Open-Loop)', 'ระบบควบคุมแบบสุ่ม', 'ระบบเชิงกลไร้เซ็นเซอร์', 'ระบบไฟฟ้ากระแสตรงอย่างเดียว'],
      'มีเซ็นเซอร์วัดผลลัพธ์จริง (อุณหภูมิ) ป้อนกลับมาปรับการทำงาน = Closed-Loop',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'วิศวกรรมวัสดุ (Composite Materials)',
      'เหตุใดอุตสาหกรรมการบินและรถแข่งจึงนิยมใช้วัสดุ **คาร์บอนไฟเบอร์คอมโพสิต (CFRP)** แทนเหล็กกล้าในหลายชิ้นส่วน?',
      'มีอัตราส่วนความแข็งแรงต่อน้ำหนัก (Strength-to-Weight Ratio) สูงมาก ทำให้น้ำหนักเบาแต่แข็งแรงทนทาน',
      ['เพราะราคาถูกกว่าเหล็กกล้าหลายเท่า', 'เพราะสามารถหลอมละลายและขึ้นรูปใหม่ได้ง่ายเหมือนเทียนไข', 'เพราะมีน้ำหนักมากช่วยกดตัวรถ', 'เพราะนำไฟฟ้าได้ดีกว่าทองแดง'],
      'คาร์บอนไฟเบอร์เบาและแข็งแรงมาก ลดการสิ้นเปลืองเชื้อเพลิงได้ดีเยี่ยม',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'การถ่ายเทความร้อน (Heat Transfer)',
      'กระติกน้ำสุญญากาศ (Vacuum Flask) ที่ผนังสองชั้นถูกดูดอากาศออก ช่วยลดการถ่ายเทความร้อนด้วยกลไกใดได้ดีที่สุด?',
      'การนำความร้อน (Conduction) และการพาความร้อน (Convection) เพราะไม่มีตัวกลางอากาศ',
      ['การแผ่รังสีความร้อนทั้งหมด 100%', 'ปฏิกิริยานิวเคลียร์ฟิวชัน', 'แรงดันออสโมซิสของน้ำ', 'การระเหิดของโลหะ'],
      'การนำและการพาความร้อนต้องอาศัยตัวกลาง สุญญากาศจึงตัดสองทางนี้ได้ชะงัด',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'ความน่าเชื่อถือของระบบ (Redundancy)',
      'เครื่องบินโดยสารพาณิชย์มักมีคอมพิวเตอร์ควบคุมการบินสำรอง 3 ชุดทำงานคู่ขนานกัน แนวคิดทางวิศวกรรมนี้เรียกว่าอะไร?',
      'การออกแบบระบบสำรองเพื่อความทนทานต่อความผิดพลาด (Redundancy / Fault Tolerance)',
      ['การลดต้นทุนการผลิตขั้นสูงสุด', 'การทำ Overclocking เพื่อเร่งความเร็ว', 'การบีบอัดข้อมูลไร้การสูญเสีย', 'การออกแบบแบบอนุกรม'],
      'Redundancy ป้องกันจุดล้มเหลวเดี่ยว (Single Point of Failure)',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'สมดุลพลังงานและเครื่องยนต์ความร้อน',
      'ตามกฎข้อที่สองของอุณหพลศาสตร์ เหตุใดเราจึงไม่สามารถสร้างเครื่องยนต์ความร้อนที่มีประสิทธิภาพ $100\\%$ ได้?',
      'ต้องมีการคายความร้อนบางส่วนออกสู่แหล่งเย็นเสมอ ไม่สามารถเปลี่ยนความร้อนทั้งหมดเป็นงานกลได้สมบูรณ์',
      ['เพราะน้ำมันเชื้อเพลิงในโลกมีจำกัด', 'เพราะเหล็กทุกชนิดละลายที่ 100°C', 'เพราะกฎของนิวตันห้ามเครื่องยนต์หมุนเร็ว', 'เพราะแรงโน้มถ่วงดูดความร้อนหายไป'],
      'ประสิทธิภาพคาร์โนต์ η = 1 - T_c/T_h < 100% เสมอเมื่อ T_c > 0 K',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'การวิเคราะห์ข้อมูลและค่าผิดปกติ (Outliers)',
      'หากข้อมูลรายได้คนในหมู่บ้าน 9 คนคือ 15,000 บาทเท่ากันหมด แต่มีเศรษฐี 1 คนรายได้ 10,000,000 บาท ค่าสถิติใดสะท้อนรายได้คนส่วนใหญ่ได้สมจริงที่สุด?',
      'มัธยฐาน (Median) เพราะไม่ถูกดึงให้คลาดเคลื่อนจากค่าผิดปกติ (Outlier) สูงสุดโต่ง',
      ['ค่าเฉลี่ยเลขคณิต (Mean)', 'พิสัย (Range)', 'ผลรวมทั้งหมด (Sum)', 'ค่าสูงสุด (Max)'],
      'ค่าเฉลี่ยอ่อนไหวต่อ Outlier มาก ส่วนมัธยฐานทนทานต่อ Outlier',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'วิศวกรรมซอฟต์แวร์ (Big-O Complexity)',
      'อัลกอริทึมค้นหาข้อมูลแบบใดที่ทำงานเร็วที่สุดเมื่อข้อมูลเรียงลำดับไว้แล้วและมีจำนวนมากถึง 10 ล้านรายการ?',
      'Binary Search — $O(\\log n)$',
      ['Linear Search — $O(n)$', 'Bubble Sort — $O(n^2)$', 'Brute Force — $O(2^n)$', 'Random Guessing — $O(n!)$'],
      'Binary Search ตัดข้อมูลทิ้งทีละครึ่ง ใช้เพียง ~24 ขั้นสำหรับ 10 ล้านรายการ',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'ระบบนิเวศวิศวกรรมและ LCA',
      'การประเมินผลกระทบสิ่งแวดล้อมของผลิตภัณฑ์ตลอดวงจรชีวิต ตั้งแต่ขุดวัตถุดิบ ผลิต ขนส่ง ใช้งาน จนถึงกำจัดซาก เรียกว่าอะไร?',
      'Life Cycle Assessment (LCA)',
      ['Return on Investment (ROI)', 'Quality Assurance (QA)', 'Just-In-Time (JIT)', 'Bill of Materials (BOM)'],
      'LCA ประเมินรอยเท้าคาร์บอนและผลกระทบตั้งแต่ต้นน้ำถึงปลายน้ำ (Cradle-to-Grave)',
    ],
    [
      'ความคิดเชิงวิทยาศาสตร์และวิศวกรรม',
      'เซ็นเซอร์และ IoT เกษตรอัจฉริยะ',
      'ระบบโรงเรือนเกษตรอัจฉริยะ (Smart Farm) ต้องการสั่งเปิดสปริงเกลอร์อัตโนมัติเมื่อดินแห้ง ควรติดตั้งเซ็นเซอร์ใดเป็นตัวรับข้อมูลหลัก?',
      'เซ็นเซอร์วัดความชื้นในดิน (Soil Moisture Sensor)',
      ['เซ็นเซอร์วัดความเร่ง (Accelerometer)', 'เซ็นเซอร์วัดสนามแม่เหล็ก (Magnetometer)', 'เซ็นเซอร์วัดความดังเสียง (Microphone)', 'เซ็นเซอร์ไจโรสโคป (Gyroscope)'],
      'Soil Moisture Sensor วัดความชื้นในดินเพื่อส่งค่าให้ไมโครคอนโทรลเลอร์สั่งปั๊มน้ำ',
    ],
    // 10 Science & Tech Current Knowledge items
    [
      'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
      'พลังงานฟิวชัน (Nuclear Fusion)',
      'ปฏิกิริยา **นิวเคลียร์ฟิวชัน** ที่นักวิทยาศาสตร์พยายามพัฒนาเป็นพลังงานสะอาดในอนาคต เลียนแบบกระบวนการผลิตพลังงานจากแหล่งใดในธรรมชาติ?',
      'การหลอมรวมนิวเคลียสของไฮโดรเจนเป็นฮีเลียมที่ใจกลางดวงอาทิตย์และดาวฤกษ์',
      ['การเผาไหม้ถ่านหินใต้เปลือกโลก', 'การแยกน้ำด้วยกระแสไฟฟ้าในมหาสมุทร', 'การสลายตัวของยูเรเนียมในหินแกรนิต', 'การหมุนของแกนเหล็กโลก'],
      'ฟิวชันคือการหลอมนิวเคลียสเบา (เช่น ดิวทีเรียม+ทริเทียม) เหมือนในดวงอาทิตย์',
    ],
    [
      'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
      'เทคโนโลยีตัดต่อพันธุกรรม CRISPR',
      'เทคโนโลยี **CRISPR-Cas9** ที่ได้รับรางวัลโนเบลสาขาเคมี ใช้เพื่อจุดประสงค์หลักใด?',
      'การตัดต่อและแก้ไขลำดับเบสบนสาย DNA อย่างแม่นยำเพื่อการแพทย์และปรับปรุงพันธุ์พืช',
      ['การส่งดาวเทียมเข้าสู่วงโคจรต่ำ', 'การผลิตชิปคอมพิวเตอร์ขนาด 2 นาโนเมตร', 'การแยกเกลือออกจากน้ำทะเล', 'การสร้างแบตเตอรี่โซลิดสเตต'],
      'CRISPR-Cas9 ทำหน้าที่เหมือนกรรไกรระดับโมเลกุลแก้ไขตำแหน่งยีนได้อย่างจำเพาะ',
    ],
    [
      'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
      'ดาวเทียมวงโคจรต่ำ (LEO Satellites)',
      'เหตุใดเครือข่ายอินเทอร์เน็ตผ่านดาวเทียมรุ่นใหม่ (เช่น Starlink) จึงเลือกโคจรในระดับ **วงโคจรต่ำ (LEO)** แทนวงโคจรค้างฟ้า (GEO)?',
      'ลดระยะทางส่งสัญญาณ ทำให้ค่าความหน่วง (Latency) ต่ำมากและส่งข้อมูลความเร็วสูงได้',
      ['เพราะใช้ดาวเทียมเพียง 1 ดวงก็ครอบคลุมทั้งโลกแล้ว', 'เพราะอยู่นอกระบบสุริยะจึงไม่มีแรงโน้มถ่วง', 'เพราะไม่ต้องใช้จานรับสัญญาณบนพื้นโลก', 'เพราะดาวเทียม LEO ไม่มีวันตกลงสู่บรรยากาศ'],
      'วงโคจรต่ำ (~550 km เทียบ GEO 35,786 km) ช่วยลด Latency ลงมหาศาล',
    ],
    [
      'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
      'ปัญญาประดิษฐ์เชิงสร้างสรรค์ (Generative AI / LLM)',
      'ปัญหา **"Hallucination"** ในโมเดลภาษาขนาดใหญ่ (LLM) หมายถึงพฤติกรรมใด?',
      'การที่ AI สร้างข้อมูลหรือแหล่งอ้างอิงที่ดูน่าเชื่อถือแต่ไม่เป็นความจริงขึ้นมาเอง',
      ['การที่คอมพิวเตอร์เกิดความร้อนสูงจนเครื่องดับ', 'การที่อินเทอร์เน็ตหลุดระหว่างดาวน์โหลด', 'การที่โมเดลปฏิเสธไม่ตอบคำถามทุกข้อ', 'การที่หน้าจอแสดงภาพสีเพี้ยน'],
      'Hallucination คืออาการแต่งข้อมูลผิดขึ้นมาอย่างมั่นใจ จึงต้องตรวจสอบข้อเท็จจริงเสมอ',
    ],
    [
      'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
      'พลังงานไฮโดรเจนสีเขียว (Green Hydrogen)',
      '**ไฮโดรเจนสีเขียว (Green Hydrogen)** แตกต่างจากไฮโดรเจนสีเทาแบบดั้งเดิมอย่างไร?',
      'ผลิตจากการแยกน้ำด้วยไฟฟ้า (Electrolysis) โดยใช้ไฟฟ้าจากพลังงานหมุนเวียน (แสงอาทิตย์/ลม) จึงแทบไม่ปล่อย CO₂',
      ['มีแก๊สสีเขียวเรืองแสงมองเห็นได้ด้วยตาเปล่า', 'ผลิตจากการเผาถ่านหินลิกไนต์โดยตรง', 'สกัดมาจากใบไม้สีเขียวในป่าฝน', 'มีจุดเดือดสูงกว่าน้ำบริสุทธิ์'],
      'Green Hydrogen ใช้ Renewable Electricity แยกน้ำ ไม่ใช้เชื้อเพลิงฟอสซิล',
    ],
    [
      'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
      'ควอนตัมคอมพิวเตอร์ (Quantum Computing)',
      'หน่วยข้อมูลพื้นฐานของควอนตัมคอมพิวเตอร์ที่สามารถอยู่ในสถานะซ้อนทับ (Superposition) ของ 0 และ 1 พร้อมกันได้เรียกว่าอะไร?',
      'คิวบิต (Qubit)',
      ['ไบต์ (Byte)', 'พิกเซล (Pixel)', 'ทรานซิสเตอร์ (Transistor)', 'โปรตอน (Proton)'],
      'Qubit อาศัยสมบัติ Superposition และ Entanglement ในการคำนวณเชิงควอนตัม',
    ],
    [
      'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
      'PM2.5 และสุขภาพสิ่งแวดล้อม',
      'ฝุ่นละออง **PM2.5** มีอันตรายต่อระบบทางเดินหายใจและหลอดเลือดมากกว่าฝุ่นหยาบทั่วไปเพราะเหตุใด?',
      'มีขนาดเล็กกว่า 2.5 ไมครอน สามารถเล็ดลอดขนจมูกลงสู่ถุงลมปอดและซึมเข้าสู่กระแสเลือดได้',
      ['มีขนาดใหญ่จนมองเห็นเป็นก้อนสีดำชัดเจน', 'เป็นแก๊สเรือนกระจกที่ติดไฟได้ง่าย', 'ละลายในน้ำฝนแล้วกลายเป็นกรดเกลือทันที', 'เกิดขึ้นเฉพาะในห้องแอร์เท่านั้น'],
      'ขนาดเล็กกว่า 2.5 µm ทำให้ทะลุแนวป้องกันทางเดินหายใจส่วนบนลงลึกถึงปอดและเลือด',
    ],
    [
      'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
      'การแพทย์แม่นยำ (mRNA Vaccine)',
      'วัคซีนชนิด **mRNA** ทำงานกระตุ้นภูมิคุ้มกันในร่างกายมนุษย์อย่างไร?',
      'ส่งรหัสพันธุกรรม mRNA เข้าสู่เซลล์เพื่อให้เซลล์สร้างโปรตีนส่วนหนึ่งของเชื้อ (เช่น Spike Protein) ชั่วคราว แล้วกระตุ้นภูมิคุ้มกันให้จดจำ',
      ['ฉีดเชื้อไวรัสที่มีชีวิตเต็มตัวเข้าสู่กระแสเลือดโดยตรง', 'เข้าไปแก้ไขโครงสร้าง DNA ในนิวเคลียสของมนุษย์ถาวร', 'ทำหน้าที่เป็นยาปฏิชีวนะฆ่าแบคทีเรียในกระเพาะ', 'เคลือบผิวหนังด้านนอกไม่ให้ไวรัสเกาะ'],
      'mRNA เป็นเพียงพิมพ์เขียวชั่วคราวให้ไรโบโซมสร้างโปรตีนกระตุ้นภูมิ ไม่ยุ่งกับ DNA ในนิวเคลียส',
    ],
    [
      'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
      'โครงข่ายไฟฟ้าอัจฉริยะ (Smart Grid)',
      'จุดเด่นสำคัญของ **โครงข่ายไฟฟ้าอัจฉริยะ (Smart Grid)** เมื่อเทียบกับระบบสายส่งไฟฟ้าแบบเดิมคือข้อใด?',
      'สื่อสารข้อมูลและส่งไฟฟ้าได้สองทาง รองรับการเชื่อมต่อพลังงานหมุนเวียน (โซลาร์รูฟท็อป) และจัดการโหลดอัตโนมัติ',
      ['ใช้สายไฟฟ้าแรงสูงที่ไม่มีฉนวนหุ้มทั้งหมด', 'ยกเลิกการใช้มิเตอร์วัดหน่วยไฟฟ้าทุกบ้าน', 'จ่ายไฟฟ้าเฉพาะเวลากลางวันเท่านั้น', 'ต้องใช้ถ่านหินเป็นเชื้อเพลิงหลัก 100%'],
      'Smart Grid เชื่อมโยงระบบผลิตไฟฟ้าแบบกระจายศูนย์ (Prosumer) และบริหารสมดุลโหลดแบบเรียลไทม์',
    ],
    [
      'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
      'เทคโนโลยีพิมพ์ 3 มิติ (Additive Manufacturing)',
      'เหตุใดการพิมพ์ 3 มิติจึงถูกเรียกว่า **Additive Manufacturing**?',
      'เพราะสร้างชิ้นงานด้วยการเติมวัสดุทับซ้อนกันทีละชั้น (Layer by Layer) ช่วยลดเศษวัสดุเหลือทิ้งจากการกัดกลึง',
      ['เพราะต้องบวกราคาสินค้าเพิ่มอีกสองเท่า', 'เพราะเป็นการตัดเฉือนก้อนเหล็กขนาดใหญ่ทิ้งไปเรื่อยๆ', 'เพราะใช้เฉพาะในงานบวกเลขคณิตศาสตร์', 'เพราะผลิตได้เฉพาะวัตถุทรงลูกบาศก์เท่านั้น'],
      'Additive = เติมวัสดุทีละชั้น (ตรงข้ามกับ Subtractive เช่น การกลึง CNC ที่ตัดเนื้อออก)',
    ],
  ];

  return items.map(([topic, subtopic, contentMd, ans, wrongs, hint], i) => {
    const { choices, correctAnswer } = make5Choices(rng, ans, wrongs);
    return {
      id: `${prefix}-p2-${i + 1}`,
      orderIndex: i + 1,
      topic,
      subtopic,
      difficulty: i % 3 === 0 ? 'easy' : i % 3 === 1 ? 'medium' : 'hard',
      questionType: 'mcq',
      contentMd,
      choices,
      correctAnswer,
      hint,
      explanationMd: `**เฉลย:** ${ans}\n\n${hint}`,
      expectedTimeSec: 90,
      points: 1.6,
    };
  });
}

// Build exact-spec Official ทปอ. Full-Length Quantitative Mock Exams!
export function buildOfficialQuantFullMocks(): SeedExam[] {
  const exams: SeedExam[] = [];

  // 1. A-Level Math 1 Official Full Mock: 30 Qs (25 MCQ x 3 pts + 5 Numeric x 5 pts = 100 pts) | 90 min
  {
    const rng = createSeededRng(680101);
    const raw = generateDynamicQuestions({
      subject: 'ALEVEL_MATH1',
      count: 30,
      rng,
      idPrefix: 'official-math1-69',
    });
    const questions = raw.map((q, idx) => {
      const orderIndex = idx + 1;
      if (idx < 25) {
        return { ...to5ChoiceMcq(rng, q, 3), orderIndex, expectedTimeSec: 170 };
      }
      return { ...toNumericGridIn(q, 5), orderIndex, expectedTimeSec: 210 };
    });
    exams.push({
      id: 'official-full-alevel-math1',
      subject: 'ALEVEL_MATH1',
      category: 'ALEVEL',
      title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] A-Level คณิตประยุกต์ 1 (30 ข้อ · 90 นาที)',
      year: 'ทปอ. เต็มฉบับ',
      durationMin: 90,
      description:
        'จำลองสนามสอบจริงตาม Test Blueprint ทปอ. 100%: ปรนัย 5 ตัวเลือก 25 ข้อ (ข้อละ 3 คะแนน) + ระบายคำตอบตัวเลข 5 ข้อ (ข้อละ 5 คะแนน) รวม 100 คะแนนเต็ม เวลา 90 นาที',
      questions,
    });
  }

  // 2. A-Level Math 2 Official Full Mock: 30 Qs (25 MCQ x 3 pts + 5 Numeric x 5 pts = 100 pts) | 90 min
  {
    const rng = createSeededRng(680102);
    const raw = generateDynamicQuestions({
      subject: 'ALEVEL_MATH2',
      count: 30,
      rng,
      idPrefix: 'official-math2-69',
    });
    const questions = raw.map((q, idx) => {
      const orderIndex = idx + 1;
      if (idx < 25) {
        return { ...to5ChoiceMcq(rng, q, 3), orderIndex, expectedTimeSec: 170 };
      }
      return { ...toNumericGridIn(q, 5), orderIndex, expectedTimeSec: 210 };
    });
    exams.push({
      id: 'official-full-alevel-math2',
      subject: 'ALEVEL_MATH2',
      category: 'ALEVEL',
      title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] A-Level คณิตประยุกต์ 2 (30 ข้อ · 90 นาที)',
      year: 'ทปอ. เต็มฉบับ',
      durationMin: 90,
      description:
        'จำลองสนามสอบจริงตาม Test Blueprint ทปอ. 100%: ปรนัย 5 ตัวเลือก 25 ข้อ (ข้อละ 3 คะแนน) + ระบายคำตอบตัวเลข 5 ข้อ (ข้อละ 5 คะแนน) รวม 100 คะแนนเต็ม เวลา 90 นาที',
      questions,
    });
  }

  // 3. A-Level Physics Official Full Mock: 30 Qs (25 MCQ x 3 pts + 5 Numeric x 5 pts = 100 pts) | 90 min
  {
    const rng = createSeededRng(680103);
    const raw = generateDynamicQuestions({
      subject: 'ALEVEL_PHY',
      count: 30,
      rng,
      idPrefix: 'official-phy-69',
    });
    const questions = raw.map((q, idx) => {
      const orderIndex = idx + 1;
      if (idx < 25) {
        return { ...to5ChoiceMcq(rng, q, 3), orderIndex, expectedTimeSec: 170 };
      }
      return { ...toNumericGridIn(q, 5), orderIndex, expectedTimeSec: 210 };
    });
    exams.push({
      id: 'official-full-alevel-phy',
      subject: 'ALEVEL_PHY',
      category: 'ALEVEL',
      title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] A-Level ฟิสิกส์ (30 ข้อ · 90 นาที)',
      year: 'ทปอ. เต็มฉบับ',
      durationMin: 90,
      description:
        'จำลองสนามสอบจริงตาม Test Blueprint ทปอ. 100%: ปรนัย 5 ตัวเลือก 25 ข้อ (ข้อละ 3 คะแนน) + ระบายคำตอบตัวเลข 5 ข้อ (ข้อละ 5 คะแนน) รวม 100 คะแนนเต็ม เวลา 90 นาที',
      questions,
    });
  }

  // 4. A-Level Chemistry Official Full Mock: 35 Qs (30 MCQ x 2.5 pts + 5 Numeric x 5 pts = 100 pts) | 90 min
  {
    const rng = createSeededRng(680104);
    const raw = generateDynamicQuestions({
      subject: 'ALEVEL_CHEM',
      count: 35,
      rng,
      idPrefix: 'official-chem-69',
    });
    const questions = raw.map((q, idx) => {
      const orderIndex = idx + 1;
      if (idx < 30) {
        return { ...to5ChoiceMcq(rng, q, 2.5), orderIndex, expectedTimeSec: 145 };
      }
      return { ...toNumericGridIn(q, 5), orderIndex, expectedTimeSec: 200 };
    });
    exams.push({
      id: 'official-full-alevel-chem',
      subject: 'ALEVEL_CHEM',
      category: 'ALEVEL',
      title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] A-Level เคมี (35 ข้อ · 90 นาที)',
      year: 'ทปอ. เต็มฉบับ',
      durationMin: 90,
      description:
        'จำลองสนามสอบจริงตาม Test Blueprint ทปอ. 100%: ปรนัย 5 ตัวเลือก 30 ข้อ (ข้อละ 2.5 คะแนน) + ระบายคำตอบตัวเลข 5 ข้อ (ข้อละ 5 คะแนน) รวม 100 คะแนนเต็ม เวลา 90 นาที',
      questions,
    });
  }

  // 5. TGAT2 Official Full Mock: 80 Qs (20 Lang + 20 Num + 20 Spatial + 20 Logic, all 5-choice x 1.25 pts = 100 pts) | 60 min
  {
    const rng = createSeededRng(680105);
    const num20 = generateDynamicQuestions({
      subject: 'TGAT2',
      count: 20,
      rng,
      idPrefix: 'official-tgat2-num',
    }).map((q) => to5ChoiceMcq(rng, q, 1.25));
    const extra60 = generateTgat2ExtraPool(rng, 'official-tgat2');
    const lang20 = extra60.filter((q) => q.topic === 'ความสามารถทางภาษา').slice(0, 20);
    const spat20 = extra60.filter((q) => q.topic === 'มิติสัมพันธ์').slice(0, 20);
    const logic20 = extra60.filter((q) => q.topic === 'ความสามารถทางเหตุผล').slice(0, 20);
    const combined = [...lang20, ...num20, ...spat20, ...logic20].map((q, idx) => ({
      ...q,
      orderIndex: idx + 1,
      expectedTimeSec: 45,
      points: 1.25,
    }));
    exams.push({
      id: 'official-full-tgat2',
      subject: 'TGAT2',
      category: 'TGAT',
      title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] TGAT2 การคิดอย่างมีเหตุผล (80 ข้อ · 60 นาที)',
      year: 'ทปอ. เต็มฉบับ',
      durationMin: 60,
      description:
        'จำลองสนามสอบจริง ทปอ. เป๊ะ 100%: 80 ข้อ ปรนัย 5 ตัวเลือก (ภาษา 20 + ตัวเลข 20 + มิติสัมพันธ์ 20 + เหตุผล 20) ข้อละ 1.25 คะแนน รวม 100 คะแนนเต็ม เวลา 60 นาที',
      questions: combined,
    });
  }

  // 6. TPAT3 Official Full Mock: 70 Qs (Part 1 Aptitude 45 Qs x 4/3 pts = 60 + Part 2 Sci/Tech 25 Qs x 1.6 pts = 40 = 100 pts) | 180 min
  {
    const rng = createSeededRng(680106);
    const part1Raw = generateDynamicQuestions({
      subject: 'TPAT3',
      count: 45,
      rng,
      idPrefix: 'official-tpat3-p1',
    });
    // Distribute Part 1 points cleanly: 45 questions totaling 60 points (1.3333 -> use 30 x 1.3 + 15 x 1.4 = 39 + 21 = 60.0 exact!)
    const part1 = part1Raw.map((q, idx) => ({
      ...to5ChoiceMcq(rng, q, idx < 30 ? 1.3 : 1.4),
      expectedTimeSec: 150,
    }));
    const part2 = generateTpat3Part2Pool(rng, 'official-tpat3').map((q) => ({
      ...q,
      points: 1.6,
      expectedTimeSec: 145,
    }));
    const combined = [...part1, ...part2].map((q, idx) => ({
      ...q,
      orderIndex: idx + 1,
    }));
    exams.push({
      id: 'official-full-tpat3',
      subject: 'TPAT3',
      category: 'TPAT',
      title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] TPAT3 ความถนัดวิทย์-เทคโน-วิศวะ (70 ข้อ · 180 นาที)',
      year: 'ทปอ. เต็มฉบับ',
      durationMin: 180,
      description:
        'จำลองสนามสอบจริง ทปอ. เป๊ะ 100%: 70 ข้อ ปรนัย 5 ตัวเลือก (ส่วนที่ 1 ความถนัด 45 ข้อ 60 คะแนน + ส่วนที่ 2 ความคิด/ข่าวสารวิทย์-เทคโน 25 ข้อ 40 คะแนน) รวม 100 คะแนนเต็ม เวลา 180 นาที',
      questions: combined,
    });
  }

  return exams;
}
