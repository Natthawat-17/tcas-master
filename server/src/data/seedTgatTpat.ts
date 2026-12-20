import type { Difficulty, ExamCategory, QuestionChoice, QuestionType } from '../types.js';

export interface SeedQuestion {
  id: string;
  orderIndex: number;
  topic: string;
  subtopic: string;
  difficulty: Difficulty;
  questionType: QuestionType;
  passage?: string;
  contentMd: string;
  imageUrl?: string;
  choices?: QuestionChoice[];
  correctAnswer: string;
  explanationMd: string;
  hint: string;
  expectedTimeSec: number;
  points: number;
}

export interface SeedExam {
  id: string;
  subject: string;
  category: ExamCategory;
  title: string;
  year: string;
  durationMin: number;
  description: string;
  questions: SeedQuestion[];
}

const TGAT1_PASSAGE = `**Reading Passage:**
Urban rooftop farming has rapidly expanded across Southeast Asian megacities over the past decade. By converting unused concrete roofs into productive green spaces, buildings reduce heat absorption by up to 30%, which lowers air-conditioning demand during peak summer months. Beyond energy savings, rooftop gardens supply hyper-local vegetables to nearby communities, cutting transportation emissions significantly. However, structural engineers caution that older buildings often require costly reinforcement before supporting heavy soil beds and irrigation systems.`;

