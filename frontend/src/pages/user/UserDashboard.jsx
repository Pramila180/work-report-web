import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import { getWeekRange, formatMinutes } from '../../utils/helpers';
import {
  ClockIcon, CalendarDaysIcon, CheckCircleIcon,
  HomeIcon, BuildingOfficeIcon, PencilSquareIcon,
  ArrowRightIcon, GiftIcon,
} from '@heroicons/react/24/outline';

const STATUS_STYLE = {
  Present: { bg: 'bg-green-50',  badge: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
  WFH:     { bg: 'bg-sky-50',    badge: 'bg-sky-100 text-sky-700',     dot: 'bg-sky-500' },
  Absent:  { bg: 'bg-red-50',    badge: 'bg-red-100 text-red-600',     dot: 'bg-red-400' },
};

function getWorkText(r) {
  try {
    const b = r.work_bullets;
    if (Array.isArray(b)) return b.join('\n');
    const parsed = JSON.parse(b || '[]');
    return Array.isArray(parsed) ? parsed.join('\n') : String(parsed);
  } catch { return String(r.work_bullets || ''); }
}

function fmtDate(d) {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function UserDashboard() {
  const { user } = useAuth();
  const [todayReport, setTodayReport]   = useState(null);
  const [weekReports, setWeekReports]   = useState([]);
  const [holidays, setHolidays]         = useState([]);
  const [loading, setLoading]           = useState(true);
  const [expanded, setExpanded]         = useState(null);

  const today = new Date().toISOString().split('T')[0];
  const now   = new Date();
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  useEffect(() => {
    const { from, to } = getWeekRange();
    Promise.all([
      api.get('/reports/today'),
      api.get(`/reports/my?from=${from}&to=${to}`),
      api.get('/holidays'),
    ]).then(([tRes, wRes, hRes]) => {
      // today endpoint now returns { reports: [] }
      const todayReports = tRes.data.reports || [];
      setTodayReport(todayReports[0] || null); // first one for display
      setWeekReports(wRes.data.reports);
      setHolidays((hRes.data.holidays || []).filter(h => h.date >= today).slice(0, 4));
    }).finally(() => setLoading(false));
  }, [today]);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
    </div>
  );

  const todaySt  = todayReport ? STATUS_STYLE[todayReport.status] || STATUS_STYLE.Present : null;
  const todayHol = holidays.find(h => h.date === today);

  // Week summary
  const presentDays = weekReports.filter(r => r.status === 'Present').length;
  const wfhDays     = weekReports.filter(r => r.status === 'WFH').length;

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-24 h-full overflow-y-auto">

      {/* Welcome card */}
      <div className="rounded-2xl bg-gradient-to-br from-brand-800 to-brand-600 text-white p-6 shadow-md">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-brand-200 text-sm">{new Date(today + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h1 className="text-2xl font-bold mt-0.5">Hello, {user?.name?.split(' ')[0]} 👋</h1>
            {todayHol && (
              <p className="mt-2 text-sm bg-white/20 rounded-lg px-3 py-1 inline-block">
                🎉 {todayHol.name} — Holiday today
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-brand-300 text-xs">Now</p>
            <p className="text-3xl font-mono font-bold leading-none">{clock}</p>
          </div>
        </div>

        {/* Today's status pill */}
        <div className="mt-5 flex items-center justify-between">
          {todayReport ? (
            <div className="flex items-center gap-2 bg-white/15 rounded-xl px-4 py-2">
              <div className={`w-2 h-2 rounded-full ${todaySt?.dot}`} />
              <span className="font-semibold text-sm">{todayReport.status}</span>
              {todayReport.login_time && (
                <span className="text-brand-200 text-xs ml-1">· {todayReport.login_time} → {todayReport.logout_time || '...'}</span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-white/10 rounded-xl px-4 py-2 text-brand-200 text-sm">
              <ClockIcon className="w-4 h-4" />
              No report yet today
            </div>
          )}
          <Link to="/user/report"
            className="flex items-center gap-1.5 bg-white text-brand-700 px-4 py-2 rounded-xl text-sm font-semibold hover:bg-brand-50 transition-colors shadow-sm">
            <PencilSquareIcon className="w-4 h-4" />
            {todayReport ? 'Edit' : 'Submit'}
          </Link>
        </div>
      </div>

      {/* This week mini stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Present',  val: presentDays, color: 'text-green-600', bg: 'bg-green-50' },
          { label: 'WFH',      val: wfhDays,     color: 'text-sky-600',   bg: 'bg-sky-50' },
          { label: 'Reports',  val: weekReports.length, color: 'text-brand-700', bg: 'bg-brand-50' },
        ].map(c => (
          <div key={c.label} className={`${c.bg} rounded-2xl p-4 text-center`}>
            <p className={`text-3xl font-bold ${c.color}`}>{c.val}</p>
            <p className="text-xs text-gray-500 mt-1">{c.label}</p>
          </div>
        ))}
      </div>

      {/* Upcoming holidays */}
      {holidays.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          <div className="flex items-center gap-2 mb-3">
            <GiftIcon className="w-4 h-4 text-purple-500" />
            <h3 className="font-semibold text-sm text-gray-800">Upcoming Holidays</h3>
          </div>
          <div className="space-y-2">
            {holidays.map(h => (
              <div key={h.id} className="flex items-center justify-between text-sm">
                <span className="text-gray-700 font-medium">{h.name}</span>
                <span className="text-xs text-gray-400">
                  {new Date(h.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* This week's reports — chat feed */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-gray-900">This Week</h2>
          <Link to="/user/my-reports" className="text-sm text-brand-700 hover:underline flex items-center gap-1">
            All reports <ArrowRightIcon className="w-3.5 h-3.5" />
          </Link>
        </div>

        {weekReports.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center">
            <CalendarDaysIcon className="w-10 h-10 text-gray-200 mx-auto mb-2" />
            <p className="text-gray-400 text-sm">No reports this week yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {weekReports.map(r => {
              const st = STATUS_STYLE[r.status] || STATUS_STYLE.Present;
              const workTxt = getWorkText(r);
              const isOpen  = expanded === r.id;
              const total   = r.total_minutes ? `${Math.floor(r.total_minutes / 60)}h ${r.total_minutes % 60}m` : null;
              return (
                <div key={r.id} className={`rounded-2xl border p-4 cursor-pointer transition-all ${st.bg} border-gray-100`}
                  onClick={() => setExpanded(isOpen ? null : r.id)}>
                  <div className="flex items-start gap-3">
                    {/* Avatar */}
                    <div className="w-9 h-9 bg-brand-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-brand-700 font-bold text-xs">{user?.name?.[0]}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      {/* Row 1 */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-gray-900">{fmtDate(r.report_date)}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${st.badge}`}>
                          <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 ${st.dot}`} />
                          {r.status}
                        </span>
                        <span className="ml-auto text-xs text-gray-400 flex items-center gap-1">
                          {r.work_mode === 'WFH'
                            ? <HomeIcon className="w-3.5 h-3.5" />
                            : <BuildingOfficeIcon className="w-3.5 h-3.5" />}
                          {r.work_mode}
                        </span>
                      </div>
                      {/* Row 2: times */}
                      <div className="flex gap-3 text-xs text-gray-500 mt-1">
                        {r.login_time  && <span>In: <strong>{r.login_time}</strong></span>}
                        {r.logout_time && <span>Out: <strong>{r.logout_time}</strong></span>}
                        {total         && <span>⏱ {total}</span>}
                      </div>
                      {/* Row 3: work update preview */}
                      {workTxt && (
                        <p className={`text-sm text-gray-600 mt-2 leading-relaxed ${isOpen ? 'whitespace-pre-wrap' : 'line-clamp-2'}`}>
                          {workTxt}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
