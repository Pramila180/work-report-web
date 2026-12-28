import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { CheckCircleIcon, PlusIcon, TrashIcon, Cog6ToothIcon } from '@heroicons/react/24/outline';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Settings() {
  const [settings, setSettings] = useState({ office_start: '09:30', office_end: '18:30', grace_minutes: 10 });
  const [holidays, setHolidays] = useState([]);
  const [weeklyOffs, setWeeklyOffs] = useState([0, 6]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [newHoliday, setNewHoliday] = useState({ date: '', name: '' });
  const [addingHoliday, setAddingHoliday] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const fetchSettings = () => {
    api.get('/admin/settings').then(res => {
      setSettings(res.data.settings);
      setHolidays(res.data.holidays);
      setWeeklyOffs(res.data.weeklyOffs.map(o => o.day_of_week));
    }).finally(() => setLoading(false));
  };

  useEffect(() => { fetchSettings(); }, []);

  const saveTimings = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/admin/settings', settings);
      showToast('Work timings updated successfully');
    } catch { showToast('Failed to save'); }
    finally { setSaving(false); }
  };

  const toggleDay = async (day) => {
    const updated = weeklyOffs.includes(day)
      ? weeklyOffs.filter(d => d !== day)
      : [...weeklyOffs, day];
    setWeeklyOffs(updated);
    await api.put('/admin/weekly-offs', { days: updated });
    showToast('Weekly offs updated');
  };

  const addHoliday = async e => {
    e.preventDefault();
    try {
      await api.post('/admin/holidays', newHoliday);
      setNewHoliday({ date: '', name: '' });
      setAddingHoliday(false);
      fetchSettings();
      showToast('Holiday added');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to add holiday');
    }
  };

  const deleteHoliday = async (id) => {
    await api.delete(`/admin/holidays/${id}`);
    fetchSettings();
    showToast('Holiday removed');
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 mt-1">Configure work timings, holidays, and weekly off days</p>
      </div>

      {toast && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl flex items-center gap-2 text-sm">
          <CheckCircleIcon className="w-5 h-5" />
          {toast}
        </div>
      )}

      {/* Work timings */}
      <div className="card">
        <div className="flex items-center gap-2 mb-5">
          <Cog6ToothIcon className="w-5 h-5 text-brand-600" />
          <h2 className="text-lg font-semibold text-gray-800">Work Timings</h2>
        </div>
        <form onSubmit={saveTimings} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Office Start Time</label>
              <input type="time" className="input-field" value={settings.office_start}
                onChange={e => setSettings({ ...settings, office_start: e.target.value })} required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Office End Time</label>
              <input type="time" className="input-field" value={settings.office_end}
                onChange={e => setSettings({ ...settings, office_end: e.target.value })} required />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Grace Period (minutes)</label>
            <input type="number" className="input-field" value={settings.grace_minutes} min={0} max={60}
              onChange={e => setSettings({ ...settings, grace_minutes: Number(e.target.value) })} />
            <p className="text-xs text-gray-500 mt-1">
              Employees logging in within {settings.grace_minutes} minutes of start time are marked Present.
            </p>
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving…' : 'Save Timings'}
          </button>
        </form>
      </div>

      {/* Weekly offs */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">Weekly Off Days</h2>
        <div className="grid grid-cols-7 gap-2">
          {DAY_NAMES.map((day, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => toggleDay(idx)}
              className={`py-2 rounded-lg text-xs font-medium transition-colors
                ${weeklyOffs.includes(idx)
                  ? 'bg-brand-700 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
            >
              {day.slice(0, 3)}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Selected days are marked as off days and not counted for attendance.
        </p>
      </div>

      {/* Holidays */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800">Holidays</h2>
          <button onClick={() => setAddingHoliday(true)}
            className="btn-sm btn-primary flex items-center gap-1">
            <PlusIcon className="w-4 h-4" />
            Add Holiday
          </button>
        </div>

        {addingHoliday && (
          <form onSubmit={addHoliday} className="mb-4 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Date</label>
                <input type="date" className="input-field text-sm" value={newHoliday.date}
                  onChange={e => setNewHoliday({ ...newHoliday, date: e.target.value })} required />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Holiday Name</label>
                <input type="text" className="input-field text-sm" value={newHoliday.name}
                  onChange={e => setNewHoliday({ ...newHoliday, name: e.target.value })}
                  placeholder="e.g. Diwali" required />
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setAddingHoliday(false)} className="btn-secondary btn-sm">Cancel</button>
              <button type="submit" className="btn-primary btn-sm">Add</button>
            </div>
          </form>
        )}

        {holidays.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">No holidays configured</p>
        ) : (
          <div className="space-y-2">
            {holidays.map(h => (
              <div key={h.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                <div>
                  <p className="font-medium text-gray-800 text-sm">{h.name}</p>
                  <p className="text-xs text-gray-500">{new Date(h.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                </div>
                <button onClick={() => deleteHoliday(h.id)}
                  className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                  <TrashIcon className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
