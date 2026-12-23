import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  ClipboardCheck,
  Cpu,
  FileText,
  Flame,
  HelpCircle,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  Sprout,
  X,
} from 'lucide-react';
import { api, clearStoredSession, getStoredSession, setUnauthorizedHandler } from './api';
import { GuideModal } from './components/GuideModal';
import Login from './pages/Login';
import type { AuthSession, AuthUser } from './types';

type TabId = 'ringkasan' | 'lahan' | 'kompos' | 'catatan' | 'laporan' | 'efisiensi';

const TABS: {
  id: TabId;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'ringkasan', label: 'Ringkasan', subtitle: 'Kondisi kebun hari ini', icon: LayoutGrid },
  { id: 'lahan', label: 'Lahan & Tanaman', subtitle: 'Detail 8 bedeng & sensor', icon: Sprout },
  { id: 'kompos', label: 'Kompos', subtitle: 'Pupuk organik buatan sendiri', icon: Flame },
  { id: 'catatan', label: 'Catatan Kebun', subtitle: 'Cek bahan organik SNI', icon: ClipboardCheck },
  { id: 'laporan', label: 'Laporan', subtitle: 'Dampak alam & cetak PDF', icon: FileText },
  { id: 'efisiensi', label: 'Hemat Energi', subtitle: 'Bukti AI ringan tanpa GPU', icon: Cpu },
];

const Ringkasan = lazy(() => import('./pages/Ringkasan'));
const Lahan = lazy(() => import('./pages/Lahan'));
const Kompos = lazy(() => import('./pages/Kompos'));
const Catatan = lazy(() => import('./pages/Catatan'));
const Laporan = lazy(() => import('./pages/Laporan'));
const Efisiensi = lazy(() => import('./pages/Efisiensi'));

function readHashTab(): TabId {
  const h = window.location.hash.replace('#', '').trim() as TabId;
  return TABS.some((t) => t.id === h) ? h : 'ringkasan';
}

function OrganiQMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1D3525" />
      <path
        d="M16 24 V14 M16 15 C11 15 9 11 10 8 C13.5 8 16 10.5 16 15 Z M16 17.5 C21 17.5 23 13.5 22 10.5 C18.5 10.5 16 13 16 17.5 Z"
        fill="#A7C99E"
        stroke="#F6F4EE"
        strokeWidth="1.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<TabId>(readHashTab);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [focusBlockId, setFocusBlockId] = useState<number | null>(null);
  const [badges, setBadges] = useState<{
    tasks: number;
    critical: number;
    readyCompost: string;
  }>({ tasks: 0, critical: 0, readyCompost: '' });

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    const stored = getStoredSession();
    if (!stored) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => {
        clearStoredSession();
        setUser(null);
      })
      .finally(() => setCheckingAuth(false));
    return () => setUnauthorizedHandler(null);
  }, []);

  const refreshBadges = useCallback(async () => {
    if (!getStoredSession()) return;
    try {
      const ov = await api.overview();
      const critical = ov.blocks.filter(
        (b) => b.soil_status === 'Kritis' || b.pest_risk === 'Tinggi' || b.is_anomaly,
      ).length;
      setBadges({
        tasks: ov.tasks.length,
        critical,
        readyCompost: ov.summary.ready_compost_code !== '-' ? ov.summary.ready_compost_code : '',
      });
    } catch {
      // ignore badge fetch errors
    }
  }, []);

  useEffect(() => {
    if (user) refreshBadges();
  }, [user, refreshBadges]);

  useEffect(() => {
    const onHash = () => setTab(readHashTab());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (next: TabId) => {
    setTab(next);
    window.location.hash = next;
    setMobileOpen(false);
  };

  const handleLogin = (session: AuthSession) => {
    setUser(session.user);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore logout network errors
    }
    clearStoredSession();
    setUser(null);
    setMobileOpen(false);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-linen flex items-center justify-center text-xs text-muted">
        Memeriksa sesi…
      </div>
    );
  }

  if (!user) {
    return <Login onSuccess={handleLogin} />;
  }

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-sand border-r border-line">
      {/* Brand */}
      <div className="px-5 py-5 flex items-center justify-between border-b border-line/80">
        <button
          onClick={() => navigate('ringkasan')}
          className="flex items-center gap-2.5 text-left"
        >
          <OrganiQMark className="w-8 h-8 shrink-0" />
          <div>
            <div className="font-serif text-lg font-semibold text-ink leading-none">OrganiQ Vita</div>
            <div className="text-[11px] text-muted mt-1 leading-none">Smart Organic Farming</div>
          </div>
        </button>
        {isMobile && (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface/60"
            aria-label="Tutup menu"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Navigasi utama">
        <div className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted/80">
          Ruang Kerja
        </div>
        {TABS.map(({ id, label, subtitle, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => navigate(id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left transition ${
                active
                  ? 'bg-surface text-ink font-medium border border-line shadow-card'
                  : 'text-muted hover:text-ink hover:bg-surface/50 border border-transparent'
              }`}
            >
              <span className="flex items-start gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${active ? 'text-pine' : 'text-muted'}`} />
                <span className="min-w-0">
                  <span className="block text-sm leading-tight truncate">{label}</span>
                  <span className="block text-[10.5px] font-normal text-muted leading-tight truncate mt-0.5">
                    {subtitle}
                  </span>
                </span>
              </span>
              {id === 'ringkasan' && badges.tasks > 0 && (
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-pine/10 text-pine font-medium shrink-0">
                  {badges.tasks}
                </span>
              )}
              {id === 'lahan' && badges.critical > 0 && (
                <span className="w-2 h-2 rounded-full bg-brick shrink-0" title={`${badges.critical} blok butuh perhatian`} />
              )}
              {id === 'kompos' && badges.readyCompost && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-moss-soft text-moss font-medium shrink-0">
                  {badges.readyCompost}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Farm & User Footer */}
      <div className="p-3.5 border-t border-line/80 space-y-2.5">
        <button
          onClick={() => {
            setGuideOpen(true);
            setMobileOpen(false);
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-pine/25 bg-surface hover:bg-moss-soft/40 text-xs font-medium text-pine transition shadow-card"
        >
          <HelpCircle className="w-4 h-4 shrink-0" />
          <span>Panduan & Kamus</span>
        </button>

        <div className="bg-surface/80 border border-line rounded-lg p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <MapPin className="w-3.5 h-3.5 text-moss shrink-0" />
            <span className="truncate">Kebun Organik Cikole</span>
          </div>
          <p className="text-[11px] text-muted leading-snug">
            Lembang, Bandung Barat · ±1.250 mdpl
          </p>
          <div className="pt-1 flex items-center gap-1.5 text-[11px] text-moss font-medium">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Acuan SNI 6729:2016</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-ink truncate">{user.name}</div>
            <div className="text-[11px] text-muted truncate">{user.role}</div>
          </div>
          <button
            onClick={handleLogout}
            title="Keluar"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-muted hover:text-brick hover:bg-brick-soft/60 rounded-lg border border-transparent hover:border-brick/20 transition shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-linen text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen no-print">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-64 h-full shadow-modal">{renderSidebarContent(true)}</div>
          <div className="flex-1 bg-ink/30" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-sand border-b border-line px-4 py-3 flex items-center justify-between no-print">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded-lg border border-line bg-surface text-ink"
            aria-label="Buka menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2">
            <OrganiQMark className="w-6 h-6" />
            <span className="font-serif text-base font-semibold text-ink">OrganiQ Vita</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setGuideOpen(true)}
              className="p-1.5 rounded-lg border border-line bg-surface text-pine hover:bg-moss-soft/40"
              aria-label="Panduan dan kamus istilah"
              title="Panduan & Kamus"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg border border-line bg-surface text-muted hover:text-brick"
              aria-label="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-[1240px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <Suspense fallback={<div className="py-12 text-xs text-muted">Memuat halaman…</div>}>
            {tab === 'ringkasan' && (
              <Ringkasan
                onMutate={refreshBadges}
                onNavigate={navigate}
                onOpenBlock={(blockId) => {
                  setFocusBlockId(blockId);
                  navigate('lahan');
                }}
                onOpenGuide={() => setGuideOpen(true)}
              />
            )}
            {tab === 'lahan' && (
              <Lahan
                onMutate={refreshBadges}
                initialBlockId={focusBlockId}
                onClearInitialBlock={() => setFocusBlockId(null)}
              />
            )}
            {tab === 'kompos' && <Kompos onMutate={refreshBadges} />}
            {tab === 'catatan' && <Catatan />}
            {tab === 'laporan' && <Laporan />}
            {tab === 'efisiensi' && <Efisiensi />}
          </Suspense>
        </main>
      </div>

      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} onNavigate={navigate} />
    </div>
  );
}
