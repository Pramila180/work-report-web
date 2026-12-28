import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import { HomeIcon, BuildingOfficeIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';

/* ─── helpers ─────────────────────────────────────────────────────────── */
const STATUS_STYLE = {
  Present: { badge: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
  WFH:     { badge: 'bg-sky-100 text-sky-700',     dot: 'bg-sky-500'   },
  Absent:  { badge: 'bg-red-100 text-red-600',     dot: 'bg-red-400'   },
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

function todayStr() { return new Date().toISOString().split('T')[0]; }

// Returns Monday..Sunday of current calendar week
function getWeekRange() {
  const d   = new Date();
  const day = d.getDay();                              // 0=Sun … 6=Sat
  const mon = new Date(d);
  mon.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  mon.setHours(0, 0, 0, 0);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  return {
    from: mon.toISOString().split('T')[0],
    to:   sun.toISOString().split('T')[0],
  };
}

function dateLabel(d) {
  const today = todayStr();
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  const yStr = yesterday.toISOString().split('T')[0];
  if (d === today) return 'Today';
  if (d === yStr)  return 'Yesterday';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

/* ─── component ───────────────────────────────────────────────────────── */
export default function TeamFeed() {
  const { user }  = useAuth();
  const pollRef   = useRef(null);

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search,  setSearch]  = useState('');
  const [range,   setRange]   = useState('all');   // default: show ALL reports
  const [from,    setFrom]    = useState('');       // empty = no lower bound
  const [to,      setTo]      = useState('');       // empty = no upper bound

  // Sync from/to whenever the range tab changes
  useEffect(() => {
    const today = todayStr();
    if (range === 'all')   { setFrom(''); setTo(''); }
    else if (range === 'today') { setFrom(today); setTo(today); }
    else if (range === 'week') {
      const { from: f, to: t } = getWeekRange();
      setFrom(f); setTo(t);
    }
    // 'custom' — keep user-entered values
  }, [range]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.append('from', from);
      if (to)   params.append('to', to);
      const res = await api.get(`/reports/all-team?${params}`);
      setReports(res.data.reports || []);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [from, to]);

  useEffect(() => { load(); }, [load]);

  // Live polling every 20 s (silent)
  useEffect(() => {
    pollRef.current = setInterval(() => load(true), 20000);
    return () => clearInterval(pollRef.current);
  }, [load]);

  // Client-side search filter
  const filtered = search
    ? reports.filter(r =>
        r.user_name?.toLowerCase().includes(search.toLowerCase()) ||
        getWorkText(r).toLowerCase().includes(search.toLowerCase())
      )
    : reports;

  // Group by date, most-recent day first
  const grouped = filtered.reduce((acc, r) => {
    (acc[r.report_date] = acc[r.report_date] || []).push(r);
    return acc;
  }, {});
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));
  const today = todayStr();

  return (
    <div className="h-full flex flex-col gap-3">

      {/* ── Filter bar ───────────────────────────────────────────────── */}
      <div className="flex-shrink-0 bg-white rounded-2xl border border-gray-100 shadow-sm p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-1">
            <span className="text-sm font-bold text-gray-900">Team Feed</span>
            <span className="ml-2 text-xs text-gray-400">
              {filtered.length} report{filtered.length !== 1 ? 's' : ''}
            </span>
          </div>

          {/* Range tabs */}
          <div className="flex gap-1.5">
            {[
              { val: 'all',    label: 'All' },
              { val: 'today',  label: 'Today' },
              { val: 'week',   label: 'This Week' },
              { val: 'custom', label: 'Custom' },
            ].map(r => (
              <button key={r.val} onClick={() => setRange(r.val)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors
                  ${range === r.val ? 'bg-brand-700 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {r.label}
              </button>
            ))}
          </div>

          {/* Date pickers — show only for custom */}
          {range === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input type="date" className="input-field text-xs py-1 w-32" value={from}
                onChange={e => setFrom(e.target.value)} />
              <span className="text-xs text-gray-400">→</span>
              <input type="date" className="input-field text-xs py-1 w-32" value={to}
                onChange={e => setTo(e.target.value)} />
            </div>
          )}

          {/* Search */}
          <div className="relative ml-auto">
            <MagnifyingGlassIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" placeholder="Search name or update…" value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-7 pr-3 py-1.5 text-xs border border-gray-200 rounded-xl
                         focus:outline-none focus:ring-2 focus:ring-brand-500 w-48" />
          </div>
        </div>
      </div>

      {/* ── Chat feed — fills remaining height ───────────────────────── */}
      <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-gray-50 border border-gray-100 p-4 space-y-7">
        {loading ? (
          <div className="flex justify-center items-center h-full">
            <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
          </div>
        ) : sortedDates.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-300">
            <p className="text-5xl mb-3">📭</p>
            <p className="text-sm font-medium">No reports for this period</p>
          </div>
        ) : sortedDates.map(date => (
          <div key={date}>
            {/* Date divider */}
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 h-px bg-gray-200" />
              <span className={`text-xs font-bold px-4 py-1.5 rounded-full whitespace-nowrap shadow-sm
                ${date === today ? 'bg-brand-700 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>
                {dateLabel(date)}
              </span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            {/* Messages */}
            <div className="space-y-3">
              {grouped[date].map(r => {
                const isMe  = r.user_id === user?.id;
                const st    = STATUS_STYLE[r.status] || STATUS_STYLE.Present;
                const txt   = getWorkText(r);
                const ac    = avatarColor(r.user_name);
                const total = r.total_minutes
                  ? `${Math.floor(r.total_minutes / 60)}h ${r.total_minutes % 60}m`
                  : null;

                return (
                  <div key={r.id}
                    className={`flex gap-3 items-end ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>

                    {/* Avatar */}
                    <div className={`w-9 h-9 rounded-full flex-shrink-0 mb-0.5 shadow-sm
                      flex items-center justify-center font-bold text-sm text-white
                      ${isMe ? 'bg-brand-700' : ac}`}>
                      {r.user_name?.[0]}
                    </div>

                    {/* Bubble */}
                    <div className={`max-w-[55%] flex flex-col gap-0.5 ${isMe ? 'items-end' : 'items-start'}`}>
                      {!isMe && (
                        <div className="flex items-baseline gap-1.5 ml-1">
                          <span className="text-xs font-bold text-gray-600">{r.user_name}</span>
                          {r.department && <span className="text-[10px] text-gray-400">{r.department}</span>}
                        </div>
                      )}

                      <div className={`rounded-2xl px-4 py-3 shadow-sm
                        ${isMe
                          ? 'bg-brand-700 text-white rounded-br-sm'
                          : 'bg-white border border-gray-100 text-gray-800 rounded-bl-sm'
                        }`}>

                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold flex items-center gap-1
                            ${isMe ? 'bg-white/20 text-white' : st.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${isMe ? 'bg-white/70' : st.dot}`} />
                            {r.status}
                          </span>
                          <span className={`text-xs flex items-center gap-0.5
                            ${isMe ? 'text-brand-200' : 'text-gray-400'}`}>
                            {r.work_mode === 'WFH'
                              ? <HomeIcon className="w-3 h-3" />
                              : <BuildingOfficeIcon className="w-3 h-3" />}
                            {r.work_mode}
                          </span>
                        </div>

                        <div className={`text-xs flex gap-2 mb-2 flex-wrap
                          ${isMe ? 'text-brand-200' : 'text-gray-400'}`}>
                          {r.login_time  && <span>🕐 {r.login_time}</span>}
                          {r.logout_time && <span>→ {r.logout_time}</span>}
                          {total         && <span>· ⏱ {total}</span>}
                        </div>

                        {txt
                          ? <p className={`text-sm leading-relaxed whitespace-pre-wrap
                              ${isMe ? 'text-white' : 'text-gray-700'}`}>{txt}</p>
                          : <p className={`text-xs italic ${isMe ? 'text-brand-300' : 'text-gray-400'}`}>
                              No work update
                            </p>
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
