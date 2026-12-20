import type {
  AdminOverview,
  AnalyticsOverview,
  AttemptResultDetail,
  AttemptSummary,
  AuthSession,
  ExamSummary,
  FacultyPreset,
  MistakeItem,
  QuestionItem,
  SubjectMeta,
} from '../types';

const SESSION_KEY = 'tcas_master_session_v1';
const ADMIN_TOKEN_KEY = 'tcas_master_admin_token_v1';

export function getSavedSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

export function getAdminToken(): string | null {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function saveAdminToken(token: string | null): void {
  if (!token) localStorage.removeItem(ADMIN_TOKEN_KEY);
  else localStorage.setItem(ADMIN_TOKEN_KEY, token);
}

async function request<T>(
  path: string,
  options: RequestInit & { useAdminToken?: boolean } = {}
): Promise<T> {
  const { useAdminToken, headers, ...rest } = options;
  const token = useAdminToken ? getAdminToken() : getSavedSession()?.token;

  const res = await fetch(path, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers ?? {}),
    },
  });

  if (!res.ok) {
    let msg = `เกิดข้อผิดพลาด (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) msg = body.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(msg);
  }

  return (await res.json()) as T;
}

export const api = {
  // Auth
  getAuthConfig: () => request<{ requireRoomCode: boolean }>('/api/auth/config'),
  join: (payload: {
    displayName: string;
    pin: string;
    roomCode?: string;
    targetFaculty?: string;
  }) =>
    request<{
      token: string;
      isNew: boolean;
      user: { id: number; username: string; displayName: string; targetFaculty: string };
    }>('/api/auth/join', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => request<{ auth: AuthSession }>('/api/auth/me'),
  adminLogin: (password: string) =>
    request<{ token: string; role: 'admin' }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  // Meta & Exams
  getMeta: () =>
    request<{
      subjects: SubjectMeta[];
      facultyPresets: FacultyPreset[];
      topicsBySubject: Record<string, Array<{ topic: string; count: number }>>;
      generatorTopics: Record<string, string[]>;
    }>('/api/exams/meta'),
  generateDrillQuestions: (payload: {
    subject?: string;
    topic?: string;
    difficulty?: string;
    limit?: number;
  }) =>
    request<{ questions: QuestionItem[] }>('/api/exams/drill/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getExams: () => request<{ exams: ExamSummary[] }>('/api/exams'),
  getExamDetail: (id: string, forPrint = false) =>
    request<{
      exam: Omit<ExamSummary, 'questionCount' | 'topics' | 'progress' | 'track'>;
      questions: QuestionItem[];
    }>(`/api/exams/${encodeURIComponent(id)}${forPrint ? '?forPrint=1' : ''}`),
  getDrillQuestions: (params: {
    subject?: string;
    topic?: string;
    difficulty?: string;
    onlyWrong?: boolean;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.subject) qs.set('subject', params.subject);
    if (params.topic) qs.set('topic', params.topic);
    if (params.difficulty) qs.set('difficulty', params.difficulty);
    if (params.onlyWrong) qs.set('onlyWrong', 'true');
    if (params.limit) qs.set('limit', String(params.limit));
    return request<{ questions: QuestionItem[] }>(`/api/exams/drill/questions?${qs.toString()}`);
  },

  // Attempts
  checkSingleAnswer: (questionId: string, selectedAnswer: string) =>
    request<{
      questionId: string;
      isCorrect: boolean;
      correctAnswer: string;
      explanationMd: string;
    }>('/api/attempts/check', {
      method: 'POST',
      body: JSON.stringify({ questionId, selectedAnswer }),
    }),
  submitAttempt: (payload: {
    examId?: string | null;
    mode: 'mock' | 'drill' | 'wrong_review';
    subject?: string;
    title: string;
    durationSec: number;
    answers: Array<{
      questionId: string;
      selectedAnswer: string;
      timeSpentSec: number;
      isFlagged: boolean;
    }>;
  }) =>
    request<{
      attemptId: number;
      score: number;
      maxScore: number;
      correctCount: number;
      totalQuestions: number;
      accuracy: number;
      durationSec: number;
    }>('/api/attempts/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAttempts: () => request<{ attempts: AttemptSummary[] }>('/api/attempts'),
  getAttemptDetail: (id: number) => request<AttemptResultDetail>(`/api/attempts/${id}`),

  // Analytics & Mistakes
  getAnalyticsOverview: () => request<AnalyticsOverview>('/api/analytics/overview'),
  saveTargets: (payload: { targetFaculty?: string; targets?: Record<string, number> }) =>
    request<{ ok: boolean }>('/api/analytics/targets', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getMistakes: () =>
    request<{
      mistakes: MistakeItem[];
      summary: { unresolvedWrong: number; bookmarked: number };
    }>('/api/analytics/mistakes'),
  toggleBookmark: (questionId: string) =>
    request<{ bookmarked: boolean }>('/api/analytics/bookmarks/toggle', {
      method: 'POST',
      body: JSON.stringify({ questionId }),
    }),

  // Admin
  adminGetOverview: () => request<AdminOverview>('/api/admin/overview', { useAdminToken: true }),
  adminUpdateSettings: (payload: {
    requireRoomCode?: boolean;
    roomCode?: string;
    adminPassword?: string;
  }) =>
    request<{ ok: boolean }>('/api/admin/settings', {
      method: 'PUT',
      useAdminToken: true,
      body: JSON.stringify(payload),
    }),
  adminCreateExam: (payload: {
    id?: string;
    subject: string;
    title: string;
    year: string;
    durationMin: number;
    description: string;
    isPublished: boolean;
  }) =>
    request<{ id: string }>('/api/admin/exams', {
      method: 'POST',
      useAdminToken: true,
      body: JSON.stringify(payload),
    }),
  adminUpdateExam: (
    id: string,
    payload: {
      subject: string;
      title: string;
      year: string;
      durationMin: number;
      description: string;
      isPublished: boolean;
    }
  ) =>
    request<{ ok: boolean }>(`/api/admin/exams/${encodeURIComponent(id)}`, {
      method: 'PUT',
      useAdminToken: true,
      body: JSON.stringify(payload),
    }),
  adminDeleteExam: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/exams/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      useAdminToken: true,
    }),
  adminGetExamQuestions: (examId: string) =>
    request<{ questions: QuestionItem[] }>(
      `/api/admin/exams/${encodeURIComponent(examId)}/questions`,
      { useAdminToken: true }
    ),
  adminCreateQuestion: (payload: Partial<QuestionItem> & { examId: string }) =>
    request<{ id: string }>('/api/admin/questions', {
      method: 'POST',
      useAdminToken: true,
      body: JSON.stringify(payload),
    }),
  adminUpdateQuestion: (id: string, payload: Partial<QuestionItem>) =>
    request<{ ok: boolean }>(`/api/admin/questions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      useAdminToken: true,
      body: JSON.stringify(payload),
    }),
  adminDeleteQuestion: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/questions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      useAdminToken: true,
    }),
  adminImportQuestions: (payload: {
    format: 'json' | 'csv';
    examId: string;
    questions?: unknown[];
    csvText?: string;
  }) =>
    request<{ imported: number }>('/api/admin/import', {
      method: 'POST',
      useAdminToken: true,
      body: JSON.stringify(payload),
    }),
  adminExportCsv: async () => {
    const token = getAdminToken();
    const res = await fetch('/api/admin/export-csv', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('ดาวน์โหลด CSV ไม่สำเร็จ');
    return await res.blob();
  },
};
