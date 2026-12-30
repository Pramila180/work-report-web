import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  ArrowRightOnRectangleIcon, Bars3Icon, XMarkIcon,
  UsersIcon, ChartBarIcon, CalendarDaysIcon,
  PencilSquareIcon, ChatBubbleLeftRightIcon, ArrowDownTrayIcon,
} from '@heroicons/react/24/outline';
import { WRLogo } from '../pages/Login';

const adminNav = [
  { to: '/admin/dashboard', label: 'Dashboard',  icon: ChartBarIcon },
  { to: '/admin/reports',   label: 'All Reports', icon: ChatBubbleLeftRightIcon },
  { to: '/admin/users',     label: 'Employees',   icon: UsersIcon },
];
const userNav = [
  { to: '/user/team',       label: 'Team Feed',   icon: ChatBubbleLeftRightIcon },
  { to: '/user/my-reports', label: 'My Reports',  icon: CalendarDaysIcon },
];

/* ── Install banner — fixed top, appears on all pages ─────────────────── */
function InstallBanner() {
  const [prompt,    setPrompt]    = useState(null);
  const [visible,   setVisible]   = useState(false);
  const [dismissed, setDismissed] = useState(
    () => sessionStorage.getItem('pwa-dismissed') === '1'
  );

  useEffect(() => {
    if (dismissed) return;
    const capture = (e) => { e.preventDefault(); setPrompt(e); setVisible(true); };
    const onReady = (e) => { setPrompt(e.detail); setVisible(true); };
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('pwaready', onReady);
    if (window.__pwaInstallPrompt && !dismissed) {
      setPrompt(window.__pwaInstallPrompt);
      setVisible(true);
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('pwaready', onReady);
    };
  }, [dismissed]);

  const install = async () => {
    if (!prompt) return;
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') dismiss();
  };

  const dismiss = () => {
    setVisible(false);
    sessionStorage.setItem('pwa-dismissed', '1');
    setDismissed(true);
  };

  if (!visible || dismissed) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-brand-700 text-white
                    flex items-center justify-between gap-3 px-4 py-2.5 shadow-lg">
      <div className="flex items-center gap-2.5 min-w-0">
        <svg width="28" height="28" viewBox="0 0 500 500" className="flex-shrink-0">
          <rect width="500" height="500" rx="8" fill="white" fillOpacity="0.2"/>
          <polygon points="30,80 75,80 118,290 100,290"   fill="white"/>
          <polygon points="75,80 155,80 143,145 100,145"  fill="white"/>
          <polygon points="163,145 175,80 220,80 198,290 175,290" fill="white"/>
          <polygon points="198,290 220,80 255,80 232,290" fill="white"/>
          <rect x="275" y="80" width="40" height="210" rx="2" fill="white"/>
          <path d="M315,80 Q428,80 428,155 Q428,228 315,233 Z" fill="white"/>
          <path d="M315,100 Q400,104 400,155 Q400,208 315,213 Z" fill="white" fillOpacity="0.15"/>
          <polygon points="315,222 355,222 420,300 376,300" fill="white"/>
        </svg>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight">Install Work Report App</p>
          <p className="text-xs text-blue-200 leading-tight truncate">
            Add to home screen for quick access
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button onClick={install}
          className="flex items-center gap-1.5 bg-white text-brand-700 px-3 py-1.5
                     rounded-lg text-xs font-bold hover:bg-blue-50 transition-colors">
          <ArrowDownTrayIcon className="w-3.5 h-3.5"/>
          Install
        </button>
        <button onClick={dismiss}
          className="p-1 rounded-lg hover:bg-brand-600 transition-colors">
          <XMarkIcon className="w-4 h-4"/>
        </button>
      </div>
    </div>
  );
}

