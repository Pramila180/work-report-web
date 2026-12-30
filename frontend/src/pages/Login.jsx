import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EyeIcon, EyeSlashIcon, ArrowDownTrayIcon, XMarkIcon } from '@heroicons/react/24/outline';

/* ── Shared WR Logo SVG ────────────────────────────────────────────────── */
export function WRLogo({ size = 80, light = false }) {
  const fg  = light ? 'white'                   : '#1e293b';
  const cut = light ? 'rgba(255,255,255,0.08)'   : '#f1f5f9';
  return (
    <svg width={size} height={size} viewBox="0 0 500 500" xmlns="http://www.w3.org/2000/svg">
      {/* ── W ── */}
      {/* left leg */}
      <polygon points="10,60 55,60 108,310 86,310"   fill={fg}/>
      {/* left-mid fill */}
      <polygon points="55,60 145,60 133,140 86,140"  fill={fg}/>
      {/* inner valley notch */}
      <polygon points="133,140 145,60 175,60 163,140" fill={cut}/>
      {/* right-mid fill */}
      <polygon points="163,140 175,60 240,60 215,310 188,310" fill={fg}/>
      {/* right leg */}
      <polygon points="215,310 240,60 275,60 252,310" fill={fg}/>
      {/* serif feet */}
      <rect x="2"   y="303" width="52" height="13" rx="2" fill={fg}/>
      <rect x="174" y="303" width="42" height="13" rx="2" fill={fg}/>
      <rect x="240" y="303" width="52" height="13" rx="2" fill={fg}/>

      {/* ── R ── */}
      {/* stem */}
      <rect x="295" y="60" width="45" height="256" rx="3" fill={fg}/>
      {/* bowl outer */}
      <path d="M340,60 Q468,60 468,155 Q468,248 340,254 Z" fill={fg}/>
      {/* bowl cutout */}
      <path d="M340,82 Q440,86 440,155 Q440,224 340,230 Z" fill={cut}/>
      {/* leg */}
      <polygon points="340,243 386,243 462,316 414,316" fill={fg}/>
      {/* serif feet */}
      <rect x="282" y="60"  width="68" height="13" rx="2" fill={fg}/>
      <rect x="282" y="303" width="68" height="13" rx="2" fill={fg}/>

      {/* ── WORK REPORT text ── */}
      <text
        x="250" y="420"
        fontFamily="Georgia,'Times New Roman',serif"
        fontSize="30" fontWeight="400" fill={fg}
        textAnchor="middle" letterSpacing="12">WORK REPORT</text>
    </svg>
  );
}

/* ── Install Banner (shown on Login page too) ──────────────────────────── */
function InstallBanner() {
  const [prompt,  setPrompt]  = useState(null);
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => sessionStorage.getItem('pwa-dismissed') === '1'
  );

  useEffect(() => {
    if (dismissed) return;
    const capture = (e) => { e.preventDefault(); setPrompt(e); setVisible(true); };
    // Listen for the custom event fired from index.html
    const onReady = (e) => { setPrompt(e.detail); setVisible(true); };
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('pwaready', onReady);
    // Pick up if already captured before component mounted
    if (window.__pwaInstallPrompt && !dismissed) {
      setPrompt(window.__pwaInstallPrompt);
      setVisible(true);
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('pwaready', onReady);
    };
  }, [dismissed]);

  const install = async () => {
    if (!prompt) return;
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') dismiss();
  };

  const dismiss = () => {
    setVisible(false);
    sessionStorage.setItem('pwa-dismissed', '1');
    setDismissed(true);
  };

  if (!visible || dismissed) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-brand-700 text-white
                    flex items-center justify-between gap-3 px-4 py-2.5 shadow-lg">
      <div className="flex items-center gap-2.5 min-w-0">
        {/* mini logo */}
        <svg width="28" height="28" viewBox="0 0 500 500" className="flex-shrink-0">
          <rect width="500" height="500" rx="8" fill="white" fillOpacity="0.15"/>
          <polygon points="30,80 75,80 118,290 100,290"   fill="white"/>
          <polygon points="75,80 155,80 143,145 100,145"  fill="white"/>
          <polygon points="163,145 175,80 220,80 198,290 175,290" fill="white"/>
          <polygon points="198,290 220,80 255,80 232,290" fill="white"/>
          <rect x="275" y="80" width="40" height="210" rx="2" fill="white"/>
          <path d="M315,80 Q428,80 428,155 Q428,228 315,233 Z" fill="white"/>
          <path d="M315,100 Q400,104 400,155 Q400,208 315,213 Z" fill="white" fillOpacity="0.15"/>
          <polygon points="315,222 355,222 420,300 376,300" fill="white"/>
        </svg>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight">Install Work Report App</p>
          <p className="text-xs text-blue-200 leading-tight">Add to home screen for quick access</p>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={install}
          className="flex items-center gap-1.5 bg-white text-brand-700 px-3 py-1.5
                     rounded-lg text-xs font-bold hover:bg-blue-50 transition-colors">
          <ArrowDownTrayIcon className="w-3.5 h-3.5"/>
          Install
        </button>
        <button onClick={dismiss}
          className="p-1 rounded-lg hover:bg-brand-600 transition-colors">
          <XMarkIcon className="w-4 h-4"/>
        </button>
      </div>
    </div>
  );
}

/* ── Login Page ─────────────────────────────────────────────────────────── */
export default function Login() {
  const { login }  = useAuth();
  const navigate   = useNavigate();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPw,   setShowPw]   = useState(false);
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);

  const [bannerMsg] = useState(() => {
    const msg = sessionStorage.getItem('logoutReason');
    if (msg) sessionStorage.removeItem('logoutReason');
    return msg || '';
  });

  const handleSubmit = async e => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/user/team', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid email or password.');
    } finally { setLoading(false); }
  };

  return (
    <>
      {/* Install banner — shows at very top of page */}
      <InstallBanner />

      <div className="min-h-screen bg-gradient-to-br from-brand-900 via-brand-800 to-brand-600
                      flex items-center justify-center p-4 pt-20">
        <div className="w-full max-w-sm">

          {/* ── Logo — centered, large, above card ── */}
          <div className="flex flex-col items-center mb-8">
            <div className="rounded-2xl p-4 mb-4"
                 style={{ background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(8px)' }}>
              <WRLogo size={110} light={true} />
            </div>
            <p className="text-brand-200 text-sm">Sign in to your account</p>
          </div>

          {/* ── Login card ── */}
          <div className="bg-white rounded-2xl shadow-2xl p-8 space-y-5">

            {bannerMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3
                              rounded-xl text-sm flex items-start gap-2">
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
                <input type="email" className="input-field"
                  placeholder="you@company.com" value={email} required autoFocus
                  onChange={e => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input type={showPw ? 'text' : 'password'} className="input-field pr-10"
                    placeholder="Enter your password" value={password} required
                    onChange={e => setPassword(e.target.value)} />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400
                               hover:text-gray-600 transition-colors">
                    {showPw ? <EyeSlashIcon className="w-5 h-5"/> : <EyeIcon className="w-5 h-5"/>}
                  </button>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm
                                border border-red-200">{error}</div>
              )}

              <button type="submit" disabled={loading}
                className="btn-primary w-full py-3 text-sm font-semibold">
                {loading ? 'Signing in…' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
