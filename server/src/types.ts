export type ExamCategory = 'TGAT' | 'TPAT' | 'ALEVEL';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionType = 'mcq' | 'numeric';
export type AttemptMode = 'mock' | 'drill' | 'wrong_review';

export interface QuestionChoice {
  key: string; // '1' | '2' | '3' | '4' | '5' or 'A'..'E'
  text: string;
}

export interface ExamRecord {
  id: string;
  subject: string;
  category: ExamCategory;
  title: string;
  year: string;
  durationMin: number;
  description: string;
  isPublished: boolean;
  createdAt: string;
}

export interface QuestionRecord {
  id: string;
  examId: string;
  orderIndex: number;
  subject: string;
  topic: string;
  subtopic: string;
  difficulty: Difficulty;
  questionType: QuestionType;
  passage: string;
  contentMd: string;
  imageUrl: string;
  choices: QuestionChoice[];
  correctAnswer: string;
  explanationMd: string;
  hint: string;
  expectedTimeSec: number;
  points: number;
}

export interface SubjectMeta {
  code: string;
  name: string;
  shortName: string;
  category: ExamCategory;
  track: 'core' | 'sci' | 'arts';
  color: string;
  defaultDurationMin: number;
  description: string;
}
