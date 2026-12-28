import React, { useState, useEffect, useCallback, useRef } from 'react';
import api from '../../api/client';
import { getWeekRange, todayDate } from '../../utils/helpers';
import {
  MagnifyingGlassIcon, ArrowDownTrayIcon,
  HomeIcon, BuildingOfficeIcon,
} from '@heroicons/react/24/outline';

/* ─── helpers ─────────────────────────────────────────────────────────── */
const STATUS_STYLE = {
  Present: { badge: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
  WFH:     { badge: 'bg-sky-100   text-sky-700',   dot: 'bg-sky-500'   },
  Absent:  { badge: 'bg-red-100   text-red-600',   dot: 'bg-red-300'   },
};

const AVATAR_COLORS = [
  'bg-violet-500', 'bg-pink-500',   'bg-amber-500',  'bg-teal-500',
  'bg-indigo-500', 'bg-rose-500',   'bg-cyan-500',   'bg-orange-500',
  'bg-lime-600',   'bg-fuchsia-500','bg-sky-600',     'bg-emerald-600',
];
function avatarColor(name = '') {
  return AVATAR_COLORS[(name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % AVATAR_COLORS.length];
}

function getWorkText(r) {
  try {
    const b = r.work_bullets;
    if (Array.isArray(b)) return b.join('\n');
    const p = JSON.parse(b || '[]');
    return Array.isArray(p) ? p.join('\n') : String(p);
  } catch { return String(r.work_bullets || ''); }
}

function dateLabel(d) {
  const today = todayDate();
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yStr = y.toISOString().split('T')[0];
  if (d === today) return 'Today';
  if (d === yStr)  return 'Yesterday';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

function calcTotal(mins) {
  if (!mins) return null;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

/* ─── component ───────────────────────────────────────────────────────── */
export default function AdminReports() {
  const [reports,   setReports]   = useState([]);
  const [users,     setUsers]     = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [range,     setRange]     = useState('all');   // default: show ALL
  const [userId,    setUserId]    = useState('');
  const [status,    setStatus]    = useState('');
  const [from,      setFrom]      = useState('');      // empty = no lower bound
  const [to,        setTo]        = useState('');      // empty = no upper bound
  const [search,    setSearch]    = useState('');
  const [exporting, setExporting] = useState('');
  const pollRef = useRef(null);

  useEffect(() => {
    api.get('/admin/users')
       .then(r => setUsers(r.data.users.filter(u => u.role === 'user')));
  }, []);

  /* sync date range when tab changes */
  useEffect(() => {
    const today = todayDate();
    if (range === 'all')   { setFrom(''); setTo(''); return; }
    if (range === 'today') { setFrom(today); setTo(today); return; }
    if (range === 'week')  { const r = getWeekRange(); setFrom(r.from); setTo(r.to); return; }
    // 'custom' — keep current from/to
  }, [range]);

  const fetchReports = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const params = new URLSearchParams();
    if (userId) params.append('user_id', userId);
    if (status) params.append('status', status);
    if (from)   params.append('from', from);
    if (to)     params.append('to', to);
    if (search) params.append('search', search);
    try {
      const res = await api.get(`/admin/reports?${params}`);
      setReports(res.data.reports || []);
    } finally { if (!silent) setLoading(false); }
  }, [userId, status, from, to, search]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  // Live polling every 20 s (silent — no spinner)
  useEffect(() => {
    pollRef.current = setInterval(() => fetchReports(true), 20000);
    return () => clearInterval(pollRef.current);
  }, [fetchReports]);

  const handleExport = async (format) => {
    setExporting(format);
    const params = new URLSearchParams({ format });
    if (userId) params.append('user_id', userId);
    if (status) params.append('status', status);
    if (from)   params.append('from', from);
    if (to)     params.append('to', to);
    try {
      const res = await api.get(`/admin/export?${params}`, { responseType: 'blob' });
      const ext = { pdf: 'pdf', word: 'docx', excel: 'xlsx' }[format];
      const url = window.URL.createObjectURL(res.data);
      const a   = document.createElement('a');
      a.href = url; a.download = `team-reports.${ext}`; a.click();
      window.URL.revokeObjectURL(url);
    } catch { alert('Export failed'); }
    finally { setExporting(''); }
  };

  const today = todayDate();

  /* group by date — most recent first so today is always at the top */
  const grouped = reports.reduce((acc, r) => {
    (acc[r.report_date] = acc[r.report_date] || []).push(r);
    return acc;
  }, {});
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  /* count per status for the pill summary */
  const presentCount = reports.filter(r => r.status === 'Present').length;
  const wfhCount     = reports.filter(r => r.status === 'WFH').length;

  /* ── Full-viewport layout ──────────────────────────────────────────── */
  return (
    <div className="h-full flex flex-col gap-3">

      {/* ── Filter bar — fixed at top, never scrolls ─────────────────── */}
      <div className="flex-shrink-0 bg-white rounded-2xl border border-gray-100 shadow-sm p-3 space-y-2">

        {/* Row 1: title + pills + range tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-gray-900 mr-1">All Reports</span>

          {[
            { label: 'Office',  val: presentCount, color: 'bg-brand-100 text-brand-700' },
            { label: 'WFH',     val: wfhCount,     color: 'bg-sky-100 text-sky-700' },
            { label: 'Total',   val: reports.length, color: 'bg-gray-100 text-gray-600' },
          ].map(c => (
            <span key={c.label} className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${c.color}`}>
              {c.val} {c.label}
            </span>
          ))}

          {/* Range tabs */}
          <div className="flex gap-1.5 ml-auto">
            {[
              { val: 'all',    label: 'All' },
              { val: 'today',  label: 'Today' },
              { val: 'week',   label: 'This Week' },
              { val: 'custom', label: 'Custom' },
            ].map(opt => (
              <button key={opt.val} onClick={() => setRange(opt.val)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition-colors
                  ${range === opt.val ? 'bg-brand-700 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: filters + search + export */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Member */}
          <div className="flex flex-col gap-0.5">
            <label className="text-[10px] text-gray-400 font-medium">Member</label>
            <select className="input-field text-xs py-1 w-36" value={userId}
              onChange={e => setUserId(e.target.value)}>
              <option value="">Everyone</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>

          {/* Status */}
          <div className="flex flex-col gap-0.5">
            <label className="text-[10px] text-gray-400 font-medium">Status</label>
            <select className="input-field text-xs py-1 w-28" value={status}
              onChange={e => setStatus(e.target.value)}>
              <option value="">All</option>
              <option value="Present">Office</option>
              <option value="WFH">WFH</option>
            </select>
          </div>

          {/* Date range — only show for custom */}
          {range === 'custom' && (<>
            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] text-gray-400 font-medium">From</label>
              <input type="date" className="input-field text-xs py-1 w-32" value={from}
                onChange={e => setFrom(e.target.value)} />
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] text-gray-400 font-medium">To</label>
              <input type="date" className="input-field text-xs py-1 w-32" value={to}
                max={today} onChange={e => setTo(e.target.value)} />
            </div>
          </>)}

          {/* Search */}
          <div className="relative flex-1 min-w-40 self-end">
            <MagnifyingGlassIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" className="input-field text-xs py-1.5 pl-7"
              placeholder="Search name or update…"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          {/* Exports */}
          <div className="flex gap-1.5 self-end">
            {[
              { fmt: 'pdf',   color: 'text-red-600 border-red-200 hover:bg-red-50' },
              { fmt: 'word',  color: 'text-blue-600 border-blue-200 hover:bg-blue-50' },
              { fmt: 'excel', color: 'text-green-600 border-green-200 hover:bg-green-50' },
            ].map(({ fmt, color }) => (
              <button key={fmt} onClick={() => handleExport(fmt)}
                disabled={!!exporting || reports.length === 0}
                className={`flex items-center gap-1 px-2.5 py-1.5 border rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${color}`}>
                <ArrowDownTrayIcon className="w-3 h-3" />
                {exporting === fmt ? '…' : fmt.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Chat feed — fills all remaining height ───────────────────── */}
      <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-gray-50 border border-gray-100 p-4 space-y-7">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
          </div>
        ) : sortedDates.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-300">
            <p className="text-5xl mb-3">📭</p>
            <p className="text-sm font-medium">No reports for this filter</p>
            <p className="text-xs mt-1">Try changing the date range or member filter</p>
          </div>
        ) : sortedDates.map(date => (
          <div key={date}>
            {/* Date divider */}
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 h-px bg-gray-200" />
              <span className={`text-xs font-bold px-4 py-1.5 rounded-full whitespace-nowrap shadow-sm
                ${date === today
                  ? 'bg-brand-700 text-white'
                  : 'bg-white border border-gray-200 text-gray-600'}`}>
                {dateLabel(date)}
              </span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            {/* Bubbles */}
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
              {grouped[date].map(r => {
                const st  = STATUS_STYLE[r.status] || STATUS_STYLE.Present;
                const ac  = avatarColor(r.user_name);
                const txt = getWorkText(r);
                const hrs = calcTotal(r.total_minutes);

                return (
                  <div key={r.id} className="flex gap-3 items-start">
                    {/* Avatar */}
                    <div className={`w-10 h-10 rounded-full ${ac} flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5`}>
                      <span className="text-white font-bold text-sm">{r.user_name?.[0]}</span>
                    </div>

                    {/* Bubble — left-aligned (received), fills card width */}
                    <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                      {/* Name + dept */}
                      <div className="flex items-baseline gap-1.5 ml-0.5 flex-wrap">
                        <span className="text-xs font-bold text-gray-700">{r.user_name}</span>
                        {r.department && (
                          <span className="text-[10px] text-gray-400">{r.department}</span>
                        )}
                      </div>

                      <div className="bg-white border border-gray-100 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
                        {/* Status + mode */}
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 ${st.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                            {r.status}
                          </span>
                          <span className="text-xs text-gray-400 flex items-center gap-0.5">
                            {r.work_mode === 'WFH'
                              ? <HomeIcon className="w-3 h-3" />
                              : <BuildingOfficeIcon className="w-3 h-3" />}
                            {r.work_mode}
                          </span>
                          {hrs && (
                            <span className="text-xs text-gray-400 ml-auto">⏱ {hrs}</span>
                          )}
                        </div>

                        {/* Times */}
                        <div className="text-xs text-gray-400 flex gap-4 mb-2 flex-wrap">
                          {r.login_time  && <span>🕐 In: <strong className="text-gray-700">{r.login_time}</strong></span>}
                          {r.logout_time && <span>🕕 Out: <strong className="text-gray-700">{r.logout_time}</strong></span>}
                        </div>

                        {/* Work update */}
                        {txt
                          ? <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{txt}</p>
                          : <p className="text-xs text-gray-400 italic">No work update</p>
                        }
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
