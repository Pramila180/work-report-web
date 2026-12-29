import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';

/* WR Logo inline */
function WRLogo({ size = 64 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
      <rect width="512" height="512" rx="96" fill="white" fillOpacity="0.2"/>
      <polygon points="72,100 112,100 160,320 148,320" fill="white"/>
      <polygon points="112,100 200,100 160,320 148,320 108,320" fill="white"/>
      <polygon points="156,100 200,100 248,320 236,320" fill="white"/>
      <polygon points="200,100 240,100 288,320 248,320" fill="white"/>
      <rect x="60" y="230" width="392" height="52" fill="white" fillOpacity="0.15"/>
      <text x="256" y="267" fontFamily="Georgia, serif" fontSize="38" fontWeight="400"
            fill="white" textAnchor="middle" letterSpacing="10">WORK REPORT</text>
      <rect x="296" y="100" width="38" height="220" rx="4" fill="white"/>
      <path d="M334,100 Q440,100 440,175 Q440,245 334,250 Z" fill="white"/>
      <path d="M334,115 Q420,120 420,175 Q420,230 334,235 Z" fill="white" fillOpacity="0.2"/>
      <polygon points="350,240 390,240 445,320 405,320" fill="white"/>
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
          <div className="inline-flex items-center justify-center mb-4">
            <WRLogo size={80} />
          </div>
          <h1 className="text-3xl font-bold text-white">Work Report</h1>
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
