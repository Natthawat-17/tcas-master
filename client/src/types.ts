export type ExamCategory = 'TGAT' | 'TPAT' | 'ALEVEL';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionType = 'mcq' | 'numeric';

export interface AuthSession {
  token: string;
  role: 'student' | 'admin';
  displayName: string;
  userId?: number;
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

export interface FacultyPreset {
  id: string;
  name: string;
  description: string;
  targets: Record<string, number>;
}

export interface QuestionChoice {
  key: string;
  text: string;
}

export interface ExamSummary {
  id: string;
  subject: string;
  subjectName: string;
  shortName: string;
  color: string;
  track: 'core' | 'sci' | 'arts';
  category: ExamCategory;
  title: string;
  year: string;
  durationMin: number;
  description: string;
  questionCount: number;
  topics: string[];
  progress: {
    attempts: number;
    bestPct: number;
    latestPct: number;
    lastAttemptAt: string;
  };
}

export interface QuestionItem {
  id: string;
  examId: string;
  orderIndex: number;
  subject: string;
  subjectName?: string;
  topic: string;
  subtopic: string;
  difficulty: Difficulty;
  questionType: QuestionType;
  passage: string;
  contentMd: string;
  imageUrl: string;
  choices: QuestionChoice[];
  hint: string;
  expectedTimeSec: number;
  points: number;
  correctAnswer?: string;
  explanationMd?: string;
}

export interface AttemptSummary {
  id: number;
  examId: string | null;
  mode: string;
  subject: string;
  subjectName: string;
  title: string;
  totalQuestions: number;
  correctCount: number;
  score: number;
  maxScore: number;
  accuracy: number;
  durationSec: number;
  submittedAt: string;
}

export interface AttemptResultItem {
  index: number;
  questionId: string;
  subject: string;
  subjectName: string;
  topic: string;
  subtopic: string;
  difficulty: Difficulty;
  questionType: QuestionType;
  passage: string;
  contentMd: string;
  imageUrl: string;
  choices: QuestionChoice[];
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  timeSpentSec: number;
  expectedTimeSec: number;
  isFlagged: boolean;
  explanationMd: string;
  points: number;
}

export interface AttemptResultDetail {
  attempt: AttemptSummary;
  topicBreakdown: Array<{
    topic: string;
    subject: string;
    subjectName: string;
    total: number;
    correct: number;
    accuracy: number;
    avgTimeSec: number;
    avgExpectedSec: number;
    status: 'strong' | 'moderate' | 'weak';
  }>;
  items: AttemptResultItem[];
}

export interface SubjectAnalytic {
  code: string;
  name: string;
  shortName: string;
  category: ExamCategory;
  track: 'core' | 'sci' | 'arts';
  color: string;
  attempted: number;
  correct: number;
  accuracy: number;
  avgTimeSec: number;
  avgExpectedSec: number;
  targetScore: number | null;
  gap: number | null;
  status: 'strong' | 'moderate' | 'weak' | 'untested';
}

export interface TopicAnalytic {
  subject: string;
  subjectName: string;
  color: string;
  topic: string;
  attempted: number;
  correct: number;
  accuracy: number;
  avgTimeSec: number;
  avgExpectedSec: number;
  speedRatio: number;
  quadrant: 'mastered' | 'need_speed' | 'careless' | 'critical';
  status: 'strong' | 'moderate' | 'weak';
  priorityScore: number;
}

export interface RecommendationItem extends TopicAnalytic {
  actionTip: string;
  estimatedGain: number;
}

export interface AnalyticsOverview {
  summary: {
    totalAttempts: number;
    totalAnswered: number;
    totalCorrect: number;
    overallAccuracy: number;
    avgSpeedRatio: number;
    strongTopics: number;
    moderateTopics: number;
    weakTopics: number;
    activeWrongCount: number;
    bookmarkCount: number;
  };
  targetFaculty: string;
  targets: Record<string, number>;
  facultyPresets: FacultyPreset[];
  subjectStats: SubjectAnalytic[];
  topicStats: TopicAnalytic[];
  quadrantSummary: {
    mastered: number;
    need_speed: number;
    careless: number;
    critical: number;
  };
  scoreTrend: Array<{
    id: number;
    index: number;
    date: string;
    label: string;
    title: string;
    subject: string;
    subjectName: string;
    mode: string;
    accuracy: number;
    score: number;
    maxScore: number;
  }>;
  recommendations: RecommendationItem[];
}

export interface MistakeItem {
  questionId: string;
  subject: string;
  subjectName: string;
  color: string;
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
  lastSelectedAnswer: string;
  latestIsCorrect: boolean;
  wrongCount: number;
  totalAttempts: number;
  isBookmarked: boolean;
  lastAnsweredAt: string;
}

export interface AdminOverview {
  settings: {
    requireRoomCode: boolean;
    roomCode: string;
  };
  subjects: SubjectMeta[];
  stats: {
    totalExams: number;
    totalQuestions: number;
    totalUsers: number;
    totalAttempts: number;
  };
  exams: Array<{
    id: string;
    subject: string;
    subjectName: string;
    category: ExamCategory;
    title: string;
    year: string;
    durationMin: number;
    description: string;
    isPublished: boolean;
    questionCount: number;
    createdAt: string;
  }>;
  users: Array<{
    id: number;
    username: string;
    displayName: string;
    targetFaculty: string;
    createdAt: string;
    attempts: number;
    totalAnswered: number;
    accuracy: number;
    lastActive: string;
  }>;
  hardestTopics: Array<{
    subject: string;
    subjectName: string;
    topic: string;
    total: number;
    correct: number;
    accuracy: number;
  }>;
}
