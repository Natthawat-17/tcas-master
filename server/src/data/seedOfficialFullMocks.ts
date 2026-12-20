import { buildOfficialQuantFullMocks } from './fullMockQuantBuilder.js';
import { SEED_TGAT_TPAT_EXAMS, type SeedExam, type SeedQuestion } from './seedTgatTpat.js';
import { SEED_TGAT_TPAT_SET2 } from './seedTgatTpatSet2.js';
import { SEED_ALEVEL_SCI_EXAMS } from './seedALevelSci.js';
import { SEED_ALEVEL_SCI_SET2 } from './seedALevelSciSet2.js';
import { SEED_ALEVEL_ARTS_EXAMS } from './seedALevelArts.js';
import { SEED_ALEVEL_ARTS_SET2 } from './seedALevelArtsSet2.js';
import { SEED_VERBAL_DEEP_BANK } from './seedVerbalDeepBank.js';
import {
  EXTRA_BIO_FOR_FULL_MOCK,
  EXTRA_SOC_FOR_FULL_MOCK,
  EXTRA_THAI_FOR_FULL_MOCK,
} from './seedFullMockVerbal1.js';
import {
  EXTRA_ALEVEL_ENG_FOR_FULL_MOCK,
  EXTRA_TGAT1_FOR_FULL_MOCK,
  EXTRA_TGAT3_FOR_FULL_MOCK,
} from './seedFullMockVerbal2.js';

function collectBySubject(exams: SeedExam[], subject: string): SeedQuestion[] {
  const seen = new Set<string>();
  const out: SeedQuestion[] = [];
  for (const ex of exams) {
    if (ex.subject !== subject) continue;
    for (const q of ex.questions) {
      if (!seen.has(q.contentMd)) {
        seen.add(q.contentMd);
        out.push(q);
      }
    }
  }
  return out;
}

function cloneForFullMock(
  pool: SeedQuestion[],
  prefix: string,
  count: number,
  expectedTimeSec: number,
  pointFn: (idx: number) => number
): SeedQuestion[] {
  return pool.slice(0, count).map((q, idx) => ({
    ...q,
    id: `${prefix}-q${idx + 1}`,
    orderIndex: idx + 1,
    expectedTimeSec,
    points: pointFn(idx),
  }));
}

