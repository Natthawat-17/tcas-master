import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  BookmarkCheck,
  ChevronRight,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Target,
  X,
} from 'lucide-react';
import type { AuthSession } from '../types';
import { saveSession } from '../api/client';

interface AppShellProps {
  session: AuthSession | null;
  onSessionChange: (s: AuthSession | null) => void;
  children: ReactNode;
}

export function AppShell({ session, onSessionChange, children }: AppShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const [isDark, setIsDark] = useState<boolean>(() =>
    document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('tcas_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('tcas_theme', 'light');
    }
  }, [isDark]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    saveSession(null);
    onSessionChange(null);
    navigate('/');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (session?.role === 'student') {
      navigate(q ? `/dashboard?q=${encodeURIComponent(q)}` : '/dashboard');
    }
  };

  // On LoginPage (unauthenticated root) or Print view, use clean minimal layout
  const isLoginRoute = location.pathname === '/' && session?.role !== 'student';
  const isPrintRoute = location.pathname.startsWith('/print/');

  if (isLoginRoute || isPrintRoute) {
    return (
      <div className="min-h-screen bg-[#F4F5FA] text-[#3A3541] dark:bg-[#28243D] dark:text-[#E7E3FC]">
        {isLoginRoute && (
          <div className="no-print fixed right-4 top-4 z-40 flex items-center gap-2">
            <button
              onClick={() => setIsDark((d) => !d)}
              title={isDark ? 'สลับเป็นโหมดสว่าง (Light)' : 'สลับเป็นโหมดมืด (Dark)'}
              className="neat-card inline-flex h-9 w-9 items-center justify-center text-[#3A3541]/75 hover:text-[#2457F5] dark:text-[#FFB400]"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        )}
        {children}
      </div>
    );
  }

  const isStudent = session?.role === 'student';

  const mainLinks = [
    {
      to: '/dashboard',
      label: 'แดชบอร์ด & คลังข้อสอบ',
      icon: LayoutDashboard,
      badge: '54 ชุด',
      badgeColor: 'bg-[#2457F5]/12 text-[#2457F5] dark:bg-[#4E8BFF]/20 dark:text-[#8BB4FF]',
    },
    {
      to: '/dashboard?cat=OFFICIAL',
      label: 'สนามสอบ ทปอ. เต็มฉบับ',
      icon: GraduationCap,
      badge: '12 วิชา',
      badgeColor: 'bg-[#56CA00]/16 text-[#3F9600] dark:text-[#7CE02B]',
    },
    {
      to: '/analytics',
      label: 'วิเคราะห์จุดแข็ง-อ่อน',
      icon: BarChart3,
      badge: 'New',
      badgeColor: 'bg-[#FF4C51] text-white',
    },
  ];

  const practiceLinks = [
    { to: '/drill', label: 'ฝึกแยกบท (Topic Drill)', icon: Target },
    { to: '/mistakes', label: 'คลังข้อผิด & ปักธง', icon: BookmarkCheck },
    { to: '/dashboard?cat=TGAT', label: 'หมวด TGAT (1-3)', icon: BookOpen },
    { to: '/dashboard?cat=TPAT', label: 'หมวด TPAT3 วิศวะ', icon: BookOpen },
    { to: '/dashboard?cat=ALEVEL', label: 'หมวด A-Level วิทย์-ศิลป์', icon: BookOpen },
  ];

  const renderNavLink = (
    item: {
      to: string;
      label: string;
      icon: typeof LayoutDashboard;
      badge?: string;
      badgeColor?: string;
    },
    exact = false
  ) => {
    const Icon = item.icon;
    const targetPath = item.to.split('?')[0];
    const targetQuery = item.to.includes('?') ? item.to.split('?')[1] : '';
    const active = targetQuery
      ? location.pathname === targetPath && location.search === `?${targetQuery}`
      : exact
        ? location.pathname === targetPath && !location.search
        : location.pathname.startsWith(targetPath) && !location.search;

    return (
      <Link
        key={item.to}
        to={item.to}
        className={`group flex items-center justify-between rounded-r-full py-2.5 pl-6 pr-4 text-[13.5px] font-medium transition-all ${
          active
            ? 'neat-gradient -ml-4 pl-8 text-white'
            : '-ml-4 pl-8 text-[#3A3541]/78 hover:bg-[#3A3541]/[0.04] hover:text-[#3A3541] dark:text-[#E7E3FC]/78 dark:hover:bg-[#E7E3FC]/[0.05] dark:hover:text-white'
        }`}
      >
        <span className="flex items-center gap-3 truncate">
          <Icon className="h-[18px] w-[18px] shrink-0" />
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge ? (
          <span
            className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              active ? 'bg-white/25 text-white' : item.badgeColor
            }`}
          >
            {item.badge}
          </span>
        ) : (
          <ChevronRight
            className={`h-3.5 w-3.5 shrink-0 opacity-40 transition-transform group-hover:translate-x-0.5 ${
              active ? 'text-white opacity-90' : ''
            }`}
          />
        )}
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between py-4 pr-4">
      <div className="space-y-5 overflow-y-auto pl-4">
        {/* Brand Logo (NEATLAB Style) */}
        <div className="flex items-center justify-between pl-1 pr-1 pt-1">
          <Link
            to={isStudent ? '/dashboard' : '/'}
            className="flex items-center gap-2.5"
          >
            <span className="neat-gradient flex h-9 w-9 items-center justify-center rounded-xl text-white">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div className="leading-none">
              <span className="block text-[17px] font-extrabold tracking-tight text-[#3A3541] dark:text-[#E7E3FC]">
                TCAS<span className="text-[#2457F5] dark:text-[#4E8BFF]">MASTER</span>
              </span>
              <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-widest text-[#3A3541]/45 dark:text-[#E7E3FC]/45">
                EXAM & ANALYTICS
              </span>
            </div>
          </Link>
          <button
            onClick={() => setDrawerOpen(false)}
            className="rounded-lg p-1 text-[#3A3541]/60 hover:bg-[#3A3541]/5 lg:hidden dark:text-[#E7E3FC]/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Section 1: Main */}
        {isStudent && (
          <div className="space-y-1">
            {mainLinks.map((item) => renderNavLink(item, item.to === '/dashboard'))}
          </div>
        )}

        {/* Section 2: Practice */}
        {isStudent && (
          <div>
            <div className="mb-2 flex items-center gap-2 pl-2">
              <span className="h-px w-3 bg-[#3A3541]/20 dark:bg-[#E7E3FC]/20" />
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#3A3541]/45 dark:text-[#E7E3FC]/40">
                โหมดฝึกทำ & หมวดวิชา
              </span>
              <span className="h-px flex-1 bg-[#3A3541]/12 dark:bg-[#E7E3FC]/12" />
            </div>
            <div className="space-y-0.5">{practiceLinks.map((item) => renderNavLink(item))}</div>
          </div>
        )}

        {/* Section 3: System */}
        <div>
          <div className="mb-2 flex items-center gap-2 pl-2">
            <span className="h-px w-3 bg-[#3A3541]/20 dark:bg-[#E7E3FC]/20" />
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#3A3541]/45 dark:text-[#E7E3FC]/40">
              ระบบจัดการ
            </span>
            <span className="h-px flex-1 bg-[#3A3541]/12 dark:bg-[#E7E3FC]/12" />
          </div>
          <div className="space-y-0.5">
            {renderNavLink({
              to: '/admin',
              label: 'ระบบหลังบ้าน (Admin)',
              icon: ShieldCheck,
            })}
          </div>
        </div>
      </div>

      {/* Bottom User Card */}
      <div className="mt-4 pl-4">
        {session ? (
          <div className="neat-card flex items-center justify-between gap-2 p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2457F5]/14 text-xs font-bold text-[#2457F5] dark:bg-[#4E8BFF]/20 dark:text-[#8BB4FF]">
                {session.displayName.slice(0, 2).toUpperCase()}
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#56CA00] dark:border-[#312D4B]" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-[#3A3541] dark:text-[#E7E3FC]">
                  {session.displayName}
                </div>
                <div className="text-[10.5px] text-[#3A3541]/55 dark:text-[#E7E3FC]/55">
                  ผู้เตรียมสอบ TCAS
                </div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="ออกจากระบบ"
              className="rounded-lg p-1.5 text-[#3A3541]/55 transition-colors hover:bg-[#FF4C51]/12 hover:text-[#FF4C51] dark:text-[#E7E3FC]/55"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Link
            to="/"
            className="neat-btn-primary flex w-full items-center justify-center rounded-xl py-2.5 text-xs font-semibold"
          >
            เข้าสู่ระบบผู้เรียน
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F5FA] text-[#3A3541] dark:bg-[#28243D] dark:text-[#E7E3FC]">
      {/* Desktop Left Sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-[260px] shrink-0 bg-[#F4F5FA] lg:block dark:bg-[#28243D]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#1B172B]/60 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-[264px] bg-[#F4F5FA] shadow-2xl dark:bg-[#28243D]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* NEATLAB Floating Minimal Topbar */}
        <header className="no-print sticky top-0 z-30 bg-[#F4F5FA]/90 px-4 py-3 backdrop-blur-md sm:px-6 dark:bg-[#28243D]/90">
          <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-3">
              <button
                onClick={() => setDrawerOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#3A3541]/75 hover:bg-[#3A3541]/6 lg:hidden dark:text-[#E7E3FC]/80 dark:hover:bg-white/6"
                aria-label="Open Navigation"
              >
                <Menu className="h-5 w-5" />
              </button>

              {isStudent && (
                <form
                  onSubmit={handleSearchSubmit}
                  className="relative hidden max-w-sm flex-1 sm:block"
                >
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#3A3541]/45 dark:text-[#E7E3FC]/45" />
                  <input
                    type="text"
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    placeholder="ค้นหาวิชา, บทเรียน, ข้อสอบ TCAS..."
                    className="w-full rounded-xl border border-transparent bg-white/75 py-2 pl-9 pr-3 text-xs text-[#3A3541] shadow-xs outline-none transition-all placeholder:text-[#3A3541]/45 focus:border-[#2457F5]/40 focus:bg-white dark:bg-[#312D4B]/80 dark:text-[#E7E3FC] dark:placeholder:text-[#E7E3FC]/40 dark:focus:bg-[#312D4B]"
                  />
                </form>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsDark((d) => !d)}
                title={isDark ? 'สลับเป็นโหมดสว่าง (Light ☀️)' : 'สลับเป็นโหมดมืด (Dark 🌑)'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#3A3541]/75 transition-colors hover:bg-[#3A3541]/6 dark:text-[#FFB400] dark:hover:bg-white/6"
              >
                {isDark ? <Sun className="h-[19px] w-[19px]" /> : <Moon className="h-[19px] w-[19px]" />}
              </button>

              {isStudent && (
                <Link
                  to="/mistakes"
                  title="คลังข้อที่เคยผิด & แจ้งเตือนจุดอ่อน"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-[#3A3541]/75 transition-colors hover:bg-[#3A3541]/6 dark:text-[#E7E3FC]/80 dark:hover:bg-white/6"
                >
                  <Bell className="h-[19px] w-[19px]" />
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#FF4C51]" />
                </Link>
              )}

              {session && (
                <Link
                  to="/analytics"
                  className="ml-1 flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 transition-colors hover:bg-[#3A3541]/5 dark:hover:bg-white/5"
                >
                  <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#4E8BFF] to-[#2457F5] text-xs font-bold text-white shadow-xs">
                    {session.displayName.slice(0, 2).toUpperCase()}
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#F4F5FA] bg-[#56CA00] dark:border-[#28243D]" />
                  </div>
                  <span className="hidden text-xs font-semibold text-[#3A3541] sm:inline dark:text-[#E7E3FC]">
                    {session.displayName}
                  </span>
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pb-10 pt-1 sm:px-6">
          {children}
        </main>

        {/* NEATLAB Clean Footer */}
        <footer className="no-print mx-auto flex w-full max-w-[1360px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-[#3A3541]/50 sm:px-6 dark:text-[#E7E3FC]/45">
          <span>© 2026 TCAS Master · แพลตฟอร์มฝึกข้อสอบและวิเคราะห์จุดแข็ง-จุดอ่อน</span>
          <div className="flex items-center gap-4">
            <Link to="/dashboard" className="hover:text-[#2457F5] dark:hover:text-[#4E8BFF]">
              คลังข้อสอบ
            </Link>
            <Link to="/analytics" className="hover:text-[#2457F5] dark:hover:text-[#4E8BFF]">
              วิเคราะห์จุดอ่อน
            </Link>
            <Link to="/drill" className="hover:text-[#2457F5] dark:hover:text-[#4E8BFF]">
              ฝึกแยกบท
            </Link>
            <Link to="/admin" className="hover:text-[#2457F5] dark:hover:text-[#4E8BFF]">
              Admin
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