/* ── Layout ──────────────────────────────────────────────────────────────── */
export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const location  = useLocation();
  const navigate  = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const nav        = user?.role === 'admin' ? adminNav : userNav;
  const isEmployee = user?.role === 'user';
  const isReport   = location.pathname === '/user/report';

  const handleLogout = () => { logout(); navigate('/login'); };

  const NavItem = ({ to, label, icon: Icon }) => {
    const active = location.pathname === to;
    return (
      <Link to={to} onClick={() => setSidebarOpen(false)}
        className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium
          transition-colors ${active
            ? 'bg-brand-700 text-white shadow-sm'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}`}>
        <Icon className="w-5 h-5 flex-shrink-0"/>
        {label}
      </Link>
    );
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">

      {/* ── Logo ── */}
      <div className="px-4 py-4 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          {/* Logo box — light bg to match the brand */}
          <div className="rounded-xl overflow-hidden flex-shrink-0"
               style={{ background: '#e8e6e1' }}>
            <WRLogo size={40} light={false} />
          </div>
          <div>
            <p className="font-bold text-gray-900 text-sm leading-tight">Work Report</p>
            <p className="text-xs text-gray-400">Portal</p>
          </div>
        </div>
      </div>

      {/* ── Identity ── */}
      <div className="px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-brand-100 rounded-full flex items-center justify-center">
            <span className="text-brand-700 text-xs font-bold">
              {user?.name?.[0]?.toUpperCase()}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate">{user?.name}</p>
            <span className={`text-xs px-1.5 py-0.5 rounded font-medium
              ${user?.role === 'admin'
                ? 'bg-purple-100 text-purple-700'
                : 'bg-green-100 text-green-700'}`}>
              {user?.role === 'admin' ? 'ADMIN' : 'EMPLOYEE'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Nav ── */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {nav.map(item => <NavItem key={item.to} {...item}/>)}
      </nav>

      {/* ── Logout ── */}
      <div className="px-3 py-4 border-t border-gray-100">
        <button onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium
                     text-red-500 hover:bg-red-50 w-full transition-colors">
          <ArrowRightOnRectangleIcon className="w-5 h-5"/>
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Install banner — fixed at very top, all pages */}
      <InstallBanner />

      <div className="flex h-screen bg-gray-50">

        {/* Desktop sidebar */}
        <aside className="hidden md:flex md:flex-col w-60 bg-white border-r border-gray-100
                          flex-shrink-0">
          <SidebarContent />
        </aside>

        {/* Mobile sidebar drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div className="absolute inset-0 bg-black/40"
                 onClick={() => setSidebarOpen(false)}/>
            <aside className="relative w-60 h-full bg-white shadow-xl">
              <button className="absolute top-4 right-4 p-1 rounded-lg hover:bg-gray-100"
                onClick={() => setSidebarOpen(false)}>
                <XMarkIcon className="w-5 h-5"/>
              </button>
              <SidebarContent />
            </aside>
          </div>
        )}

        {/* Main area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

          {/* Top bar */}
          <header className="bg-white border-b border-gray-100 px-4 py-3
                             flex items-center gap-3 flex-shrink-0">
            <button className="md:hidden p-1.5 rounded-lg hover:bg-gray-100"
              onClick={() => setSidebarOpen(true)}>
              <Bars3Icon className="w-5 h-5"/>
            </button>

            {/* Mobile: logo in top bar */}
            <div className="flex items-center gap-2 md:hidden">
              <div className="rounded-lg overflow-hidden" style={{ background: '#e8e6e1' }}>
                <WRLogo size={30} light={false} />
              </div>
              <span className="text-sm font-bold text-gray-800">Work Report</span>
            </div>

            <div className="flex-1"/>

            <span className="text-sm text-gray-400 hidden sm:block">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
              })}
            </span>
          </header>

          {/* Page content */}
          <main className="flex-1 overflow-hidden p-3 md:p-5 relative flex flex-col min-h-0">
            {children}

            {/* Floating compose button */}
            {isEmployee && !isReport && (
              <Link to="/user/report" title="Submit today's report"
                className="fixed bottom-6 right-6 w-14 h-14 bg-brand-700 hover:bg-brand-800
                           text-white rounded-full shadow-xl flex items-center justify-center
                           transition-all hover:scale-110 active:scale-95 z-40">
                <PencilSquareIcon className="w-6 h-6"/>
              </Link>
            )}
          </main>
        </div>
      </div>
    </>
  );
}
