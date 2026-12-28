import React, { useState, useEffect, useCallback, useRef } from 'react';
import api from '../../api/client';
import { todayDate } from '../../utils/helpers';
import {
  MagnifyingGlassIcon, ArrowDownTrayIcon,
  HomeIcon, BuildingOfficeIcon,
} from '@heroicons/react/24/outline';

/* ─── helpers ─────────────────────────────────────────────────────────── */
const MODE_COLOR = {
  WFH:    { bubble: 'bg-sky-600',   meta: 'text-sky-200'   },
  Office: { bubble: 'bg-brand-700', meta: 'text-brand-200' },
};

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

function getWeekRange() {
  const d = new Date();
  const day = d.getDay();
  const mon = new Date(d);
  mon.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  return {
    from: mon.toISOString().split('T')[0],
    to:   sun.toISOString().split('T')[0],
  };
}

function getMonthRange() {
  const d    = new Date();
  const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { from, to: last.toISOString().split('T')[0] };
}

/* ─── component ───────────────────────────────────────────────────────── */
export default function MyReports() {
  const [reports,   setReports]   = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [range,     setRange]     = useState('all');   // default: show ALL
  const [from,      setFrom]      = useState('');      // empty = no lower bound
  const [to,        setTo]        = useState('');      // empty = no upper bound
  const [search,    setSearch]    = useState('');
  const [exporting, setExporting] = useState('');
  const pollRef = useRef(null);

  const fetchReports = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from)   params.append('from', from);
      if (to)     params.append('to', to);
      if (search) params.append('search', search);
      const res = await api.get(`/reports/my?${params}`);
      setReports(res.data.reports || []);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [from, to, search]);

  // Apply preset ranges
  useEffect(() => {
    if (range === 'all')   { setFrom(''); setTo(''); return; }
    if (range === 'today') { const t = todayDate(); setFrom(t); setTo(t); return; }
    if (range === 'week')  { const r = getWeekRange();  setFrom(r.from); setTo(r.to); return; }
    if (range === 'month') { const r = getMonthRange(); setFrom(r.from); setTo(r.to); return; }
    // 'custom' — keep whatever from/to is set
  }, [range]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  // Live polling every 20 s (silent — no spinner)
  useEffect(() => {
    pollRef.current = setInterval(() => fetchReports(true), 20000);
    return () => clearInterval(pollRef.current);
  }, [fetchReports]);

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const params = new URLSearchParams({ format });
      if (from) params.append('from', from);
      if (to)   params.append('to', to);
      const res = await api.get(`/reports/my/export?${params}`, { responseType: 'blob' });
      const ext = { pdf: 'pdf', word: 'docx', excel: 'xlsx' }[format];
      const url = window.URL.createObjectURL(res.data);
      const a   = document.createElement('a');
      a.href = url; a.download = `my-reports.${ext}`; a.click();
      window.URL.revokeObjectURL(url);
    } catch { alert('Export failed'); }
    finally { setExporting(''); }
  };

  const today = todayDate();
  const present = reports.filter(r => r.status === 'Present').length;
  const wfh     = reports.filter(r => r.status === 'WFH').length;

  // group by date, oldest first so chat flows top-to-bottom
  const grouped = reports.reduce((acc, r) => {
    (acc[r.report_date] = acc[r.report_date] || []).push(r);
    return acc;
  }, {});
  const sortedDates = Object.keys(grouped).sort((a, b) => a.localeCompare(b));

  return (
    <div className="h-full flex flex-col gap-3">

      {/* ── Filter bar ───────────────────────────────────────────────── */}
      <div className="flex-shrink-0 bg-white rounded-2xl border border-gray-100 shadow-sm p-3 space-y-2">

        {/* Row 1: title + pills + range tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-gray-900 mr-1">My Reports</span>

          {[
            { label: 'Office', val: present, color: 'bg-brand-100 text-brand-700' },
            { label: 'WFH',    val: wfh,     color: 'bg-sky-100   text-sky-700'   },
            { label: 'Total',  val: reports.length, color: 'bg-gray-100 text-gray-700' },
          ].map(c => (
            <span key={c.label} className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${c.color}`}>
              {c.val} {c.label}
            </span>
          ))}

          {/* Range quick tabs */}
          <div className="flex gap-1.5 ml-auto">
            {[
              { val: 'all',    label: 'All' },
              { val: 'today',  label: 'Today' },
              { val: 'week',   label: 'This Week' },
              { val: 'month',  label: 'Month' },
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

        {/* Row 2: date pickers (always visible for custom or when from/to are set) + search + export */}
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" className="input-field text-xs py-1.5 w-32"
            value={from} max={to || today}
            onChange={e => { setFrom(e.target.value); setRange('custom'); }} />
          <span className="text-xs text-gray-400">→</span>
          <input type="date" className="input-field text-xs py-1.5 w-32"
            value={to} min={from} max={today}
            onChange={e => { setTo(e.target.value); setRange('custom'); }} />
          {(from || to) && (
            <button onClick={() => { setFrom(''); setTo(''); setRange('all'); }}
              className="text-xs text-gray-400 hover:text-red-500 transition-colors px-1">
              ✕ Clear
            </button>
          )}

          <div className="relative flex-1 min-w-36">
            <MagnifyingGlassIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" className="input-field text-xs py-1.5 pl-7"
              placeholder="Search updates…"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          <div className="flex gap-1.5">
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
      <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-gray-50 border border-gray-100 p-4 space-y-5">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
          </div>
        ) : sortedDates.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-300">
            <p className="text-5xl mb-3">📭</p>
            <p className="text-sm font-medium">
              {search ? 'No reports match your search' : 'No reports submitted yet'}
            </p>
            {!search && (
              <p className="text-xs mt-1">Use the ✏️ button to send your first report</p>
            )}
          </div>
        ) : sortedDates.map(date => (
          <div key={date}>
            {/* Date divider */}
            <div className="flex items-center gap-3 mb-3">
              <div className="flex-1 h-px bg-gray-200" />
              <span className={`text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap
                ${date === today
                  ? 'bg-brand-700 text-white'
                  : 'bg-white border border-gray-200 text-gray-500'}`}>
                {dateLabel(date)}
              </span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            {/* Bubbles — right-aligned, sent by me */}
            <div className="space-y-2.5">
              {grouped[date].map(r => {
                const mc  = MODE_COLOR[r.work_mode] || MODE_COLOR.Office;
                const txt = getWorkText(r);
                const hrs = calcTotal(r.total_minutes);

                return (
                  <div key={r.id} className="flex gap-3 items-end flex-row-reverse">
                    <div className={`w-8 h-8 rounded-full ${mc.bubble} flex items-center justify-center flex-shrink-0 mb-0.5 shadow-sm`}>
                      <span className="text-white text-xs">
                        {r.work_mode === 'WFH' ? '🏠' : '🏢'}
                      </span>
                    </div>
                    <div className="max-w-[75%] flex flex-col items-end gap-0.5">
                      <div className={`${mc.bubble} text-white rounded-2xl rounded-br-sm px-4 py-3 shadow-sm`}>
                        <div className="flex items-center gap-2 flex-wrap mb-1.5">
                          <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full font-semibold">
                            {r.work_mode === 'WFH' ? '🏠 WFH' : '🏢 Office'}
                          </span>
                          <span className="text-xs bg-white/15 px-2 py-0.5 rounded-full">{r.status}</span>
                        </div>
                        <div className={`text-xs flex gap-3 ${mc.meta} mb-2 flex-wrap`}>
                          {r.login_time  && <span>🕐 In: <strong className="text-white">{r.login_time}</strong></span>}
                          {r.logout_time && <span>🕕 Out: <strong className="text-white">{r.logout_time}</strong></span>}
                          {hrs           && <span>⏱ {hrs}</span>}
                        </div>
                        {txt
                          ? <p className="text-sm text-white/90 leading-relaxed whitespace-pre-wrap">{txt}</p>
                          : <p className={`text-xs italic ${mc.meta}`}>No work update</p>
                        }
                      </div>
                      <span className="text-xs text-gray-400 mr-1">✓ Submitted</span>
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
