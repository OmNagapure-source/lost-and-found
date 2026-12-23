import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Wordmark } from './Wordmark';
import { normalizeBtId } from '../utils/helpers';
import { apiAdminList, apiLogin } from '../services/api';
import type { LostFoundItem } from '../types';

interface LoginScreenProps {
  initialAdminMode: boolean;
  hasPendingItem: boolean;
  onStudentLogin: (studentId: string) => void;
  onAdminLogin: (adminKey: string, items: LostFoundItem[]) => void;
  onClearAdminHash: () => void;
}

export function LoginScreen({
  initialAdminMode,
  hasPendingItem,
  onStudentLogin,
  onAdminLogin,
  onClearAdminHash,
}: LoginScreenProps) {
  const [step, setStep] = useState<'student' | 'admin-password'>(
    initialAdminMode ? 'admin-password' : 'student',
  );
  const [btInput, setBtInput] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [adminPromptFromId, setAdminPromptFromId] = useState(false);

  const btInputRef = useRef<HTMLInputElement>(null);
  const pwInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialAdminMode) {
      setStep('admin-password');
      setError('');
    }
  }, [initialAdminMode]);

  useEffect(() => {
    if (step === 'admin-password') {
      pwInputRef.current?.focus();
    } else {
      btInputRef.current?.focus();
    }
  }, [step]);

  const handleStudentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    const parsed = normalizeBtId(btInput);
    if (!parsed.valid) {
      setError(parsed.error || 'Enter a valid BT ID.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiLogin(parsed.normalized);
      if (!res.ok) {
        setError(res.error || 'Could not sign in. Please try again.');
        return;
      }
      if (res.isAdmin) {
        setAdminPromptFromId(true);
        setStep('admin-password');
        setAdminPassword('');
        setError('');
        return;
      }
      onStudentLogin(parsed.normalized);
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLinkClick = async () => {
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const res = await apiLogin('ADMIN');
      if (!res.ok) {
        setError(res.error || 'Could not reach the server.');
        return;
      }
      setAdminPromptFromId(false);
      setStep('admin-password');
      setAdminPassword('');
      window.history.replaceState(null, '', '#admin');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    const key = adminPassword.trim();
    if (!key) {
      setError('Enter the admin password.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiAdminList(key);
      if (!res.ok) {
        setError(res.error || 'Wrong password.');
        return;
      }
      onAdminLogin(key, res.items);
    } finally {
      setLoading(false);
    }
  };

  const handleBackToStudent = () => {
    if (loading) return;
    setStep('student');
    setAdminPassword('');
    setAdminPromptFromId(false);
    setError('');
    onClearAdminHash();
  };

  return (
    <main className="min-h-screen bg-canvas flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-[440px] animate-fade-up">
        <div className="rounded-[28px] overflow-hidden shadow-[var(--shadow-float)] bg-surface">
          {/* Rounded Dusty Steel-Blue Header Banner */}
          <div className="bg-gradient-to-br from-steel-500 via-steel-600 to-steel-700 px-6 pt-7 pb-8 text-white relative">
            <div className="flex items-start justify-between gap-4">
              <Wordmark tone="light" size="lg" />
              <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                {step === 'admin-password' ? (
                  <ShieldCheck className="w-5 h-5 text-white" aria-hidden="true" />
                ) : (
                  <Lock className="w-5 h-5 text-white" aria-hidden="true" />
                )}
              </div>
            </div>
            <p className="mt-4 text-sm text-steel-50/95 leading-relaxed max-w-[34ch]">
              {step === 'admin-password'
                ? 'Enter the administrator password to review reports and manage campus posts.'
                : 'Sign in with your campus BT ID to browse, report, and help return lost items.'}
            </p>
          </div>

          {/* Form Body */}
          <div className="p-6 sm:p-7">
            {hasPendingItem && step === 'student' && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-steel-50 text-steel-700 text-xs font-medium">
                Sign in with your BT ID to view the shared item.
              </div>
            )}

            {step === 'student' ? (
              <form onSubmit={handleStudentSubmit} noValidate className="space-y-4">
                <div>
                  <label htmlFor="bt-id-input" className="block text-sm font-semibold text-ink mb-1.5">
                    Campus BT ID
                  </label>
                  <input
                    ref={btInputRef}
                    id="bt-id-input"
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="username"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="e.g. 24BT0076"
                    value={btInput}
                    onChange={(e) => {
                      setBtInput(e.target.value);
                      if (error) setError('');
                    }}
                    disabled={loading}
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-canvas border border-line text-base font-medium text-ink placeholder:text-ink-muted/65 focus:bg-white focus:border-steel-500 transition-colors"
                  />
                  <p className="mt-1.5 text-xs text-ink-muted">
                    Use 24BT, 25BT, or 26BT followed by 3 or 4 digits.
                  </p>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-sm font-medium text-coral-700 bg-coral-50 px-3.5 py-2.5 rounded-xl"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] px-5 rounded-2xl bg-steel-600 text-white text-[15px] font-semibold hover:bg-steel-700 active:scale-[0.99] transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? 'Signing in...' : 'Continue'}
                </button>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={handleAdminLinkClick}
                    disabled={loading}
                    className="min-h-[44px] px-3 text-sm font-medium text-steel-600 hover:text-steel-800 underline underline-offset-4 decoration-steel-200 hover:decoration-steel-600 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    Signing in as admin?
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAdminSubmit} noValidate className="space-y-4">
                {adminPromptFromId && (
                  <p className="text-xs font-medium text-steel-700 bg-steel-50 px-3.5 py-2.5 rounded-xl">
                    Admin access detected for this ID. Enter your admin password to continue.
                  </p>
                )}

                <div>
                  <label htmlFor="admin-pw-input" className="block text-sm font-semibold text-ink mb-1.5">
                    Admin password
                  </label>
                  <div className="relative">
                    <input
                      ref={pwInputRef}
                      id="admin-pw-input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter admin password"
                      value={adminPassword}
                      onChange={(e) => {
                        setAdminPassword(e.target.value);
                        if (error) setError('');
                      }}
                      disabled={loading}
                      className="w-full min-h-[48px] pl-4 pr-12 rounded-2xl bg-canvas border border-line text-base font-medium text-ink placeholder:text-ink-muted/65 focus:bg-white focus:border-steel-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-sm font-medium text-coral-700 bg-coral-50 px-3.5 py-2.5 rounded-xl"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] px-5 rounded-2xl bg-steel-600 text-white text-[15px] font-semibold hover:bg-steel-700 active:scale-[0.99] transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? 'Verifying...' : 'Open Admin Panel'}
                </button>

                <button
                  type="button"
                  onClick={handleBackToStudent}
                  disabled={loading}
                  className="w-full min-h-[44px] px-4 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-medium text-ink-muted hover:text-ink hover:bg-canvas transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  Back to student sign in
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
