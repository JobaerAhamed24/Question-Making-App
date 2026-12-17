import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Home,
  LogIn,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSiteLang, useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { BREADCRUMB_LABELS_BN } from '../../lib/bn';
import { isSupabaseConfigured } from '../../lib/supabaseClient';

const BREADCRUMB_LABELS_EN: Record<string, string> = {
  dashboard: 'Dashboard',
  classes: 'My Classes',
  questions: 'Question Bank',
  favorites: 'Favorites',
  saved: 'Saved',
  papers: 'My Papers',
  new: 'New',
  preview: 'Preview',
  editor: 'Editor',
  subscription: 'Subscription',
  payments: 'Payments',
  downloads: 'Downloads',
  profile: 'Profile',
  admin: 'Admin',
  academic: 'Curriculum & Subjects',
  admission: 'Admission Prep',
  'built-in-papers': 'Built-In Papers',
  learning: 'Learning Hub',
  'kids-games': 'Kids Games',
  plans: 'Subscription Plans',
  subscribers: 'Subscribers',
  users: 'Users',
  website: 'Website Content',
  logs: 'Activity Logs',
  settings: 'UI Theme & Settings',
  curriculum: 'Curriculum',
  slides: 'Slide Maker',
  exams: 'Live Exams',
  leaderboard: 'Leaderboard',
};

export interface SidebarNavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
  group?: string;
}

function DashboardCrest() {
  return (
    <svg width="24" height="24" viewBox="0 0 36 36" fill="none" aria-hidden="true" className="h-6 w-6 shrink-0">
      <rect
        x="2.5"
        y="2.5"
        width="31"
        height="31"
        rx="8"
        fill="#0B1A33"
        stroke="var(--theme-accent)"
        strokeWidth="2"
      />
      <path d="M12.5 11.5H23.5V15H19.75V24.5H16.25V15H12.5V11.5Z" fill="var(--theme-accent)" />
    </svg>
  );
}

