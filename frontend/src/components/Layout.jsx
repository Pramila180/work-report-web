import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  ArrowRightOnRectangleIcon,
  Bars3Icon, XMarkIcon, UsersIcon, ChartBarIcon,
  CalendarDaysIcon, PencilSquareIcon, ChatBubbleLeftRightIcon,
  ArrowDownTrayIcon,
} from '@heroicons/react/24/outline';

const adminNav = [
  { to: '/admin/dashboard', label: 'Dashboard',  icon: ChartBarIcon },
  { to: '/admin/reports',   label: 'All Reports', icon: ChatBubbleLeftRightIcon },
  { to: '/admin/users',     label: 'Employees',   icon: UsersIcon },
];

const userNav = [
  { to: '/user/team',       label: 'Team Feed',  icon: ChatBubbleLeftRightIcon },
  { to: '/user/my-reports', label: 'My Reports', icon: CalendarDaysIcon },
];

/* ── WR Logo SVG inline ─────────────────────────────────────────────────── */
function WRLogo({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
      <rect width="512" height="512" rx="96" fill="#1e40af"/>
      <polygon points="72,100 112,100 160,320 148,320" fill="white"/>
      <polygon points="112,100 200,100 160,320 148,320 108,320" fill="white"/>
      <polygon points="156,100 200,100 248,320 236,320" fill="white"/>
      <polygon points="200,100 240,100 288,320 248,320" fill="white"/>
      <rect x="60" y="230" width="392" height="52" fill="#1e40af"/>
      <text x="256" y="267" fontFamily="Georgia, serif" fontSize="38" fontWeight="400"
            fill="white" textAnchor="middle" letterSpacing="10">WORK REPORT</text>
      <rect x="296" y="100" width="38" height="220" rx="4" fill="white"/>
      <path d="M334,100 Q440,100 440,175 Q440,245 334,250 Z" fill="white"/>
      <path d="M334,115 Q420,120 420,175 Q420,230 334,235 Z" fill="#1e40af"/>
      <polygon points="350,240 390,240 445,320 405,320" fill="white"/>
    </svg>
  );
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const location   = useLocation();
  const navigate   = useNavigate();
  const [sidebarOpen,   setSidebarOpen]   = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstall,   setShowInstall]   = useState(false);

  /* Capture PWA install prompt */
  useEffect(() => {
    const handler = (e) => { e.preventDefault(); setInstallPrompt(e); setShowInstall(true); };
    window.addEventListener('beforeinstallprompt', handler);
    // Also check if already captured from index.js
    if (window.__pwaInstallPrompt) { setInstallPrompt(window.__pwaInstallPrompt); setShowInstall(true); }
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') { setShowInstall(false); setInstallPrompt(null); }
  };

  const nav        = user?.role === 'admin' ? adminNav : userNav;
  const isEmployee = user?.role === 'user';
  const isReport   = location.pathname === '/user/report';

  const handleLogout = () => { logout(); navigate('/login'); };

  const NavItem = ({ to, label, icon: Icon }) => {
    const active = location.pathname === to;
    return (
      <Link to={to} onClick={() => setSidebarOpen(false)}
        className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors
          ${active ? 'bg-brand-700 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}`}>
        <Icon className="w-5 h-5 flex-shrink-0" />
        {label}
      </Link>
    );
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-4 py-4 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <WRLogo size={36} />
          <div>
            <p className="font-bold text-gray-900 text-sm leading-tight">Work Report</p>
            <p className="text-xs text-gray-400">Portal</p>
          </div>
        </div>
      </div>

      {/* Identity */}
      <div className="px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-brand-100 rounded-full flex items-center justify-center">
            <span className="text-brand-700 text-xs font-bold">{user?.name?.[0]?.toUpperCase()}</span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate">{user?.name}</p>
            <span className={`text-xs px-1.5 py-0.5 rounded font-medium
              ${user?.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-green-100 text-green-700'}`}>
              {user?.role === 'admin' ? 'ADMIN' : 'EMPLOYEE'}
            </span>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {nav.map(item => <NavItem key={item.to} {...item} />)}
      </nav>

      {/* Install App button */}
      {showInstall && (
        <div className="px-3 pb-2">
          <button onClick={handleInstall}
            className="flex items-center gap-2 w-full px-4 py-2.5 rounded-xl text-sm font-medium
                       bg-brand-50 text-brand-700 hover:bg-brand-100 transition-colors border border-brand-200">
            <ArrowDownTrayIcon className="w-4 h-4" />
            Install App
          </button>
        </div>
      )}

      {/* Logout */}
      <div className="px-3 py-4 border-t border-gray-100">
        <button onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 w-full transition-colors">
          <ArrowRightOnRectangleIcon className="w-5 h-5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:flex-col w-60 bg-white border-r border-gray-100 flex-shrink-0">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-60 h-full bg-white shadow-xl">
            <button className="absolute top-4 right-4 p-1 rounded-lg hover:bg-gray-100"
              onClick={() => setSidebarOpen(false)}>
              <XMarkIcon className="w-5 h-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-100 px-4 py-3 flex items-center gap-3 flex-shrink-0">
          <button className="md:hidden p-1.5 rounded-lg hover:bg-gray-100"
            onClick={() => setSidebarOpen(true)}>
            <Bars3Icon className="w-5 h-5" />
          </button>
          {/* Mobile logo */}
          <div className="flex items-center gap-2 md:hidden">
            <WRLogo size={28} />
            <span className="text-sm font-bold text-gray-800">Work Report</span>
          </div>
          <div className="flex-1" />
          {/* Install button in top bar on mobile */}
          {showInstall && (
            <button onClick={handleInstall}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-700 text-white rounded-xl text-xs font-semibold
                         hover:bg-brand-800 transition-colors md:hidden">
              <ArrowDownTrayIcon className="w-3.5 h-3.5" />
              Install
            </button>
          )}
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
              className="fixed bottom-6 right-6 w-14 h-14 bg-brand-700 hover:bg-brand-800 text-white
                         rounded-full shadow-xl flex items-center justify-center transition-all
                         hover:scale-110 active:scale-95 z-40">
              <PencilSquareIcon className="w-6 h-6" />
            </Link>
          )}
        </main>
      </div>
    </div>
  );
}