export const SEED_TGAT_TPAT_EXAMS: SeedExam[] = [
  {
    id: 'tgat1-mock-68',
    subject: 'TGAT1',
    category: 'TGAT',
    title: 'TGAT1 Mock Exam 68 — การสื่อสารภาษาอังกฤษ',
    year: '2568',
    durationMin: 20,
    description: 'ชุดฝึกจำลอง TGAT1 ครบทั้ง Speaking (บทสนทนา), Vocabulary/Cloze และ Reading Comprehension',
    questions: [
      {
        id: 'tgat1-q1',
        orderIndex: 1,
        topic: 'Speaking & Conversation',
        subtopic: 'Making Suggestions & Polite Refusal',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd:
          '**Situation:** Ploy invites Ton to join a study group on Saturday morning, but Ton has a dentist appointment.\n\n**Ploy:** "Hey Ton, we’re reviewing Calculus at the library this Saturday at 9 a.m. Want to join us?"\n**Ton:** "__________, I have a dentist appointment that morning. How about Sunday afternoon instead?"',
        choices: [
          { key: '1', text: 'I couldn’t agree more' },
          { key: '2', text: 'I’d love to, but' },
          { key: '3', text: 'Never mind that' },
          { key: '4', text: 'You’re welcome, though' },
        ],
        correctAnswer: '2',
        hint: 'มองหาสำนวนที่ใช้ปฏิเสธคำชวนอย่างสุภาพโดยแสดงความอยากไปก่อนแล้วค่อยบอกเหตุผล',
        explanationMd:
          '**"I’d love to, but..."** เป็นสำนวนสุภาพมาตรฐานที่ใช้ตอบปฏิเสธคำชวนพร้อมให้เหตุผลและเสนอทางเลือกใหม่ ส่วนข้อ 1 ใช้แสดงความเห็นด้วย ข้อ 3 แปลว่าช่างเถอะ และข้อ 4 ใช้ตอบรับคำขอบคุณ',
        expectedTimeSec: 45,
        points: 1,
      },
      {
        id: 'tgat1-q2',
        orderIndex: 2,
        topic: 'Speaking & Conversation',
        subtopic: 'Idiomatic Expressions',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          '**Situation:** Two friends are talking after receiving their mock exam results.\n\n**Mina:** "I was terrified of the Physics section, but I actually scored 82%!"\n**Beam:** "That’s awesome! You really __________. All those late nights paid off."',
        choices: [
          { key: '1', text: 'hit the sack' },
          { key: '2', text: 'pulled it off' },
          { key: '3', text: 'blew it up' },
          { key: '4', text: 'cut corners' },
        ],
        correctAnswer: '2',
        hint: 'ประโยคถัดไปพูดว่า "All those late nights paid off" (ความพยายามคุ้มค่าแล้ว) แสดงว่าทำสำเร็จ',
        explanationMd:
          '**"pull it off"** แปลว่า ทำเรื่องยากให้สำเร็จลุล่วงได้ ส่วน *hit the sack* = เข้านอน, *blow up* = ระเบิด/โมโห, *cut corners* = ลัดขั้นตอนแบบมักง่าย',
        expectedTimeSec: 50,
        points: 1,
      },
      {
        id: 'tgat1-q3',
        orderIndex: 3,
        topic: 'Vocabulary & Cloze',
        subtopic: 'Context Clues',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'Because the museum’s ancient manuscripts are extremely __________, visitors are not allowed to use flash photography or touch the display glass.',
        choices: [
          { key: '1', text: 'durable' },
          { key: '2', text: 'fragile' },
          { key: '3', text: 'abundant' },
          { key: '4', text: 'ordinary' },
        ],
        correctAnswer: '2',
        hint: 'ดูบริบท "ไม่ให้ใช้แฟลชและห้ามแตะกระจก" แสดงว่าเอกสารโบราณต้องเปราะบางมาก',
        explanationMd:
          '**"fragile"** แปลว่า เปราะบาง เสียหายง่าย สอดคล้องกับการห้ามใช้แฟลชและห้ามสัมผัส ส่วน *durable* = ทนทาน, *abundant* = อุดมสมบูรณ์, *ordinary* = ธรรมดา',
        expectedTimeSec: 45,
        points: 1,
      },
      {
        id: 'tgat1-q4',
        orderIndex: 4,
        topic: 'Vocabulary & Cloze',
        subtopic: 'Connectors & Grammar',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          '__________ the heavy rainstorm last night, the charity marathon proceeded as scheduled with over 2,000 runners.',
        choices: [
          { key: '1', text: 'Although' },
          { key: '2', text: 'Despite' },
          { key: '3', text: 'Because of' },
          { key: '4', text: 'However' },
        ],
        correctAnswer: '2',
        hint: 'สังเกตว่าด้านหลังช่องว่างเป็น "นามวลี (Noun Phrase)" ไม่ใช่ประโยคที่มีกริยาแท้ และความหมายขัดแย้งกัน',
        explanationMd:
          '**"Despite"** + Noun Phrase (*the heavy rainstorm*) ใช้เชื่อมใจความขัดแย้ง (แม้จะมีพายุฝน แต่งานวิ่งก็ยังจัดตามกำหนด) ส่วน *Although* ต้องตามด้วยประโยค (S+V)',
        expectedTimeSec: 50,
        points: 1,
      },
      {
        id: 'tgat1-q5',
        orderIndex: 5,
        topic: 'Reading Comprehension',
        subtopic: 'Main Idea & Detail',
        difficulty: 'easy',
        questionType: 'mcq',
        passage: TGAT1_PASSAGE,
        contentMd:
          'According to the passage, how do rooftop gardens directly help reduce a building’s electricity usage?',
        choices: [
          { key: '1', text: 'By generating solar power from concrete roofs' },
          { key: '2', text: 'By lowering roof heat absorption so less air-conditioning is needed' },
          { key: '3', text: 'By replacing old irrigation pumps with rainwater tanks' },
          { key: '4', text: 'By shortening the distance food trucks travel' },
        ],
        correctAnswer: '2',
        hint: 'หาประโยคที่มีคำว่า "heat absorption" และ "air-conditioning demand"',
        explanationMd:
          'ในบทความระบุชัดเจนว่า *"buildings reduce heat absorption by up to 30%, which lowers air-conditioning demand"* จึงช่วยลดการใช้ไฟฟ้าจากเครื่องปรับอากาศโดยตรง',
        expectedTimeSec: 75,
        points: 1,
      },
      {
        id: 'tgat1-q6',
        orderIndex: 6,
        topic: 'Reading Comprehension',
        subtopic: 'Inference & Limitations',
        difficulty: 'hard',
        questionType: 'mcq',
        passage: TGAT1_PASSAGE,
        contentMd:
          'What main challenge is highlighted regarding implementing rooftop farms on older buildings?',
        choices: [
          { key: '1', text: 'Lack of interest from local residents' },
          { key: '2', text: 'Insufficient sunlight during summer months' },
          { key: '3', text: 'High expense of strengthening the building structure to bear extra weight' },
          { key: '4', text: 'Strict city laws banning vegetable cultivation on roofs' },
        ],
        correctAnswer: '3',
        hint: 'อ่านประโยคสุดท้ายที่ขึ้นต้นด้วย "However, structural engineers caution..."',
        explanationMd:
          'ประโยคสุดท้ายระบุว่า *"older buildings often require costly reinforcement before supporting heavy soil beds and irrigation systems"* ซึ่งตรงกับข้อ 3 (ค่าใช้จ่ายสูงในการเสริมโครงสร้างรับน้ำหนัก)',
        expectedTimeSec: 75,
        points: 1,
      },
    ],
  },
  {
    id: 'tgat2-mock-68',
    subject: 'TGAT2',
    category: 'TGAT',
    title: 'TGAT2 Mock Exam 68 — การคิดอย่างมีเหตุผล',
    year: '2568',
    durationMin: 20,
    description: 'ครอบคลุมทั้งความสามารถทางภาษา อนุกรมตัวเลข เปรียบเทียบเชิงปริมาณ มิติสัมพันธ์ และตรรกะ',
    questions: [
      {
        id: 'tgat2-q1',
        orderIndex: 1,
        topic: 'ความสามารถทางตัวเลข',
        subtopic: 'อนุกรมตัวเลข (Number Series)',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd: 'จงหาตัวเลขถัดไปในอนุกรมต่อไปนี้:\n\n$$3, \\; 7, \\; 15, \\; 31, \\; 63, \\; ?$$',
        choices: [
          { key: '1', text: '95' },
          { key: '2', text: '125' },
          { key: '3', text: '127' },
          { key: '4', text: '129' },
          { key: '5', text: '131' },
        ],
        correctAnswer: '3',
        hint: 'ลองดูผลต่างระหว่างพจน์ติดกัน: 4, 8, 16, 32, ... หรือลองคูณ 2 แล้วบวก 1',
        explanationMd:
          'สังเกตความสัมพันธ์ $a_{n+1} = 2a_n + 1$ หรือผลต่างเพิ่มขึ้นทีละ 2 เท่า ($+4, +8, +16, +32, +64$)\n\nดังนั้นพจน์ถัดไปคือ $63 + 64 = 127$ (หรือ $63 \\times 2 + 1 = 127$)',
        expectedTimeSec: 60,
        points: 1,
      },
      {
        id: 'tgat2-q2',
        orderIndex: 2,
        topic: 'ความสามารถทางตัวเลข',
        subtopic: 'ร้อยละและโจทย์ปัญหา',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'ร้านค้าติดป้ายราคาสินค้าไว้สูงกว่าทุน $40\\%$ แต่เมื่อขายจริงได้ลดราคาให้ลูกค้า $20\\%$ จากราคาป้าย ร้านค้าจะได้กำไรกี่เปอร์เซ็นต์?',
        choices: [
          { key: '1', text: '10%' },
          { key: '2', text: '12%' },
          { key: '3', text: '16%' },
          { key: '4', text: '20%' },
          { key: '5', text: '24%' },
        ],
        correctAnswer: '2',
        hint: 'สมมติให้ราคาทุน = 100 บาท จะคิดราคาป้ายและราคาขายจริงได้ง่ายที่สุด',
        explanationMd:
          'สมมติทุน = $100$ บาท\n- ราคาป้าย = $100 + 40 = 140$ บาท\n- ลดราคา $20\\%$ ของป้าย เหลือขาย $80\\%$: $140 \\times 0.8 = 112$ บาท\n- กำไร = $112 - 100 = 12$ บาท หรือ **$12\\%$**',
        expectedTimeSec: 70,
        points: 1,
      },
      {
        id: 'tgat2-q3',
        orderIndex: 3,
        topic: 'ความสามารถทางภาษา',
        subtopic: 'อุปมาอุปไมย (Analogy)',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd: '**เข็มทิศ : ทิศทาง** สอดคล้องกับคู่ใดมากที่สุด?',
        choices: [
          { key: '1', text: 'เทอร์มอมิเตอร์ : อุณหภูมิ' },
          { key: '2', text: 'รถยนต์ : น้ำมัน' },
          { key: '3', text: 'ปากกา : กระดาษ' },
          { key: '4', text: 'นาฬิกา : เข็มสั้น' },
          { key: '5', text: 'แพทย์ : โรงพยาบาล' },
        ],
        correctAnswer: '1',
        hint: 'วิเคราะห์ความสัมพันธ์: "เครื่องมือ : สิ่งที่ใช้วัด/บอกค่า"',
        explanationMd:
          'เข็มทิศเป็น **เครื่องมือที่ใช้บอก/วัด** ทิศทาง เช่นเดียวกับ **เทอร์มอมิเตอร์** เป็นเครื่องมือที่ใช้วัด **อุณหภูมิ**',
        expectedTimeSec: 45,
        points: 1,
      },
      {
        id: 'tgat2-q4',
        orderIndex: 4,
        topic: 'ความสามารถทางเหตุผล',
        subtopic: 'ตรรกศาสตร์นิรนัย (Syllogism)',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'กำหนดเหตุต่อไปนี้เป็นจริง:\n1. นักเรียนทุกคนที่สอบผ่านรอบพอร์ตจะมีเกรดเฉลี่ยตั้งแต่ $3.50$ ขึ้นไป\n2. นนท์มีเกรดเฉลี่ย $3.25$\n\nข้อสรุปใด **สมเหตุสมผลแน่นอน**?',
        choices: [
          { key: '1', text: 'นนท์สอบไม่ผ่านรอบพอร์ต' },
          { key: '2', text: 'นนท์ไม่ได้ยื่นรอบพอร์ต' },
          { key: '3', text: 'นักเรียนที่มีเกรด 3.80 ทุกคนจะสอบผ่านรอบพอร์ต' },
          { key: '4', text: 'ไม่สามารถสรุปได้' },
          { key: '5', text: 'นนท์จะสอบติดรอบแอดมิชชัน' },
        ],
        correctAnswer: '1',
        hint: 'ใช้กฎ Contrapositive: ถ้า P → Q แล้ว ~Q → ~P',
        explanationMd:
          'ให้ $P$ = สอบผ่านรอบพอร์ต และ $Q$ = เกรดเฉลี่ย $\\ge 3.50$\nจากเหตุ $P \\to Q$ และนนท์ได้เกรด $3.25$ คือ $\\sim Q$\nโดยกฎ Modus Tollens สรุปได้แน่นอนว่า $\\sim P$ คือ **นนท์สอบไม่ผ่านรอบพอร์ต**',
        expectedTimeSec: 65,
        points: 1,
      },
      {
        id: 'tgat2-q5',
        orderIndex: 5,
        topic: 'ความสามารถทางเหตุผล',
        subtopic: 'การจัดลำดับและเงื่อนไข',
        difficulty: 'hard',
        questionType: 'mcq',
        contentMd:
          'เพื่อน 5 คน (ก, ข, ค, ง, จ) นั่งเรียงเป็นแถวหน้ากระดานจากซ้ายไปขวา โดยมีเงื่อนไข:\n- ก นั่งติดกับ ข\n- ค นั่งอยู่ริมขวาสุด\n- ง นั่งทางซ้ายของ ก แต่ไม่อยู่ติดกับ ข\n- จ นั่งอยู่ระหว่าง ข กับ ค\n\nใครนั่งอยู่ **ตำแหน่งที่ 2 จากทางซ้าย**?',
        choices: [
          { key: '1', text: 'ก' },
          { key: '2', text: 'ข' },
          { key: '3', text: 'ค' },
          { key: '4', text: 'ง' },
          { key: '5', text: 'จ' },
        ],
        correctAnswer: '1',
        hint: 'วาง ค ที่ตำแหน่ง 5 (ขวาสุด) ก่อน แล้ววาง จ ไว้ติดซ้ายของ ค จากนั้นจัด ข, ก, ง',
        explanationMd:
          'จัดลำดับจากขวาไปซ้าย:\n- ตำแหน่ง 5 (ขวาสุด) = ค\n- จ นั่งระหว่าง ข กับ ค → ตำแหน่ง 4 = จ, ตำแหน่ง 3 = ข\n- ก นั่งติด ข → ตำแหน่ง 2 = ก\n- ง นั่งทางซ้ายของ ก และไม่ติด ข → ตำแหน่ง 1 = ง\n\nลำดับทั้งหมดคือ: **ง - ก - ข - จ - ค** ดังนั้นตำแหน่งที่ 2 จากทางซ้ายคือ **ก**',
        expectedTimeSec: 95,
        points: 1,
      },
      {
        id: 'tgat2-q6',
        orderIndex: 6,
        topic: 'มิติสัมพันธ์',
        subtopic: 'การคลี่ลูกบาศก์และหน้าตรงข้าม',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'ลูกบาศก์มาตรฐานมีตัวเลข 1–6 บนแต่ละหน้า โดยผลรวมของหน้าที่อยู่ **ตรงข้ามกัน** เท่ากับ 7 เสมอ หากวางลูกบาศก์ให้หน้า **2** อยู่ด้านบน และหน้า **3** หันเข้าหาตัวเรา หน้าใดจะอยู่ด้านล่างสุด?',
        choices: [
          { key: '1', text: '1' },
          { key: '2', text: '4' },
          { key: '3', text: '5' },
          { key: '4', text: '6' },
          { key: '5', text: 'ระบุไม่ได้' },
        ],
        correctAnswer: '3',
        hint: 'ด้านบนและด้านล่างเป็นหน้าตรงข้ามกัน',
        explanationMd:
          'เนื่องจากหน้าด้านบนและด้านล่างอยู่ตรงข้ามกัน และผลรวมหน้าตรงข้ามเท่ากับ $7$\nเมื่อหน้าบน = $2$ ดังนั้นหน้าล่าง = $7 - 2 = 5$',
        expectedTimeSec: 45,
        points: 1,
      },
    ],
  },
  {
    id: 'tgat3-mock-68',
    subject: 'TGAT3',
    category: 'TGAT',
    title: 'TGAT3 Mock Exam 68 — สมรรถนะการทำงาน',
    year: '2568',
    durationMin: 15,
    description: 'ฝึกวิเคราะห์สถานการณ์จริงครบทั้ง 4 พาร์ท: นวัตกรรม แก้ปัญหา บริหารอารมณ์ และพลเมือง',
    questions: [
      {
        id: 'tgat3-q1',
        orderIndex: 1,
        topic: 'การสร้างคุณค่าและนวัตกรรม',
        subtopic: 'Design Thinking — Empathize',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd:
          'ชมรมของคุณต้องการออกแบบแอปพลิเคชันช่วยลดขยะอาหาร (Food Waste) ในโรงอาหารโรงเรียน ขั้นตอนแรกตามกระบวนการ **Design Thinking** ที่ควรทำมากที่สุดคือข้อใด?',
        choices: [
          { key: '1', text: 'เริ่มเขียนโค้ดสร้างแอปทันทีเพื่อให้เสร็จก่อนกำหนด' },
          { key: '2', text: 'ลงพื้นที่สังเกตพฤติกรรมและสัมภาษณ์นักเรียน-แม่ค้าเพื่อเข้าใจสาเหตุที่แท้จริงของอาหารเหลือทิ้ง' },
          { key: '3', text: 'คัดลอกฟีเจอร์จากแอปส่งอาหารชื่อดังมาใช้ทั้งหมด' },
          { key: '4', text: 'ออกกฎปรับเงินนักเรียนที่กินข้าวไม่หมดทุกคน' },
        ],
        correctAnswer: '2',
        hint: 'ขั้นแรกของ Design Thinking คือ Empathize (ทำความเข้าใจผู้ใช้งานจริง)',
        explanationMd:
          'ขั้นแรกของ Design Thinking คือ **Empathize (เข้าใจผู้ใช้)** การลงพื้นที่สังเกตและสัมภาษณ์ผู้เกี่ยวข้องจริงจะทำให้ค้นพบ Pain Point ที่แท้จริงก่อนออกแบบโซลูชัน',
        expectedTimeSec: 60,
        points: 1,
      },
      {
        id: 'tgat3-q2',
        orderIndex: 2,
        topic: 'การแก้ไขปัญหาที่ซับซ้อน',
        subtopic: 'Root Cause Analysis',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'ยอดขายน้ำผลไม้ปั่นของสหกรณ์นักเรียนลดลง $35\\%$ ในเดือนที่ผ่านมา หากต้องการแก้ปัญหาอย่างตรงจุดและยั่งยืน ควรดำเนินการอย่างไรเป็นอันดับแรก?',
        choices: [
          { key: '1', text: 'ลดราคาขายลงครึ่งหนึ่งทันทีเพื่อดึงลูกค้า' },
          { key: '2', text: 'เปลี่ยนพนักงานขายชุดใหม่ทั้งหมด' },
          { key: '3', text: 'เก็บข้อมูลเปรียบเทียบปัจจัยต่างๆ เช่น รสชาติ ระยะเวลารอคิว คู่แข่ง และสอบถามความคิดเห็นลูกค้าเพื่อหาสาเหตุรากเหง้า' },
          { key: '4', text: 'ปิดร้านน้ำผลไม้แล้วเปลี่ยนไปขายขนมอย่างอื่นแทน' },
        ],
        correctAnswer: '3',
        hint: 'การแก้ปัญหาที่ซับซ้อนต้องเริ่มจากการเก็บข้อมูลและวิเคราะห์สาเหตุที่แท้จริง (Root Cause)',
        explanationMd:
          'การเก็บรวบรวมข้อมูลเชิงประจักษ์และวิเคราะห์ **Root Cause** ก่อนตัดสินใจช่วยป้องกันการแก้ปัญหาที่ปลายเหตุซึ่งอาจทำให้ขาดทุนมากขึ้น',
        expectedTimeSec: 65,
        points: 1,
      },
      {
        id: 'tgat3-q3',
        orderIndex: 3,
        topic: 'การบริหารจัดการอารมณ์',
        subtopic: 'Conflict Resolution in Teamwork',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'ระหว่างทำโครงงานกลุ่มใกล้ถึงวันส่ง เพื่อนร่วมทีมคนหนึ่งพูดตำหนิสไลด์ของคุณด้วยน้ำเสียงหงุดหงิดต่อหน้าเพื่อนคนอื่น คุณควรตอบสนองอย่างไรจึงจะเหมาะสมที่สุด?',
        choices: [
          { key: '1', text: 'โต้กลับทันทีว่าเขาก็ทำส่วนของตัวเองไม่ดีเหมือนกัน' },
          { key: '2', text: 'เงียบไม่พูดกับเขาอีกเลยและแยกตัวไปทำคนเดียว' },
          { key: '3', text: 'ตั้งสติรับฟังประเด็นที่เขาต้องการให้ปรับปรุง แยกอารมณ์ออกจากเนื้องาน แล้วชวนคุยหาข้อสรุปร่วมกันอย่างสร้างสรรค์' },
          { key: '4', text: 'ลบไฟล์สไลด์ทิ้งทั้งหมดแล้วบอกให้เขาทำเอง' },
        ],
        correctAnswer: '3',
        hint: 'ยึดหลัก Emotional Intelligence: ควบคุมอารมณ์ รับฟังอย่างมีสติ และโฟกัสที่เป้าหมายร่วมของงาน',
        explanationMd:
          'การควบคุมอารมณ์ แยกตัวบุคคล/อารมณ์ออกจากประเด็นงาน และสื่อสารเชิงสร้างสรรค์ ช่วยลดความขัดแย้งและทำให้งานกลุ่มสำเร็จตามเป้าหมาย',
        expectedTimeSec: 60,
        points: 1,
      },
      {
        id: 'tgat3-q4',
        orderIndex: 4,
        topic: 'การเป็นพลเมืองที่มีส่วนร่วมของสังคม',
        subtopic: 'Digital Citizenship & Fact-Checking',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd:
          'คุณเห็นโพสต์ในโซเชียลมีเดียแชร์ข่าวด่วนว่า "มีการยกเลิกสอบ TCAS ปีนี้ทั้งหมด" โดยไม่มีแหล่งอ้างอิงจาก ทปอ. แต่มีคนแชร์ต่อหลายพันครั้ง คุณควรปฏิบัติอย่างไร?',
        choices: [
          { key: '1', text: 'รีบแชร์ลงกลุ่มห้องทันทีเพื่อให้เพื่อนเตรียมตัว' },
          { key: '2', text: 'ตรวจสอบข้อมูลจากช่องทางทางการของ ทปอ. (mytcas.com) ก่อน หากเป็นข่าวปลอมไม่แชร์ต่อและช่วยแจ้งข้อมูลที่ถูกต้อง' },
          { key: '3', text: 'คอมเมนต์ด่าผู้โพสต์ด้วยถ้อยคำรุนแรง' },
          { key: '4', text: 'เชื่อไว้ก่อนเพราะมีคนแชร์เป็นพันคนแล้ว' },
        ],
        correctAnswer: '2',
        hint: 'พลเมืองดิจิทัลที่ดีต้องตรวจสอบข้อเท็จจริงจากแหล่งปฐมภูมิ (Primary Source) เสมอ',
        explanationMd:
          'การตรวจสอบกับแหล่งข้อมูลทางการ (ทปอ.) ก่อนแชร์ช่วยหยุดวงจรข่าวปลอม (Fake News) และแสดงถึงความรับผิดชอบต่อสังคม',
        expectedTimeSec: 50,
        points: 1,
      },
      {
        id: 'tgat3-q5',
        orderIndex: 5,
        topic: 'การแก้ไขปัญหาที่ซับซ้อน',
        subtopic: 'Prioritization (Urgent vs Important)',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'ในสัปดาห์ก่อนสอบ คุณมี 4 งานต้องทำ: (ก) อ่านทบทวนวิชาสอบที่อ่อนมากในอีก 2 วัน, (ข) ตอบแชตคุยเล่นกับเพื่อน, (ค) จัดโต๊ะอ่านหนังสือให้สวยงามตามเทรนด์, (ง) ส่งเอกสารสมัครสอบที่ปิดระบบคืนนี้เวลา 23:59 น.\n\nตามหลัก Eisenhower Matrix คุณควรจัดลำดับความสำคัญทำสิ่งใดก่อนเป็น **อันดับ 1 และ 2**?',
        choices: [
          { key: '1', text: '(ค) แล้วตามด้วย (ข)' },
          { key: '2', text: '(ง) แล้วตามด้วย (ก)' },
          { key: '3', text: '(ก) แล้วตามด้วย (ค)' },
          { key: '4', text: '(ข) แล้วตามด้วย (ง)' },
        ],
        correctAnswer: '2',
        hint: 'งานที่ "สำคัญและเร่งด่วนมาก" (เดดไลน์คืนนี้) ต้องทำก่อนงานที่ "สำคัญแต่เร่งด่วนรองลงมา"',
        explanationMd:
          'งาน (ง) ส่งเอกสารสมัครสอบปิดระบบคืนนี้เป็นงาน **สำคัญและเร่งด่วนที่สุด** ต้องทำเป็นอันดับ 1 ส่วน (ก) ทบทวนวิชาสอบในอีก 2 วันสำคัญมากและเร่งด่วนรองลงมา ทำเป็นอันดับ 2',
        expectedTimeSec: 60,
        points: 1,
      },
    ],
  },
  {
    id: 'tpat3-mock-68',
    subject: 'TPAT3',
    category: 'TPAT',
    title: 'TPAT3 Mock Exam 68 — ความถนัดวิทย์-เทคโน-วิศวะ',
    year: '2568',
    durationMin: 25,
    description: 'ฝึกแนวโจทย์ TPAT3 ครบทุกด้าน: ตัวเลขวิศวะ กลไกเฟือง กลศาสตร์ประยุกต์ ไฟฟ้า และเทคโนโลยีสมัยใหม่',
    questions: [
      {
        id: 'tpat3-q1',
        orderIndex: 1,
        topic: 'ความถนัดด้านกลไกและฟิสิกส์ประยุกต์',
        subtopic: 'ระบบเฟือง (Gear Ratio)',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd:
          'เฟือง A มีจำนวน $20$ ฟัน ขบอยู่กับเฟือง B ที่มีจำนวน $60$ ฟัน หากเฟือง A หมุน **ตามเข็มนาฬิกา** ด้วยอัตราเร็ว $120$ รอบต่อนาที เฟือง B จะหมุนในทิศทางใดและกี่รอบต่อนาที?',
        choices: [
          { key: '1', text: 'ตามเข็มนาฬิกา 40 รอบต่อนาที' },
          { key: '2', text: 'ทวนเข็มนาฬิกา 40 รอบต่อนาที' },
          { key: '3', text: 'ทวนเข็มนาฬิกา 360 รอบต่อนาที' },
          { key: '4', text: 'ตามเข็มนาฬิกา 360 รอบต่อนาที' },
          { key: '5', text: 'ทวนเข็มนาฬิกา 60 รอบต่อนาที' },
        ],
        correctAnswer: '2',
        hint: 'เฟือง 2 ตัวขบกันจะหมุนทิศตรงข้าม และใช้สูตร N₁·ω₁ = N₂·ω₂',
        explanationMd:
          '1. เฟืองที่ขบกันโดยตรงจะหมุน **ทิศตรงข้าม** กัน → เฟือง A ตามเข็ม ดังนั้นเฟือง B **ทวนเข็มนาฬิกา**\n2. อัตราเร็วรอบ: $N_A \\omega_A = N_B \\omega_B \\Rightarrow 20 \\times 120 = 60 \\times \\omega_B \\Rightarrow \\omega_B = 40$ รอบ/นาที',
        expectedTimeSec: 70,
        points: 1,
      },
      {
        id: 'tpat3-q2',
        orderIndex: 2,
        topic: 'ความถนัดด้านกลไกและฟิสิกส์ประยุกต์',
        subtopic: 'รอกและสมดุลแรง',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'ระบบรอกเบาไร้แรงเสียดทานประกอบด้วยรอกเดี่ยวเคลื่อนที่ $1$ ตัว ร่วมกับรอกเดี่ยวตายตัว $1$ ตัว ใช้ยกกล่องมวล $40 \\text{ kg}$ ให้เคลื่อนที่ขึ้นด้วยความเร็วคงที่ (กำหนด $g = 10 \\text{ m/s}^2$) ต้องออกแรงดึงปลายเชือกกี่นิวตัน?',
        choices: [
          { key: '1', text: '100 N' },
          { key: '2', text: '200 N' },
          { key: '3', text: '400 N' },
          { key: '4', text: '800 N' },
          { key: '5', text: '150 N' },
        ],
        correctAnswer: '2',
        hint: 'รอกเดี่ยวตายตัวช่วยเปลี่ยนทิศแรงอย่างเดียว ส่วนรอกเดี่ยวเคลื่อนที่ช่วยผ่อนแรงได้ 2 เท่า',
        explanationMd:
          'น้ำหนักกล่อง $W = mg = 40 \\times 10 = 400 \\text{ N}$\nรอกเดี่ยวเคลื่อนที่ $1$ ตัวมีเชือก $2$ เส้นช่วยรับน้ำหนัก → $2T = W \\Rightarrow T = \\frac{400}{2} = 200 \\text{ N}$',
        expectedTimeSec: 75,
        points: 1,
      },
      {
        id: 'tpat3-q3',
        orderIndex: 3,
        topic: 'ความถนัดด้านตัวเลขและกราฟ',
        subtopic: 'อัตราการทำงาน (Work Rate)',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'เครื่องพิมพ์ 3 มิติ เครื่องที่ 1 พิมพ์ชิ้นงานหนึ่งชุดเสร็จใน $6$ ชั่วโมง ส่วนเครื่องที่ 2 พิมพ์ชิ้นงานเดียวกันเสร็จใน $3$ ชั่วโมง หากเปิดพิมพ์พร้อมกันทั้งสองเครื่อง จะผลิตชิ้นงานชุดนี้เสร็จภายในกี่ชั่วโมง?',
        choices: [
          { key: '1', text: '1.5 ชั่วโมง' },
          { key: '2', text: '2 ชั่วโมง' },
          { key: '3', text: '2.5 ชั่วโมง' },
          { key: '4', text: '4 ชั่วโมง' },
          { key: '5', text: '4.5 ชั่วโมง' },
        ],
        correctAnswer: '2',
        hint: 'บวกอัตราการทำงานต่อ 1 ชั่วโมงเข้าด้วยกัน: 1/t = 1/6 + 1/3',
        explanationMd:
          'ใน 1 ชั่วโมง เครื่องที่ 1 ทำได้ $\\frac{1}{6}$ งาน และเครื่องที่ 2 ทำได้ $\\frac{1}{3}$ งาน\nรวมกันใน 1 ชั่วโมงทำได้ $\\frac{1}{6} + \\frac{1}{3} = \\frac{3}{6} = \\frac{1}{2}$ งาน → เสร็จทั้งหมดใน **$2$ ชั่วโมง**',
        expectedTimeSec: 70,
        points: 1,
      },
      {
        id: 'tpat3-q4',
        orderIndex: 4,
        topic: 'ความถนัดด้านกลไกและฟิสิกส์ประยุกต์',
        subtopic: 'วงจรไฟฟ้าเบื้องต้น',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'ต่อตัวต้านทาน $6\\,\\Omega$ และ $3\\,\\Omega$ แบบ **ขนาน** กัน จากนั้นนำไปต่อกับแหล่งจ่ายไฟ $12\\text{ V}$ กระแสไฟฟ้ารวมที่ไหลออกจากแหล่งจ่ายไฟมีค่ากี่แอมแปร์?',
        choices: [
          { key: '1', text: '1.33 A' },
          { key: '2', text: '2 A' },
          { key: '3', text: '4 A' },
          { key: '4', text: '6 A' },
          { key: '5', text: '9 A' },
        ],
        correctAnswer: '4',
        hint: 'หาความต้านทานรวมแบบขนาน R_eq = (R1·R2)/(R1+R2) แล้วใช้กฎของโอห์ม I = V/R',
        explanationMd:
          'ความต้านทานรวมแบบขนาน: $R_{eq} = \\frac{6 \\times 3}{6 + 3} = \\frac{18}{9} = 2\\,\\Omega$\nกระแสไฟฟ้ารวม: $I = \\frac{V}{R_{eq}} = \\frac{12}{2} = 6\\text{ A}$',
        expectedTimeSec: 75,
        points: 1,
      },
      {
        id: 'tpat3-q5',
        orderIndex: 5,
        topic: 'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
        subtopic: 'พลังงานสะอาดและสิ่งแวดล้อม',
        difficulty: 'easy',
        questionType: 'mcq',
        contentMd:
          'เป้าหมาย **Net Zero Emissions (การปล่อยก๊าซเรือนกระจกสุทธิเป็นศูนย์)** มีความหมายตรงกับข้อใดมากที่สุด?',
        choices: [
          { key: '1', text: 'ห้ามไม่ให้มีโรงงานอุตสาหกรรมและการใช้รถยนต์ทั่วโลกโดยเด็ดขาด' },
          { key: '2', text: 'ปริมาณก๊าซเรือนกระจกที่ปล่อยออกสู่บรรยากาศมีความสมดุลกับปริมาณที่ถูกดูดซับกลับคืน' },
          { key: '3', text: 'ลดการใช้ไฟฟ้าในครัวเรือนลงให้เหลือศูนย์ภายใน 10 ปี' },
          { key: '4', text: 'เลิกผลิตพลาสติกทุกชนิดบนโลก' },
          { key: '5', text: 'การผลิตพลังงานไฟฟ้าจากถ่านหินให้ได้ประสิทธิภาพ 100%' },
        ],
        correctAnswer: '2',
        hint: 'คำว่า "Net" แปลว่า สุทธิ (ปล่อยออก ลบด้วย ดูดซับกลับ = 0)',
        explanationMd:
          '**Net Zero** คือภาวะที่ปริมาณการปล่อยก๊าซเรือนกระจกเท่ากับปริมาณที่ดูดซับหรือกำจัดออกได้ (เช่น การปลูกป่า หรือเทคโนโลยี Carbon Capture) ทำให้ปริมาณสุทธิที่เพิ่มในบรรยากาศเป็นศูนย์',
        expectedTimeSec: 50,
        points: 1,
      },
      {
        id: 'tpat3-q6',
        orderIndex: 6,
        topic: 'ข่าวสารและความรู้วิทยาศาสตร์-เทคโนโลยี',
        subtopic: 'AI และวิศวกรรมดิจิทัล',
        difficulty: 'medium',
        questionType: 'mcq',
        contentMd:
          'ในระบบหุ่นยนต์หรือรถยนต์ไร้คนขับ เซ็นเซอร์ **LiDAR** ทำงานโดยอาศัยหลักการใดในการสร้างแผนที่ 3 มิติของสภาพแวดล้อม?',
        choices: [
          { key: '1', text: 'ปล่อยคลื่นเสียงความถี่ต่ำแล้ววัดความดันอากาศ' },
          { key: '2', text: 'ยิงพัลส์แสงเลเซอร์แล้วจับเวลาที่แสงสะท้อนกลับเพื่อคำนวณระยะทาง' },
          { key: '3', text: 'วัดความเข้มสนามแม่เหล็กโลกเพียงอย่างเดียว' },
          { key: '4', text: 'ตรวจจับก๊าซคาร์บอนไดออกไซด์จากวัตถุรอบข้าง' },
          { key: '5', text: 'ใช้แรงโน้มถ่วงดึงดูดอนุภาคในอากาศ' },
        ],
        correctAnswer: '2',
        hint: 'LiDAR ย่อมาจาก Light Detection and Ranging',
        explanationMd:
          '**LiDAR (Light Detection and Ranging)** ยิงลำแสงเลเซอร์ออกไปยังวัตถุแล้ววัดเวลาเดินทางไป-กลับ (Time of Flight) เพื่อคำนวณระยะทางและสร้างแผนที่ 3 มิติ (Point Cloud) ที่แม่นยำ',
        expectedTimeSec: 55,
        points: 1,
      },
    ],
  },
];