export function DashboardLayout({
  portalLabel,
  navItems,
  homePath,
  variant = 'admin',
}: {
  portalLabel: string;
  navItems: SidebarNavItem[];
  homePath: string;
  variant?: 'student' | 'admin';
}) {
  const { user, logout, enterQuickAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { isEn, setSiteLang } = useSiteLang();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [enteringAdmin, setEnteringAdmin] = useState(false);

  const isStudentTheme = variant === 'student';
  const isAdminArea = location.pathname.startsWith('/admin');

  const handleLogout = async () => {
    await logout();
    pushToast({
      title: isEn ? 'Signed out successfully' : 'লগআউট সম্পন্ন হয়েছে',
      description: isEn ? 'Your session has been closed.' : 'আপনার সেশন সফলভাবে বন্ধ হয়েছে।',
      variant: 'info',
    });
    navigate('/login');
  };

  const handleAdminSwitch = async () => {
    if (isAdminArea) {
      navigate('/academic');
      return;
    }
    if (user?.role === 'admin') {
      navigate('/admin');
      return;
    }
    if (isSupabaseConfigured) {
      navigate('/login');
      return;
    }
    if (enteringAdmin) return;
    setEnteringAdmin(true);
    try {
      await enterQuickAdmin();
      navigate('/admin');
    } finally {
      setEnteringAdmin(false);
    }
  };

  const segments = location.pathname.split('/').filter(Boolean);
  const breadcrumbSegments =
    segments[0] === 'dashboard' || segments[0] === 'admin' ? segments.slice(1) : segments;

  const groupedItems = navItems.reduce<Array<{ group: string; items: SidebarNavItem[] }>>((acc, item) => {
    const groupName = item.group || (isEn ? 'Navigation' : 'নেভিগেশন');
    const existing = acc.find((g) => g.group === groupName);
    if (existing) {
      existing.items.push(item);
    } else {
      acc.push({ group: groupName, items: [item] });
    }
    return acc;
  }, []);

  const displayName = user?.fullName || (isEn ? 'Student / Guest' : 'শিক্ষার্থী / অতিথি');
  const userInitial = displayName.trim().charAt(0).toUpperCase();

  const renderNavContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-[#D4A853]/20 px-4 py-3.5 shrink-0">
        {(!collapsed || isMobile) && (
          <Link
            to="/"
            className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight gold-text-gradient whitespace-nowrap"
          >
            <DashboardCrest />
            <span>{isEn ? 'PrashnoGhor' : 'প্রশ্নঘর'}</span>
          </Link>
        )}
        {!isMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'সাইডবার বড় করুন' : 'সাইডবার ছোট করুন'}
            className="rounded-lg border border-[#D4A853]/25 bg-[#121620] p-1.5 text-[#EAC779] hover:border-[#EAC779] transition-colors cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="সাইডবার বন্ধ করুন"
            className="rounded-lg border border-[#D4A853]/25 p-1.5 text-[#EAC779] hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Persistent Portal & User Identity Block (শিক্ষার্থী পোর্টাল / Administrator) */}
      {(!collapsed || isMobile) && (
        <div className="border-b border-[#D4A853]/15 bg-[#0D1017] px-4 py-3 shrink-0">
          <p className="text-xs font-semibold tracking-wide text-[#D4A853]">{portalLabel}</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-[#F5EFE2]">{displayName}</p>
        </div>
      )}

      {/* Grouped Navigation */}
      <nav aria-label={`${portalLabel} নেভিগেশন`} className="flex-1 overflow-y-auto px-2.5 py-3.5 space-y-4">
        {groupedItems.map((grp) => (
          <div key={grp.group}>
            {(!collapsed || isMobile) && groupedItems.length > 1 && (
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-[#8C95A4]">
                {grp.group}
              </p>
            )}
            <ul className="space-y-1">
              {grp.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => isMobile && setMobileOpen(false)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all whitespace-nowrap border ${
                        isActive
                          ? 'border-[#D4A853]/45 bg-[#D4A853]/15 text-[#EAC779] font-semibold shadow-sm'
                          : 'border-transparent text-[#B8C0CE] hover:bg-white/5 hover:text-[#F5EFE2]'
                      } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`
                    }
                  >
                    <span className="shrink-0">{item.icon}</span>
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#D4A853]/20 p-3 space-y-2 bg-[#07090D] shrink-0">
        {isMobile && (
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex w-full items-center gap-2 rounded-lg border border-[#D4A853]/25 bg-[#12161F] px-3 py-2 text-sm font-medium text-[#EAC779] hover:border-[#EAC779] transition-colors"
          >
            <Home className="h-4 w-4 shrink-0" />
            <span>{isEn ? 'Main Website' : 'মূল ওয়েবসাইট'}</span>
          </Link>
        )}
        {user ? (
          <button
            type="button"
            onClick={handleLogout}
            className={`flex w-full items-center gap-2 rounded-lg border border-rose-500/25 bg-rose-950/30 px-3 py-2 text-sm font-medium text-rose-300 hover:bg-rose-950/60 hover:text-rose-200 transition-colors cursor-pointer ${
              collapsed && !isMobile ? 'justify-center' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {(!collapsed || isMobile) && <span>{isEn ? 'Sign Out' : 'লগআউট'}</span>}
          </button>
        ) : (
          <Link
            to="/login"
            onClick={() => isMobile && setMobileOpen(false)}
            className={`flex w-full items-center gap-2 rounded-lg gold-btn px-3 py-2 text-sm font-bold transition-colors ${
              collapsed && !isMobile ? 'justify-center' : ''
            }`}
          >
            <LogIn className="h-4 w-4 shrink-0" />
            {(!collapsed || isMobile) && <span>{isEn ? 'Sign In' : 'লগইন করুন'}</span>}
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex font-bangla bg-[#07090C] text-[#F3EEE3] overflow-x-hidden">
      {/* Persistent Sticky Desktop Left Sidebar */}
      <aside
        className={`dashboard-sidebar hidden lg:flex lg:sticky lg:top-0 lg:h-screen flex-col shrink-0 bg-[#090C11] text-[#F3EEE3] border-r border-[#D4A853]/25 transition-all duration-150 no-print ${
          collapsed ? 'w-[64px]' : 'w-[228px]'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="dashboard-sidebar relative z-10 w-72 max-w-[85vw] h-full flex flex-col bg-[#090C11] text-[#F3EEE3] border-r border-[#D4A853]/30">
            {renderNavContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 sm:gap-4 border-b border-[#D4A853]/20 bg-[#0A0D12]/95 backdrop-blur-md px-3 py-2.5 sm:px-6 no-print">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="মেনু খুলুন"
              className="lg:hidden shrink-0 rounded-lg border border-[#D4A853]/30 bg-[#12161F] p-2 text-[#EAC779] hover:border-[#EAC779] cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <nav aria-label="ব্রেডক্রাম্ব" className="flex min-w-0 items-center gap-1 sm:gap-1.5 text-xs sm:text-sm">
              <Link
                to={user ? homePath : '/academic'}
                className="font-semibold text-[#D4A853] hover:text-[#EAC779] truncate max-w-[130px] sm:max-w-none"
              >
                {portalLabel}
              </Link>
              {breadcrumbSegments
                .filter((seg) => !/^(paper|q|ex|att)-[a-z0-9-]+$/i.test(seg))
                .map((seg, idx) => (
                  <React.Fragment key={`${seg}-${idx}`}>
                    <ChevronRight className="h-3.5 w-3.5 text-[#6E7787] shrink-0" />
                    <span className="truncate font-medium text-[#F3EEE3]">
                      {(isEn ? BREADCRUMB_LABELS_EN[seg] : BREADCRUMB_LABELS_BN[seg]) || seg.replace(/-/g, ' ')}
                    </span>
                  </React.Fragment>
                ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              role="group"
              aria-label={isEn ? 'Language & Font Version' : 'বাংলা ও ইংলিশ ভার্সন'}
              className="inline-flex items-center rounded-lg border border-[#D4A853]/30 bg-[#12161F] p-0.5 text-[11px] font-bold shrink-0"
            >
              <button
                type="button"
                onClick={() => setSiteLang('bn')}
                className={`rounded-md px-2 py-1 transition-colors cursor-pointer whitespace-nowrap ${
                  !isEn ? 'gold-btn' : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setSiteLang('en')}
                className={`rounded-md px-2 py-1 transition-colors cursor-pointer whitespace-nowrap ${
                  isEn ? 'gold-btn' : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'light'
                  ? isEn
                    ? 'Enable Dark Mode'
                    : 'ডার্ক মোড চালু করুন'
                  : isEn
                    ? 'Enable Light Mode'
                    : 'লাইট মোড চালু করুন'
              }
              className="inline-flex items-center justify-center rounded-lg border border-[#D4A853]/35 bg-[#12161F] p-1.5 text-[#EAC779] hover:border-[#EAC779] transition-colors cursor-pointer min-h-[34px] min-w-[34px]"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <Link
              to="/"
              className="hidden sm:inline-block text-sm font-medium text-[#B8C0CE] hover:text-[#EAC779] transition-colors whitespace-nowrap"
            >
              {isEn ? 'Main Website' : 'মূল ওয়েবসাইট'}
            </Link>
            {/* Desktop Admin Switch */}
            <button
              type="button"
              onClick={handleAdminSwitch}
              disabled={enteringAdmin}
              className={`${
                isAdminArea ? 'inline-flex' : 'hidden lg:inline-flex'
              } items-center gap-1.5 rounded-lg border border-[#D4A853]/35 bg-[#12161F] px-3 py-1.5 text-sm font-medium text-[#EAC779] hover:border-[#EAC779] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isAdminArea
                  ? isEn
                    ? 'Student Portal'
                    : 'শিক্ষার্থী পোর্টাল'
                  : enteringAdmin
                    ? isEn
                      ? 'Opening...'
                      : 'প্রবেশ হচ্ছে...'
                    : isEn
                      ? 'Admin Panel'
                      : 'অ্যাডমিন প্যানেল'}
              </span>
            </button>
            <Link
              to={
                !user
                  ? '/login'
                  : isAdminArea
                  ? '/admin/settings'
                  : '/dashboard/profile'
              }
              title={displayName}
              aria-label={`প্রোফাইল — ${displayName}`}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border text-sm font-bold transition-colors shrink-0 ${
                isStudentTheme
                  ? 'border-[#D4A853]/45 bg-[#1D170B] text-[#EAC779] hover:border-[#EAC779]'
                  : 'border-[#D4A853]/60 bg-[#D4A853] text-[#090B0E] hover:brightness-110'
              }`}
            >
              {userInitial}
            </Link>
          </div>
        </header>

        <main
          className={`flex-1 ${
            location.pathname.endsWith('/slides') ? 'p-1 sm:p-1.5' : 'p-3 sm:p-5 lg:p-6'
          }`}
        >
          <div className={location.pathname.endsWith('/slides') ? 'w-full' : 'mx-auto max-w-[1440px]'}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
