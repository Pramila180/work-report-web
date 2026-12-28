import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';
import { todayDate } from '../../utils/helpers';
import {
  PaperAirplaneIcon, ArrowLeftIcon,
  HomeIcon, BuildingOfficeIcon, ClockIcon,
  CheckCircleIcon, ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';

const DAILY_LIMIT = 2;

const MODES = {
  Office: { emoji: '🏢', label: 'Office',        color: 'bg-brand-700', meta: 'text-brand-200', ring: 'ring-brand-500', bg: 'bg-brand-50', text: 'text-brand-700' },
  WFH:    { emoji: '🏠', label: 'Work From Home', color: 'bg-sky-600',   meta: 'text-sky-200',   ring: 'ring-sky-500',   bg: 'bg-sky-50',    text: 'text-sky-700'   },
};

function calcTotal(login, logout) {
  if (!login || !logout) return null;
  const lm = login.split(':').map(Number).reduce((h, m) => h * 60 + m);
  const om = logout.split(':').map(Number).reduce((h, m) => h * 60 + m);
  const d  = Math.max(0, om - lm);
  return d ? `${Math.floor(d / 60)}h ${d % 60}m` : null;
}

function getBulletText(bullets) {
  if (Array.isArray(bullets)) return bullets.join('\n');
  try {
    const p = JSON.parse(bullets || '[]');
    return Array.isArray(p) ? p.join('\n') : String(p);
  } catch { return String(bullets || ''); }
}

function fmtCreatedAt(ts) {
  if (!ts) return '';
  try {
    // SQLite stores UTC without 'Z'; add it so JS parses correctly
    const d = new Date(ts.includes('T') ? ts + 'Z' : ts.replace(' ', 'T') + 'Z');
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

export default function DailyReport() {
  const { user }    = useAuth();
  const navigate    = useNavigate();
  const today       = todayDate();
  const feedRef     = useRef(null);
  const textareaRef = useRef(null);
  const pollRef     = useRef(null);

  const [todayReports, setTodayReports] = useState([]);
  const [mode,         setMode]         = useState('Office');
  const [loginTime,    setLoginTime]    = useState('');
  const [logoutTime,   setLogoutTime]   = useState('');
  const [update,       setUpdate]       = useState('');
  const [sending,      setSending]      = useState(false);
  const [error,        setError]        = useState('');
  const [loading,      setLoading]      = useState(true);

  const loadToday = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/reports/today');
      setTodayReports(res.data.reports || []);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => { loadToday(); }, [loadToday]);

  // Live polling every 15 s (silent — no spinner)
  useEffect(() => {
    pollRef.current = setInterval(() => loadToday(true), 15000);
    return () => clearInterval(pollRef.current);
  }, [loadToday]);

  // Scroll to bottom whenever reports change
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [todayReports]);

  const limitReached = todayReports.length >= DAILY_LIMIT;

  const handleSend = async () => {
    if (limitReached) return;
    if (!loginTime) { setError('Login time is required'); return; }
    setError('');
    setSending(true);
    try {
      await api.post('/reports', {
        report_date:  today,
        login_time:   loginTime,
        logout_time:  logoutTime || null,
        work_bullets: update.trim() ? update.split('\n').filter(Boolean) : [],
        work_mode:    mode,
      });
      setUpdate('');
      setLogoutTime('');
      await loadToday(true);
      textareaRef.current?.focus();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send');
    } finally { setSending(false); }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
    </div>
  );

  const total = calcTotal(loginTime, logoutTime);

  return (
    <div className="h-full flex flex-col">

      {/* ── Top bar ─────────────────────────────────────────────────── */}
      <div className="flex-shrink-0 flex items-center gap-3 pb-3 border-b border-gray-100">
        <button onClick={() => navigate(-1)}
          className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
          <ArrowLeftIcon className="w-5 h-5" />
        </button>
        <div className="w-10 h-10 bg-brand-700 rounded-full flex items-center justify-center shadow-sm">
          <span className="text-white font-bold">{user?.name?.[0]}</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-gray-900 text-sm truncate">{user?.name}</p>
          <p className="text-xs text-gray-400">
            {new Date(today + 'T00:00:00').toLocaleDateString('en-IN', {
              weekday: 'long', day: 'numeric', month: 'long',
            })}
          </p>
        </div>
        {/* Daily report counter */}
        <div className={`flex-shrink-0 text-xs px-2.5 py-1 rounded-full font-semibold
          ${todayReports.length === 0
            ? 'bg-gray-100 text-gray-500'
            : limitReached
              ? 'bg-orange-100 text-orange-700'
              : 'bg-green-100 text-green-700'
          }`}>
          {todayReports.length}/{DAILY_LIMIT} today
        </div>
      </div>

      {/* ── Chat feed ───────────────────────────────────────────────── */}
      <div ref={feedRef} className="flex-1 min-h-0 overflow-y-auto py-4 space-y-3">
        {todayReports.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-300 select-none">
            <p className="text-5xl mb-3">💬</p>
            <p className="text-sm font-medium">No reports sent yet today</p>
            <p className="text-xs mt-1">You can send up to {DAILY_LIMIT} reports per day</p>
          </div>
        ) : todayReports.map(r => {
          const cfg    = MODES[r.work_mode] || MODES.Office;
          const txt    = getBulletText(r.work_bullets);
          const hrs    = calcTotal(r.login_time, r.logout_time);
          const sentAt = fmtCreatedAt(r.created_at);

          return (
            <div key={r.id} className="flex gap-3 items-end flex-row-reverse px-1">
              <div className={`w-8 h-8 rounded-full ${cfg.color} flex items-center justify-center flex-shrink-0 mb-0.5 shadow`}>
                <span className="text-white text-xs font-bold">{user?.name?.[0]}</span>
              </div>
              <div className="max-w-[78%] flex flex-col items-end gap-0.5">
                <div className={`${cfg.color} text-white rounded-2xl rounded-br-sm px-4 py-3 shadow-sm w-full`}>
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full font-semibold">
                      {cfg.emoji} {cfg.label}
                    </span>
                    <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">{r.status}</span>
                  </div>
                  <div className={`flex gap-3 text-xs ${cfg.meta} mb-2 flex-wrap`}>
                    {r.login_time  && <span>🕐 In: <strong className="text-white">{r.login_time}</strong></span>}
                    {r.logout_time && <span>🕕 Out: <strong className="text-white">{r.logout_time}</strong></span>}
                    {hrs           && <span>⏱ {hrs}</span>}
                  </div>
                  {txt
                    ? <p className="text-sm text-white/90 leading-relaxed whitespace-pre-wrap">{txt}</p>
                    : <p className={`text-xs italic ${cfg.meta}`}>No work update written</p>
                  }
                </div>
                <div className="flex items-center gap-1 text-xs text-gray-400 mr-1">
                  {sentAt && <span>{sentAt}</span>}
                  <CheckCircleIcon className="w-3 h-3 text-green-400" />
                  <span>Sent</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Compose area — hidden when limit reached ──────────────────── */}
      {limitReached ? (
        <div className="flex-shrink-0 border-t border-gray-100 pt-3">
          <div className="bg-orange-50 border border-orange-200 rounded-2xl px-4 py-4 text-center">
            <p className="text-sm font-semibold text-orange-700">✅ Daily limit reached</p>
            <p className="text-xs text-orange-500 mt-0.5">
              You've submitted {DAILY_LIMIT} reports today. See you tomorrow!
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-shrink-0 border-t border-gray-100 pt-3 space-y-2.5">

          {/* Mode + time row */}
          <div className="flex gap-2 items-center flex-wrap">
            <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
              {Object.entries(MODES).map(([val, cfg]) => (
                <button key={val} type="button" onClick={() => setMode(val)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
                    ${mode === val ? `${cfg.color} text-white shadow-sm` : 'text-gray-500 hover:text-gray-800'}`}>
                  {cfg.emoji} {cfg.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 flex-1 min-w-48">
              <ClockIcon className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
              <div className="flex gap-2 flex-1 items-center">
                <div className="flex flex-col flex-1">
                  <span className="text-[10px] text-gray-400 leading-none mb-0.5">Login *</span>
                  <input type="time" className="text-xs font-semibold text-gray-800 focus:outline-none w-full"
                    value={loginTime} onChange={e => setLoginTime(e.target.value)} />
                </div>
                <span className="text-gray-300 text-xs">→</span>
                <div className="flex flex-col flex-1">
                  <span className="text-[10px] text-gray-400 leading-none mb-0.5">Logout</span>
                  <input type="time" className="text-xs font-semibold text-gray-800 focus:outline-none w-full"
                    value={logoutTime} onChange={e => setLogoutTime(e.target.value)} />
                </div>
                {total && <span className="text-xs text-gray-400 flex-shrink-0">⏱ {total}</span>}
              </div>
            </div>
          </div>

          {/* Message input + send */}
          <div className="flex gap-2 items-end">
            <div className="flex-1 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
              <textarea
                ref={textareaRef}
                rows={2}
                className="w-full px-4 pt-3 pb-2 text-sm text-gray-800 leading-relaxed resize-none focus:outline-none
                           placeholder-gray-300 min-h-[52px] max-h-36"
                placeholder={`Write your ${mode === 'WFH' ? 'WFH' : 'office'} update… (Ctrl+Enter to send)`}
                value={update}
                onChange={e => setUpdate(e.target.value)}
                onInput={e => {
                  e.target.style.height = 'auto';
                  e.target.style.height = Math.min(e.target.scrollHeight, 144) + 'px';
                }}
                onKeyDown={e => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault(); handleSend();
                  }
                }}
              />
              <div className="flex items-center justify-between px-4 pb-2 pt-1">
                <span className="text-[10px] text-gray-300">
                  {todayReports.length}/{DAILY_LIMIT} reports sent today · Ctrl+Enter to send
                </span>
              </div>
            </div>
            <button onClick={handleSend} disabled={sending || !loginTime}
              className={`flex-shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center shadow-md transition-all
                ${sending || !loginTime
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  : mode === 'WFH'
                    ? 'bg-sky-600 hover:bg-sky-700 text-white hover:scale-105 active:scale-95'
                    : 'bg-brand-700 hover:bg-brand-800 text-white hover:scale-105 active:scale-95'
                }`}>
              {sending
                ? <span className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                : <PaperAirplaneIcon className="w-5 h-5" />
              }
            </button>
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 px-3 py-2 rounded-xl text-xs flex items-center gap-2 border border-red-100">
              <ExclamationTriangleIcon className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
