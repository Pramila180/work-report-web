import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
  PlusIcon, PencilIcon, TrashIcon, XMarkIcon,
  CheckCircleIcon, ExclamationTriangleIcon,
  NoSymbolIcon, UserCircleIcon,
} from '@heroicons/react/24/outline';

/* ─── User Modal ─────────────────────────────────────────────────────── */
function UserModal({ user, onClose, onSaved }) {
  const isEdit = !!user;
  const [form, setForm] = useState({
    name:       user?.name       || '',
    email:      user?.email      || '',
    password:   '',
    role:       user?.role       || 'user',
    department: user?.department || '',
    is_active:  user?.is_active  !== 0,
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (isEdit) await api.put(`/admin/users/${user.id}`, form);
      else        await api.post('/admin/users', form);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save user');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="text-base font-bold text-gray-900">
            {isEdit ? `Edit — ${user.name}` : 'Create New Employee'}
          </h2>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Full Name <span className="text-red-500">*</span></label>
              <input className="input-field" value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Email <span className="text-red-500">*</span></label>
              <input type="email" className="input-field" value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })} required />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Password
                {isEdit
                  ? <span className="text-gray-400 font-normal ml-1">(leave blank to keep current)</span>
                  : <span className="text-red-500 ml-0.5">*</span>
                }
              </label>
              <input type="password" className="input-field" value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                required={!isEdit} minLength={6} placeholder="Min. 6 characters" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Role</label>
              <select className="input-field" value={form.role}
                onChange={e => setForm({ ...form, role: e.target.value })}>
                <option value="user">Employee</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Department</label>
              <input className="input-field" value={form.department}
                onChange={e => setForm({ ...form, department: e.target.value })}
                placeholder="e.g. Engineering" />
            </div>
          </div>

          {/* Active / Inactive toggle — only for edit */}
          {isEdit && (
            <div className={`rounded-xl border-2 p-3 transition-colors
              ${form.is_active ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
              <div className="flex items-start gap-3">
                {/* Toggle */}
                <button type="button"
                  onClick={() => setForm({ ...form, is_active: !form.is_active })}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full border-2 border-transparent
                    transition-colors duration-200 ease-in-out focus:outline-none cursor-pointer
                    ${form.is_active ? 'bg-green-500' : 'bg-gray-300'}`}>
                  <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow
                    transform transition duration-200 ease-in-out
                    ${form.is_active ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-semibold ${form.is_active ? 'text-green-700' : 'text-red-700'}`}>
                    {form.is_active ? '✅ Account Active' : '🚫 Account Inactive'}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
                    {form.is_active
                      ? 'Employee can log in and submit reports normally.'
                      : 'Employee cannot log in. Use this for employees on extended leave, resigned, or temporarily suspended. Their historical reports are preserved.'
                    }
                  </p>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg border border-red-200 flex items-center gap-2">
              <ExclamationTriangleIcon className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Main component ─────────────────────────────────────────────────── */
export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const [users,    setUsers]    = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [modal,    setModal]    = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [toast,    setToast]    = useState('');
  const [filter,   setFilter]   = useState('all'); // 'all' | 'active' | 'inactive'

  const fetchUsers = () => {
    api.get('/admin/users')
       .then(res => setUsers(res.data.users))
       .finally(() => setLoading(false));
  };

  useEffect(() => { fetchUsers(); }, []);

  const showToast = msg => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const handleDelete = async id => {
    try {
      await api.delete(`/admin/users/${id}`);
      setDeleteId(null);
      fetchUsers();
      showToast('Employee deleted');
    } catch (err) {
      alert(err.response?.data?.error || 'Delete failed');
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await api.put(`/admin/users/${u.id}`, { ...u, is_active: !u.is_active });
      fetchUsers();
      showToast(u.is_active ? `${u.name} deactivated` : `${u.name} activated`);
    } catch { alert('Failed to update status'); }
  };

  /* filter list */
  const displayUsers = users.filter(u => {
    if (filter === 'active')   return u.is_active;
    if (filter === 'inactive') return !u.is_active;
    return true;
  });

  const activeCount   = users.filter(u => u.is_active).length;
  const inactiveCount = users.filter(u => !u.is_active).length;

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
    </div>
  );

  return (
    <div className="h-full flex flex-col gap-3">

      {/* ── Header bar ───────────────────────────────────────────────── */}
      <div className="flex-shrink-0 bg-white rounded-2xl border border-gray-100 shadow-sm p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 mr-2">
            <UserCircleIcon className="w-5 h-5 text-brand-600" />
            <span className="text-sm font-bold text-gray-900">Employees</span>
          </div>

          {/* Summary pills */}
          {[
            { label: 'Total',    val: users.length,  color: 'bg-gray-100 text-gray-700',  key: 'all'      },
            { label: 'Active',   val: activeCount,   color: 'bg-green-100 text-green-700', key: 'active'   },
            { label: 'Inactive', val: inactiveCount, color: 'bg-red-100 text-red-700',     key: 'inactive' },
          ].map(c => (
            <button key={c.key}
              onClick={() => setFilter(c.key)}
              className={`text-xs px-2.5 py-1 rounded-full font-semibold transition-all border
                ${filter === c.key
                  ? `${c.color} ring-2 ring-offset-1 ring-current border-transparent`
                  : `${c.color} border-transparent hover:ring-1 hover:ring-current`
                }`}>
              {c.val} {c.label}
            </button>
          ))}

          <button onClick={() => setModal('create')}
            className="btn-primary flex items-center gap-1.5 text-xs py-1.5 ml-auto">
            <PlusIcon className="w-3.5 h-3.5" />
            Add Employee
          </button>
        </div>

        {/* Inactive explanation banner */}
        {inactiveCount > 0 && (
          <div className="mt-2 flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            <NoSymbolIcon className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-amber-700 leading-relaxed">
              <strong>{inactiveCount} inactive</strong> employee{inactiveCount > 1 ? 's' : ''} — inactive accounts cannot log in or submit reports.
              Use this for employees on extended leave, resigned, or temporarily suspended.
              Their historical data is fully preserved.
            </p>
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className="flex-shrink-0 bg-green-50 border border-green-200 text-green-700 px-4 py-2.5 rounded-xl flex items-center gap-2 text-sm shadow-sm">
          <CheckCircleIcon className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* ── Table — fills remaining height ───────────────────────────── */}
      <div className="flex-1 min-h-0 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm flex flex-col">
        <div className="overflow-y-auto flex-1">
          <table className="w-full text-sm border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Employee</th>
                <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Email</th>
                <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Role</th>
                <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Department</th>
                <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Status</th>
                <th className="text-right px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {displayUsers.map(u => (
                <tr key={u.id}
                  className={`hover:bg-gray-50 transition-colors ${!u.is_active ? 'opacity-60' : ''}`}>
                  {/* Name + avatar */}
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0
                        ${u.is_active ? 'bg-brand-600' : 'bg-gray-400'}`}>
                        {u.name[0]}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 text-sm">{u.name}</p>
                        {!u.is_active && (
                          <p className="text-[10px] text-red-500 font-medium leading-none mt-0.5">Inactive</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-gray-500 text-xs">{u.email}</td>
                  <td className="px-5 py-3">
                    <span className={`badge text-xs
                      ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                      {u.role === 'admin' ? 'Admin' : 'Employee'}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-gray-500 text-xs">{u.department || '—'}</td>
                  <td className="px-5 py-3">
                    {/* Quick toggle button */}
                    <button onClick={() => handleToggleActive(u)}
                      title={u.is_active ? 'Click to deactivate' : 'Click to activate'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all
                        ${u.is_active
                          ? 'bg-green-100 text-green-700 hover:bg-red-100 hover:text-red-700'
                          : 'bg-red-100 text-red-700 hover:bg-green-100 hover:text-green-700'
                        }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-green-500' : 'bg-red-400'}`} />
                      {u.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button onClick={() => setModal(u)}
                        className="p-1.5 text-gray-400 hover:text-brand-700 hover:bg-brand-50 rounded-lg transition-colors"
                        title="Edit employee">
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      {u.id !== currentUser?.id && (
                        <button onClick={() => setDeleteId(u.id)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete employee">
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {displayUsers.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-gray-400 text-sm">
                    No {filter !== 'all' ? filter : ''} employees found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Modals ───────────────────────────────────────────────────── */}
      {modal && (
        <UserModal
          user={modal === 'create' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null); fetchUsers();
            showToast(modal === 'create' ? 'Employee created' : 'Employee updated');
          }}
        />
      )}

      {deleteId && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full text-center">
            <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <ExclamationTriangleIcon className="w-7 h-7 text-red-500" />
            </div>
            <h3 className="text-base font-bold text-gray-900 mb-1">Delete Employee?</h3>
            <p className="text-gray-500 text-sm mb-5 leading-relaxed">
              This permanently deletes the employee account and all their submitted reports.
              Consider <strong>deactivating</strong> instead to preserve history.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)} className="btn-secondary flex-1 text-sm">Cancel</button>
              <button onClick={() => handleDelete(deleteId)} className="btn-danger flex-1 text-sm">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
