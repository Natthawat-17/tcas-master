import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api, getSavedSession, saveSession } from './api/client';
import type { AuthSession } from './types';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExamSessionPage } from './pages/ExamSessionPage';
import { ExamResultPage } from './pages/ExamResultPage';
import { TopicDrillPage } from './pages/TopicDrillPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { MistakeBankPage } from './pages/MistakeBankPage';
import { PrintExamPage } from './pages/PrintExamPage';
import { AdminPage } from './pages/AdminPage';

export function App() {
  const [session, setSession] = useState<AuthSession | null>(() => getSavedSession());
  const [checking, setChecking] = useState(Boolean(getSavedSession()));

  useEffect(() => {
    const saved = getSavedSession();
    if (!saved) {
      setChecking(false);
      return;
    }
    api
      .getMe()
      .catch(() => {
        saveSession(null);
        setSession(null);
      })
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5FA] text-sm text-[#3A3541]/60 dark:bg-[#28243D] dark:text-[#E7E3FC]/60">
        กำลังตรวจสอบสถานะการเข้าสู่ระบบ...
      </div>
    );
  }

  const isStudent = session?.role === 'student';

  return (
    <BrowserRouter>
      <AppShell session={session} onSessionChange={setSession}>
        <Routes>
          <Route
            path="/"
            element={
              isStudent ? <Navigate to="/dashboard" replace /> : <LoginPage onLogin={setSession} />
            }
          />
          <Route
            path="/dashboard"
            element={isStudent ? <DashboardPage session={session} /> : <Navigate to="/" replace />}
          />
          <Route
            path="/exam/:examId"
            element={isStudent ? <ExamSessionPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="/result/:attemptId"
            element={isStudent ? <ExamResultPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="/drill"
            element={isStudent ? <TopicDrillPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="/analytics"
            element={isStudent ? <AnalyticsPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="/mistakes"
            element={isStudent ? <MistakeBankPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="/print/:examId"
            element={isStudent ? <PrintExamPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="/admin"
            element={isStudent ? <Navigate to="/dashboard" replace /> : <AdminPage />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
