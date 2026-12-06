import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Clock,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  PlusCircle,
  Sun,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { DashboardView } from './components/DashboardView';
import { KnowledgeMapView } from './components/KnowledgeMapView';
import { LearningHistoryView } from './components/LearningHistoryView';
import { NewSessionView } from './components/NewSessionView';
import { PracticeLabView } from './components/PracticeLabView';
import { ReportsView } from './components/ReportsView';
import { SignInScreen } from './components/SignInScreen';
import {
  DashboardPayload,
  NavSection,
  SessionDetailPayload,
} from './types/teachback';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new_session', label: 'New Session', icon: PlusCircle },
  { id: 'knowledge_map', label: 'Knowledge Map', icon: Network },
  { id: 'practice_lab', label: 'Practice Lab', icon: FlaskConical },
  { id: 'history', label: 'Learning History', icon: Clock },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

function TeachBackWorkspace() {
  const { user, loading: authLoading, signOut, apiFetch } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardPayload>({
    sessions: [],
    concepts: [],
    practiceAttempts: [],
  });
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeSessionData, setActiveSessionData] = useState<SessionDetailPayload | null>(null);
  const [startingDemo, setStartingDemo] = useState(false);
  const [reportSessionId, setReportSessionId] = useState<number | null>(null);
  const [practiceTarget, setPracticeTarget] = useState<{
    sessionId: number;
    conceptName: string;
  } | null>(null);

  const refreshDashboard = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    setDataError(null);
    try {
      const payload = await apiFetch<DashboardPayload>('/api/dashboard');
      setDashboard(payload);
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Unable to load your workspace.');
    } finally {
      setLoadingData(false);
    }
  }, [user, apiFetch]);

  useEffect(() => {
    if (user) {
      refreshDashboard();
    }
  }, [user, refreshDashboard]);

  const handleOpenSession = async (sessionId: number) => {
    try {
      const detail = await apiFetch<SessionDetailPayload>(`/api/sessions/${sessionId}`);
      setActiveSessionData(detail);
      setActiveNav('new_session');
      setMobileMenuOpen(false);
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Failed to open session.');
    }
  };

  const handleStartDemo = async () => {
    setStartingDemo(true);
    setDataError(null);
    try {
      const created = await apiFetch<SessionDetailPayload>('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          topic: 'Convolutional Neural Networks (CNNs)',
          isDemo: true,
          maxTurns: 8,
        }),
      });
      setActiveSessionData(created);
      setActiveNav('new_session');
      await refreshDashboard();
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Unable to initialize CNN Demo Mode.');
    } finally {
      setStartingDemo(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FAFAFC] dark:bg-[#090912] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Loading TeachBack AI…
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-[#FAFAFC] dark:bg-[#090912] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-slate-200 dark:border-[#252642] bg-white dark:bg-[#0F101E] sticky top-0 h-screen">
        <div className="p-5 space-y-7">
          <div>
            <div className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              TeachBack AI
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Don&apos;t just learn it. Teach it. Prove it.
            </p>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    if (item.id === 'new_session' && activeNav !== 'new_session') {
                      // Keep active session if already open; user can switch inside
                    }
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-[#17182E] hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-[#252642] space-y-3">
          <div className="flex items-center justify-between gap-2 px-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {user.displayName || 'Educator'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Light/Dark theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-[#252642] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#17182E] cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-[#17182E] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0F101E] border-r border-slate-200 dark:border-[#252642] flex flex-col justify-between p-5 z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  TeachBack AI
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveNav(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-[#252642] flex items-center justify-between">
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
              <button
                type="button"
                onClick={signOut}
                className="text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-6 border-b border-slate-200 dark:border-[#252642] bg-white/90 dark:bg-[#0F101E]/90 backdrop-blur flex items-center justify-between gap-8">
          {/* Zone 1: Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-[#252642] text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm whitespace-nowrap truncate">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">
                TeachBack AI
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-display font-semibold text-slate-900 dark:text-white">
                {activeNavLabel}
              </span>
            </div>
          </div>

          {/* Zone 2: Active Context Info */}
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
            {activeSessionData ? (
              <button
                type="button"
                onClick={() => setActiveNav('new_session')}
                className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate cursor-pointer"
              >
                Active: {activeSessionData.session.title} ({activeSessionData.session.currentScore}%)
              </button>
            ) : (
              <span>Reverse Learning · Observe → Analyse → Verify</span>
            )}
          </div>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveSessionData(null);
                setActiveNav('new_session');
              }}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              New Session
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-5 sm:px-8 py-7">
          {dataError && (
            <div className="mb-6 p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-sm text-rose-700 dark:text-rose-300 flex items-center justify-between gap-4">
              <span>{dataError}</span>
              <button
                type="button"
                onClick={refreshDashboard}
                className="text-xs font-semibold underline shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {loadingData && dashboard.sessions.length === 0 && activeNav === 'dashboard' ? (
            <div className="space-y-4">
              <div className="h-44 rounded-xl bg-slate-200/60 dark:bg-[#151629] animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-24 rounded-xl bg-slate-200/60 dark:bg-[#151629] animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              {activeNav === 'dashboard' && (
                <DashboardView
                  sessions={dashboard.sessions}
                  concepts={dashboard.concepts}
                  practiceAttempts={dashboard.practiceAttempts}
                  onNavigate={(section) => {
                    if (section === 'new_session') setActiveSessionData(null);
                    setActiveNav(section);
                  }}
                  onOpenSession={handleOpenSession}
                  onStartDemo={handleStartDemo}
                  isStartingDemo={startingDemo}
                />
              )}

              {activeNav === 'new_session' && (
                <NewSessionView
                  activeSessionData={activeSessionData}
                  onSessionCreated={(data) => setActiveSessionData(data)}
                  onSessionUpdated={(data) => setActiveSessionData(data)}
                  onClearActiveSession={() => setActiveSessionData(null)}
                  onNavigate={setActiveNav}
                  onRefreshDashboard={refreshDashboard}
                />
              )}

              {activeNav === 'knowledge_map' && (
                <KnowledgeMapView
                  sessions={dashboard.sessions}
                  activeSessionData={activeSessionData}
                  onOpenSession={handleOpenSession}
                  onNavigate={setActiveNav}
                  onLaunchPracticeForConcept={(sessionId, conceptName) => {
                    setPracticeTarget({ sessionId, conceptName });
                    setActiveNav('practice_lab');
                  }}
                />
              )}

              {activeNav === 'practice_lab' && (
                <PracticeLabView
                  sessions={dashboard.sessions}
                  concepts={dashboard.concepts}
                  practiceAttempts={dashboard.practiceAttempts}
                  initialSessionId={practiceTarget?.sessionId}
                  initialConceptName={practiceTarget?.conceptName}
                  onRefreshDashboard={refreshDashboard}
                />
              )}

              {activeNav === 'history' && (
                <LearningHistoryView
                  sessions={dashboard.sessions}
                  onOpenSession={handleOpenSession}
                  onViewReport={(sessionId) => {
                    setReportSessionId(sessionId);
                    setActiveNav('reports');
                  }}
                  onNavigate={setActiveNav}
                  onRefreshDashboard={refreshDashboard}
                />
              )}

              {activeNav === 'reports' && (
                <ReportsView
                  sessions={dashboard.sessions}
                  initialSessionId={reportSessionId ?? activeSessionData?.session.id}
                  onNavigate={setActiveNav}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TeachBackWorkspace />
      </AuthProvider>
    </ThemeProvider>
  );
}
