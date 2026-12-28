import React, { useEffect, useState } from 'react';
import api from '../../api/client';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { ArrowPathIcon, HomeIcon, BuildingOfficeIcon } from '@heroicons/react/24/outline';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const STATUS_STYLE = {
  Present: { bg: 'bg-green-100', text: 'text-green-700', dot: 'bg-green-500', bar: 'bg-green-500' },
  WFH:     { bg: 'bg-sky-100',   text: 'text-sky-700',   dot: 'bg-sky-500',   bar: 'bg-sky-500' },
  Absent:  { bg: 'bg-red-100',   text: 'text-red-600',   dot: 'bg-red-300',   bar: 'bg-red-200' },
};

function getWorkText(r) {
  try {
    const b = JSON.parse(r.work_bullets || '[]');
    return Array.isArray(b) ? b.join(' · ') : String(b);
  } catch { return r.work_bullets || ''; }
}

function reportDateLabel(dateStr) {
  if (!dateStr) return '';
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  const yStr = yesterday.toISOString().split('T')[0];
  const d = dateStr.split('T')[0];
  if (d === today) return 'Today';
  if (d === yStr)  return 'Yesterday';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function timeAgo(isoStr) {
  if (!isoStr) return '';
  const diff = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return '';
}

export default function AdminDashboard() {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);
  const today = new Date().toISOString().split('T')[0];

  const load = () => {
    setLoading(true);
    api.get('/admin/dashboard').then(r => setData(r.data)).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
    </div>
  );

  const { counts, totalUsers, userStatuses, trend, recentReports } = data;

  const trendDates = [...new Set(trend.map(t => t.report_date))].sort();
  const trendChart = {
    labels: trendDates.map(d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })),
    datasets: [
      { label: 'Present', data: trendDates.map(d => trend.find(t => t.report_date === d && t.status === 'Present')?.count || 0), backgroundColor: '#22c55e', borderRadius: 4 },
      { label: 'WFH',     data: trendDates.map(d => trend.find(t => t.report_date === d && t.status === 'WFH')?.count || 0),     backgroundColor: '#38bdf8', borderRadius: 4 },
    ],
  };

  const todayFmt = new Date(today + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="max-w-6xl mx-auto space-y-6 h-full overflow-y-auto pb-4">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">{todayFmt}</p>
        </div>
        <button onClick={load} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
          <ArrowPathIcon className="w-5 h-5" />
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Present', val: counts.Present, color: 'from-green-500 to-green-600', sub: 'In office today' },
          { label: 'WFH',     val: counts.WFH,     color: 'from-sky-500 to-sky-600',     sub: 'Work from home' },
          { label: 'Absent',  val: counts.Absent,  color: 'from-rose-400 to-rose-500',   sub: 'No report yet' },
        ].map(c => (
          <div key={c.label} className={`bg-gradient-to-br ${c.color} rounded-2xl p-5 text-white shadow-sm`}>
            <p className="text-sm font-medium opacity-80">{c.label}</p>
            <p className="text-5xl font-bold mt-1 leading-none">{c.val}</p>
            <p className="text-xs opacity-70 mt-2">{c.sub}</p>
          </div>
        ))}
      </div>

      {/* Per-person attendance bar — one fixed-width segment per employee */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <span className="font-semibold text-gray-800">Today's Attendance</span>
          <span className="text-sm text-gray-500">{counts.Present + counts.WFH} / {totalUsers} reported</span>
        </div>

        {/* One block per user — equal width */}
        <div className="flex gap-1" style={{ height: 36 }}>
          {userStatuses.map(u => {
            const st = STATUS_STYLE[u.status] || STATUS_STYLE.Absent;
            return (
              <div key={u.id} title={`${u.name}: ${u.status}`}
                className={`flex-1 ${st.bar} rounded-lg flex items-center justify-center cursor-default transition-all hover:opacity-80`}>
                <span className="text-white text-xs font-bold leading-none" style={{ fontSize: 10 }}>
                  {u.name.split(' ')[0][0]}
                </span>
              </div>
            );
          })}
        </div>

        {/* Names below each block */}
        <div className="flex gap-1 mt-1.5">
          {userStatuses.map(u => {
            const st = STATUS_STYLE[u.status] || STATUS_STYLE.Absent;
            return (
              <div key={u.id} className="flex-1 text-center">
                <p className="text-xs text-gray-500 truncate leading-tight" style={{ fontSize: 9 }}>
                  {u.name.split(' ')[0]}
                </p>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex gap-4 mt-3">
          {[{ label: 'Present', color: 'bg-green-500' }, { label: 'WFH', color: 'bg-sky-500' }, { label: 'Absent', color: 'bg-red-200' }].map(l => (
            <div key={l.label} className="flex items-center gap-1.5 text-xs text-gray-500">
              <div className={`w-2.5 h-2.5 rounded ${l.color}`} />
              {l.label}
            </div>
          ))}
        </div>
      </div>

      {/* Team grid */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5">
        <h2 className="font-semibold text-gray-800 mb-4">Team — Today</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {userStatuses.map(u => {
            const st = STATUS_STYLE[u.status] || STATUS_STYLE.Absent;
            return (
              <div key={u.id} className={`flex items-center gap-3 rounded-xl px-4 py-3 ${st.bg}`}>
                <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm flex-shrink-0">
                  <span className={`font-bold text-sm ${st.text}`}>{u.name[0]}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`font-semibold text-sm truncate ${st.text}`}>{u.name}</p>
                  <p className="text-xs text-gray-400 truncate">{u.department || 'Team'}</p>
                </div>
                <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                  <div className={`flex items-center gap-1 text-xs font-semibold ${st.text}`}>
                    <div className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                    {u.status}
                  </div>
                  {u.login_time && <span className="text-xs text-gray-400">{u.login_time}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chart + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

        <div className="lg:col-span-3 bg-white rounded-2xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-800 mb-4">7-Day Trend</h2>
          <Bar data={trendChart} options={{
            responsive: true,
            plugins: { legend: { position: 'top', labels: { font: { size: 11 } } } },
            scales: {
              x: { stacked: true, grid: { display: false } },
              y: { stacked: true, ticks: { stepSize: 1 }, grid: { color: '#f3f4f6' } },
            },
          }} />
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-5 flex flex-col">
          <h2 className="font-semibold text-gray-800 mb-4">Recent Activity</h2>
          <div className="flex-1 overflow-y-auto space-y-3 max-h-72 pr-1">
            {recentReports.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No reports yet</p>
            ) : recentReports.map(r => {
              const st       = STATUS_STYLE[r.status] || STATUS_STYLE.Present;
              const workText = getWorkText(r);
              const dateTag  = reportDateLabel(r.report_date);
              const ago      = timeAgo(r.created_at);

              return (
                <div key={r.id} className="flex gap-2.5">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${st.bg}`}>
                    <span className={`text-xs font-bold ${st.text}`}>{r.user_name?.[0]}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    {/* Date label bold */}
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-sm font-semibold text-gray-900">{r.user_name}</span>
                      <span className={`text-xs font-bold ${dateTag === 'Today' ? 'text-brand-600' : 'text-gray-500'}`}>
                        {dateTag}
                      </span>
                      {ago && <span className="text-xs text-gray-300">· {ago}</span>}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${st.bg} ${st.text}`}>{r.status}</span>
                      <span className="text-xs text-gray-400 flex items-center gap-0.5">
                        {r.work_mode === 'WFH'
                          ? <HomeIcon className="w-3 h-3" />
                          : <BuildingOfficeIcon className="w-3 h-3" />}
                        {r.work_mode}
                      </span>
                    </div>
                    {workText && (
                      <p className="text-xs text-gray-500 truncate mt-0.5">
                        {workText.slice(0, 70)}{workText.length > 70 ? '…' : ''}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
