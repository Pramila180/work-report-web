import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  DocumentTextIcon, ArrowRightOnRectangleIcon,
  Bars3Icon, XMarkIcon, UsersIcon, ChartBarIcon,
  CalendarDaysIcon, PencilSquareIcon, ChatBubbleLeftRightIcon,
} from '@heroicons/react/24/outline';

const adminNav = [
  { to: '/admin/dashboard', label: 'Dashboard',  icon: ChartBarIcon },
  { to: '/admin/reports',   label: 'All Reports', icon: ChatBubbleLeftRightIcon },
  { to: '/admin/users',     label: 'Employees',   icon: UsersIcon },
];

// Employee nav — Team feed is the main home
const userNav = [
  { to: '/user/team',       label: 'Team Feed',   icon: ChatBubbleLeftRightIcon },
  { to: '/user/my-reports', label: 'My Reports',  icon: CalendarDaysIcon },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const location  = useLocation();
  const navigate  = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const nav       = user?.role === 'admin' ? adminNav : userNav;
  const isEmployee = user?.role === 'user';
  const isReport  = location.pathname === '/user/report';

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
      <div className="px-4 py-5 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-brand-700 rounded-xl flex items-center justify-center">
            <DocumentTextIcon className="w-4 h-4 text-white" />
          </div>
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
            <button className="absolute top-4 right-4 p-1 rounded-lg hover:bg-gray-100" onClick={() => setSidebarOpen(false)}>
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
          <button className="md:hidden p-1.5 rounded-lg hover:bg-gray-100" onClick={() => setSidebarOpen(true)}>
            <Bars3Icon className="w-5 h-5" />
          </button>
          <div className="flex-1" />
          <span className="text-sm text-gray-400 hidden sm:block">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-hidden p-3 md:p-5 relative flex flex-col min-h-0">
          {children}

          {/* Floating compose button — employees only, not on the report page itself */}
          {isEmployee && !isReport && (
            <Link to="/user/report" title="Submit today's report"
              className="fixed bottom-6 right-6 w-14 h-14 bg-brand-700 hover:bg-brand-800 text-white rounded-full shadow-xl flex items-center justify-center transition-all hover:scale-110 active:scale-95 z-40">
              <PencilSquareIcon className="w-6 h-6" />
            </Link>
          )}
        </main>
      </div>
    </div>
  );
}