export function buildAllOfficialFullMocks(): SeedExam[] {
  const existingExams: SeedExam[] = [
    ...SEED_TGAT_TPAT_EXAMS,
    ...SEED_TGAT_TPAT_SET2,
    ...SEED_ALEVEL_SCI_EXAMS,
    ...SEED_ALEVEL_SCI_SET2,
    ...SEED_ALEVEL_ARTS_EXAMS,
    ...SEED_ALEVEL_ARTS_SET2,
    ...SEED_VERBAL_DEEP_BANK,
  ];

  // 1. Quantitative Official Full Mocks (Math1, Math2, Phy, Chem, TGAT2, TPAT3)
  const quantMocks = buildOfficialQuantFullMocks();

  // 2. TGAT1 Official Full Mock: 60 Qs | 60 min | 100 pts (40 x 1.66 + 20 x 1.68 = 100.0)
  const tgat1Pool = [...collectBySubject(existingExams, 'TGAT1'), ...EXTRA_TGAT1_FOR_FULL_MOCK];
  const tgat1Mock: SeedExam = {
    id: 'official-full-tgat1',
    subject: 'TGAT1',
    category: 'TGAT',
    title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] TGAT1 การสื่อสารภาษาอังกฤษ (60 ข้อ · 60 นาที)',
    year: 'ทปอ. เต็มฉบับ',
    durationMin: 60,
    description:
      'จำลองสนามสอบจริง ทปอ. เต็มรูปแบบ: 60 ข้อ ปรนัย 4 ตัวเลือก (Speaking, Vocabulary/Cloze และ Reading Comprehension) คะแนนเต็ม 100 คะแนน เวลา 60 นาที',
    questions: cloneForFullMock(tgat1Pool, 'official-tgat1', 60, 60, (i) => (i < 40 ? 1.66 : 1.68)),
  };

  // 3. TGAT3 Official Full Mock: 60 Qs | 60 min | 100 pts (15 per competency, 40 x 1.66 + 20 x 1.68 = 100.0)
  const tgat3Pool = [...collectBySubject(existingExams, 'TGAT3'), ...EXTRA_TGAT3_FOR_FULL_MOCK];
  const tgat3Mock: SeedExam = {
    id: 'official-full-tgat3',
    subject: 'TGAT3',
    category: 'TGAT',
    title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] TGAT3 สมรรถนะการทำงาน (60 ข้อ · 60 นาที)',
    year: 'ทปอ. เต็มฉบับ',
    durationMin: 60,
    description:
      'จำลองสนามสอบจริง ทปอ. เต็มรูปแบบ: 60 ข้อ ครบทั้ง 4 สมรรถนะ (นวัตกรรม 15 + แก้ปัญหา 15 + อารมณ์ 15 + พลเมือง 15) คะแนนเต็ม 100 คะแนน เวลา 60 นาที',
    questions: cloneForFullMock(tgat3Pool, 'official-tgat3', 60, 60, (i) => (i < 40 ? 1.66 : 1.68)),
  };

  // 4. A-Level Biology Official Full Mock: 40 Qs | 90 min | 100 pts (35 MCQ x 2.4 = 84 + 5 Complex x 3.2 = 16)
  const bioPool = [...collectBySubject(existingExams, 'ALEVEL_BIO'), ...EXTRA_BIO_FOR_FULL_MOCK];
  const bioMock: SeedExam = {
    id: 'official-full-alevel-bio',
    subject: 'ALEVEL_BIO',
    category: 'ALEVEL',
    title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] A-Level ชีววิทยา (40 ข้อ · 90 นาที)',
    year: 'ทปอ. เต็มฉบับ',
    durationMin: 90,
    description:
      'จำลองสนามสอบจริง ทปอ. เต็มรูปแบบ: 40 ข้อ (ปรนัย 5 ตัวเลือก 35 ข้อ × 2.4 คะแนน + วิเคราะห์เชิงซ้อน 5 ข้อ × 3.2 คะแนน) รวม 100 คะแนนเต็ม เวลา 90 นาที',
    questions: cloneForFullMock(bioPool, 'official-bio', 40, 135, (i) => (i < 35 ? 2.4 : 3.2)),
  };

  // 5. A-Level English Official Full Mock: 80 Qs | 90 min | 100 pts (80 x 1.25 = 100.0)
  const engPool = [
    ...collectBySubject(existingExams, 'ALEVEL_ENG'),
    ...EXTRA_ALEVEL_ENG_FOR_FULL_MOCK,
  ];
  const engMock: SeedExam = {
    id: 'official-full-alevel-eng',
    subject: 'ALEVEL_ENG',
    category: 'ALEVEL',
    title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] A-Level ภาษาอังกฤษ (80 ข้อ · 90 นาที)',
    year: 'ทปอ. เต็มฉบับ',
    durationMin: 90,
    description:
      'จำลองสนามสอบจริง ทปอ. เต็มรูปแบบ: 80 ข้อ ปรนัย 4 ตัวเลือก (Listening/Speaking, Reading Comprehension และ Writing/Cloze) ข้อละ 1.25 คะแนน รวม 100 คะแนนเต็ม เวลา 90 นาที',
    questions: cloneForFullMock(engPool, 'official-eng', 80, 67, () => 1.25),
  };

  // 6. A-Level Thai Official Full Mock: 50 Qs | 90 min | 100 pts (50 x 2 = 100.0)
  const thaiPool = [...collectBySubject(existingExams, 'ALEVEL_THAI'), ...EXTRA_THAI_FOR_FULL_MOCK];
  const thaiMock: SeedExam = {
    id: 'official-full-alevel-thai',
    subject: 'ALEVEL_THAI',
    category: 'ALEVEL',
    title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] A-Level ภาษาไทย (50 ข้อ · 90 นาที)',
    year: 'ทปอ. เต็มฉบับ',
    durationMin: 90,
    description:
      'จำลองสนามสอบจริง ทปอ. เต็มรูปแบบ: 50 ข้อ ปรนัย 5 ตัวเลือก (การอ่าน การเขียน หลักภาษา และเหตุผล) ข้อละ 2 คะแนน รวม 100 คะแนนเต็ม เวลา 90 นาที',
    questions: cloneForFullMock(thaiPool, 'official-thai', 50, 108, () => 2),
  };

  // 7. A-Level Social Studies Official Full Mock: 50 Qs | 90 min | 100 pts (50 x 2 = 100.0)
  const socPool = [...collectBySubject(existingExams, 'ALEVEL_SOC'), ...EXTRA_SOC_FOR_FULL_MOCK];
  const socMock: SeedExam = {
    id: 'official-full-alevel-soc',
    subject: 'ALEVEL_SOC',
    category: 'ALEVEL',
    title: '🎯 [สนามสอบ ทปอ. เต็มฉบับ] A-Level สังคมศึกษา (50 ข้อ · 90 นาที)',
    year: 'ทปอ. เต็มฉบับ',
    durationMin: 90,
    description:
      'จำลองสนามสอบจริง ทปอ. เต็มรูปแบบ: 50 ข้อ ปรนัย 5 ตัวเลือก ครบทั้ง 5 สาระ (ศาสนา กฎหมาย เศรษฐศาสตร์ ประวัติศาสตร์ ภูมิศาสตร์) ข้อละ 2 คะแนน รวม 100 คะแนนเต็ม เวลา 90 นาที',
    questions: cloneForFullMock(socPool, 'official-soc', 50, 108, () => 2),
  };

  return [
    tgat1Mock,
    ...quantMocks.filter((e) => e.subject === 'TGAT2'),
    tgat3Mock,
    ...quantMocks.filter((e) => e.subject === 'TPAT3'),
    ...quantMocks.filter((e) => e.subject === 'ALEVEL_MATH1'),
    ...quantMocks.filter((e) => e.subject === 'ALEVEL_MATH2'),
    ...quantMocks.filter((e) => e.subject === 'ALEVEL_PHY'),
    ...quantMocks.filter((e) => e.subject === 'ALEVEL_CHEM'),
    bioMock,
    engMock,
    thaiMock,
    socMock,
  ];
}
