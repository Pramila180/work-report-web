import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { formatDate } from '../../utils/helpers';
import {
  CheckCircleIcon, XCircleIcon, ClockIcon,
} from '@heroicons/react/24/outline';

export default function Permissions() {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('Pending');
  const [toast, setToast] = useState({ msg: '', type: '' });

  const fetchPermissions = () => {
    api.get('/admin/permissions').then(res => setPermissions(res.data.permissions)).finally(() => setLoading(false));
  };

  useEffect(() => { fetchPermissions(); }, []);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast({ msg: '', type: '' }), 3000);
  };

  const approve = async (id) => {
    await api.post(`/admin/permissions/${id}/approve`);
    fetchPermissions();
    showToast('Permission approved ✓');
  };

  const reject = async (id) => {
    await api.post(`/admin/permissions/${id}/reject`);
    fetchPermissions();
    showToast('Permission rejected', 'error');
  };

  const filtered = filter ? permissions.filter(p => p.permission_status === filter) : permissions;

  const counts = {
    Pending: permissions.filter(p => p.permission_status === 'Pending').length,
    Approved: permissions.filter(p => p.permission_status === 'Approved').length,
    Rejected: permissions.filter(p => p.permission_status === 'Rejected').length,
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Permission Requests</h1>
        <p className="text-gray-500 mt-1">Approve or reject employee leave/permission requests</p>
      </div>

      {toast.msg && (
        <div className={`px-4 py-3 rounded-xl text-sm flex items-center gap-2
          ${toast.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'}`}>
          {toast.type === 'error' ? <XCircleIcon className="w-5 h-5" /> : <CheckCircleIcon className="w-5 h-5" />}
          {toast.msg}
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-2">
        {['Pending', 'Approved', 'Rejected', ''].map((f, i) => (
          <button key={i} onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors
              ${filter === f ? 'bg-brand-700 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
            {f || 'All'} {f && `(${counts[f] || 0})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12">
          <ClockIcon className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-400">No {filter.toLowerCase()} permission requests</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(p => (
            <div key={p.id} className={`card border-l-4
              ${p.permission_status === 'Pending' ? 'border-l-yellow-400' :
                p.permission_status === 'Approved' ? 'border-l-green-500' : 'border-l-red-400'}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="w-9 h-9 bg-brand-100 rounded-full flex items-center justify-center text-brand-700 font-bold">
                      {p.name?.[0]}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{p.name}</p>
                      <p className="text-xs text-gray-500">{p.email}</p>
                    </div>
                    <span className={`badge
                      ${p.permission_status === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                        p.permission_status === 'Approved' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {p.permission_status}
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="text-sm text-gray-700">
                      <span className="font-medium">Date:</span> {formatDate(p.report_date)}
                    </p>
                    <p className="text-sm text-gray-700 mt-1">
                      <span className="font-medium">Mode:</span> {p.work_mode}
                    </p>
                    <div className="mt-2 bg-gray-50 rounded-lg px-3 py-2">
                      <p className="text-xs font-medium text-gray-500 mb-0.5">Reason:</p>
                      <p className="text-sm text-gray-700">{p.permission_reason || 'No reason provided'}</p>
                    </div>
                  </div>
                </div>

                {p.permission_status === 'Pending' && (
                  <div className="flex flex-col gap-2 flex-shrink-0">
                    <button onClick={() => approve(p.id)}
                      className="flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors">
                      <CheckCircleIcon className="w-4 h-4" />
                      Approve
                    </button>
                    <button onClick={() => reject(p.id)}
                      className="flex items-center gap-1.5 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors">
                      <XCircleIcon className="w-4 h-4" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
