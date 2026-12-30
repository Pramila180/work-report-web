import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';

/* ── WR Logo — matches the brand image, white version for dark bg ─────── */
function WRLogo({ size = 80 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
      {/* W */}
      <polygon points="18,70  62,70  118,310  96,310"  fill="white"/>
      <polygon points="62,70  150,70  138,145  96,145"  fill="white"/>
      <polygon points="138,145 150,70 182,70 170,145"   fill="rgba(255,255,255,0.1)"/>
      <polygon points="170,145 182,70 248,70 220,310 192,310" fill="white"/>
      <polygon points="220,310 248,70 282,70 260,310"   fill="white"/>
      <rect x="10"  y="303" width="50" height="12" rx="2" fill="white"/>
      <rect x="178" y="303" width="44" height="12" rx="2" fill="white"/>
      <rect x="246" y="303" width="50" height="12" rx="2" fill="white"/>
      {/* R */}
      <rect x="296" y="70" width="44" height="258" rx="3" fill="white"/>
      <path d="M340,70 Q468,70 468,160 Q468,246 340,252 L340,70 Z" fill="white"/>
      <path d="M340,92  Q440,96  440,160 Q440,228 340,232 L340,92 Z" fill="rgba(255,255,255,0.1)"/>
      <polygon points="340,240 384,240 460,328 414,328" fill="white"/>
      <rect x="284" y="70"  width="66" height="12" rx="2" fill="white"/>
      <rect x="284" y="316" width="66" height="12" rx="2" fill="white"/>
    </svg>
  );
}

export default function Login() {
  const { login } = useAuth();
  const navigate  = useNavigate();

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPw,   setShowPw]   = useState(false);
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);

  // Show deactivation reason if admin blocked this account mid-session
  const [bannerMsg] = useState(() => {
    const msg = sessionStorage.getItem('logoutReason');
    if (msg) sessionStorage.removeItem('logoutReason');
    return msg || '';
  });

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/user/team', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-900 via-brand-800 to-brand-600 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-3">
            <WRLogo size={90} />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-wide">WORK REPORT</h1>
          <p className="text-brand-200 mt-1 text-sm">Sign in to your account</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8 space-y-5">

          {/* Deactivation banner */}
          {bannerMsg && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-start gap-2">
              <span className="text-lg leading-none mt-0.5">🚫</span>
              <div>
                <p className="font-semibold">Account Deactivated</p>
                <p className="text-xs mt-0.5 text-red-600">{bannerMsg}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                className="input-field"
                placeholder="you@company.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  className="input-field pr-10"
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {showPw
                    ? <EyeSlashIcon className="w-5 h-5" />
                    : <EyeIcon className="w-5 h-5" />
                  }
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm border border-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 text-sm font-semibold"
            >
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
