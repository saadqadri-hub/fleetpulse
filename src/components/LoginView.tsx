import { useState } from 'react';
import {
  CarFront, Fingerprint, Languages, LayoutDashboard, Loader2, LockKeyhole, ShieldCheck,
} from 'lucide-react';
import type { AuthStatusResponse, AuthUser, Language, Role } from '../shared/types';

interface Props {
  lang: Language;
  onToggleLang: () => void;
  authStatus: AuthStatusResponse;
  onAuthenticated: (token: string, user: AuthUser) => void;
  onRefreshStatus: () => void;
}

const copy = {
  en: {
    tagline: 'Fleet operations, live.',
    selectRole: 'Sign in as',
    owner: 'Owner',
    driver: 'Driver',
    passcode: 'Passcode',
    signIn: 'Sign in',
    biometric: 'Sign in with biometrics',
    demo: 'Demo passcode',
    fill: 'Use demo',
    error: 'Invalid passcode. Try the demo passcode.',
    secure: 'Token stays in memory only',
  },
  hi: {
    tagline: 'फ्लीट ऑपरेशन, लाइव।',
    selectRole: 'लॉग इन करें',
    owner: 'मालिक',
    driver: 'ड्राइवर',
    passcode: 'पासकोड',
    signIn: 'लॉग इन',
    biometric: 'बायोमेट्रिक से लॉग इन',
    demo: 'डेमो पासकोड',
    fill: 'डेमो इस्तेमाल करें',
    error: 'गलत पासकोड। डेमो पासकोड आज़माएँ।',
    secure: 'टोकन केवल मेमोरी में रहता है',
  },
};

export function LoginView({ lang, onToggleLang, authStatus, onAuthenticated, onRefreshStatus: _onRefreshStatus }: Props) {
  const [role, setRole] = useState<Role>('owner');
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const t = copy[lang];

  const login = async (biometric = false) => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(biometric ? '/api/auth/biometric' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(biometric ? { role } : { role, passcode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t.error);
      onAuthenticated(data.token as string, data.user as AuthUser);
    } catch {
      setError(t.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex items-center justify-center p-5">
      <div className="w-full max-w-sm relative">
        <button
          type="button"
          onClick={onToggleLang}
          className="absolute -top-1 right-0 h-8 px-3 flex items-center gap-1.5 rounded-lg border border-slate-700 text-[11px] text-slate-300 cursor-pointer hover:border-amber-500/60"
        >
          <Languages className="w-3.5 h-3.5" /> {lang === 'en' ? 'हिंदी' : 'English'}
        </button>

        <div className="card p-6 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-center">
              <CarFront className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">FleetPulse</h1>
              <p className="text-[11px] text-slate-400">{t.tagline}</p>
            </div>
          </div>

          <div>
            <span className="label">{t.selectRole}</span>
            <div className="grid grid-cols-2 gap-2">
              {(['owner', 'driver'] as Role[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`h-11 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                    role === r
                      ? 'bg-amber-500/10 border-amber-500 text-amber-300'
                      : 'border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  {r === 'owner'
                    ? <LayoutDashboard className="w-4 h-4" />
                    : <CarFront className="w-4 h-4" />}
                  {r === 'owner' ? t.owner : t.driver}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="label">{t.passcode}</span>
              <button
                type="button"
                onClick={() => setPasscode(authStatus.demoPasscode)}
                className="text-[10px] text-amber-400 cursor-pointer hover:underline"
              >
                {t.fill}
              </button>
            </div>
            <div className="relative">
              <LockKeyhole className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                className="field pl-9 tracking-[0.3em]"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => { if (e.key === 'Enter' && !busy) void login(); }}
                placeholder="••••••"
              />
            </div>
          </div>

          {error && <p className="text-[11px] text-red-400">{error}</p>}

          <div className="space-y-2">
            <button
              type="button"
              disabled={busy || passcode.length === 0}
              onClick={() => void login()}
              className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              {t.signIn}
            </button>

            {authStatus.biometricSupported && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void login(true)}
                className="w-full h-10 rounded-lg border border-slate-700 text-[11px] text-slate-300 flex items-center justify-center gap-2 cursor-pointer hover:border-amber-500/60 disabled:opacity-40"
              >
                <Fingerprint className="w-4 h-4 text-amber-400" />
                {t.biometric}
              </button>
            )}
          </div>

          <div className="border-t border-slate-800 pt-3 flex items-center justify-between text-[10px] text-slate-500">
            <span>{t.demo}: <span className="text-amber-400">{authStatus.demoPasscode}</span></span>
            <span>{t.secure}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
