import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Phone, ShieldCheck, AlertCircle, Mail, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { BrandSplash } from '../../components/BrandSplash';
import { useAuth } from '../../context/AuthContext';
import { BUSINESS_INFO } from '../../lib/constants';
import { isValidIndianMobile, normalizeMobile } from '../../lib/formatters';
import { invokeFunction } from '../../lib/invokeFunction';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

export function StaffLoginPage() {
  const [showSplash, setShowSplash] = useState(true);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showForgot, setShowForgot] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSending, setResetSending] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const { signInWithMobile, session, profile, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && session && profile) {
      if (profile.role === 'owner_admin') navigate('/admin', { replace: true });
      else if (profile.role === 'customer_care') navigate('/care', { replace: true });
      else navigate('/mechanic', { replace: true });
    }
  }, [loading, session, profile, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured) {
      setError('Supabase environment variables are missing. Check .env configuration.');
      return;
    }

    const raw = identifier.trim();
    let normalizedId = raw;
    if (!raw.includes('@')) {
      const cleanMobile = normalizeMobile(raw);
      if (!isValidIndianMobile(cleanMobile)) {
        setError('Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
        return;
      }
      normalizedId = cleanMobile;
    } else {
      normalizedId = raw.toLowerCase();
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);
    const { error: loginErr, profile: loggedInProfile } = await signInWithMobile(normalizedId, password);
    setSubmitting(false);

    if (loginErr || !loggedInProfile) {
      setError(loginErr ?? 'Login failed. Verify mobile number and password.');
      return;
    }

    if (loggedInProfile.role === 'owner_admin') navigate('/admin', { replace: true });
    else if (loggedInProfile.role === 'customer_care') navigate('/care', { replace: true });
    else navigate('/mechanic', { replace: true });
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetSuccess(null);

    const cleanEmail = resetEmail.trim().toLowerCase();
    if (cleanEmail !== BUSINESS_INFO.email.toLowerCase()) {
      setResetError(
        `Password reset is strictly allowed only via the official EKVANT Gmail (${BUSINESS_INFO.email}). Other emails are blocked.`,
      );
      return;
    }

    setResetSending(true);
    const redirectTo = `${window.location.origin}/staff/reset-password`;
    let { data, error: fnErr } = await invokeFunction<{ message?: string }>('owner-forgot-password', {
      email: cleanEmail,
      redirect_to: redirectTo,
    });

    // Fallback directly to Supabase Auth recover if Edge Function fetch is blocked on user's network
    if (fnErr && fnErr.toLowerCase().includes('failed to send a request to the edge function')) {
      const { error: directErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
      fnErr = directErr ? directErr.message : null;
      if (!directErr) {
        data = { message: `Password reset link sent to ${BUSINESS_INFO.email}. Check Inbox or Spam.` };
      }
    }
    setResetSending(false);

    if (fnErr) {
      if (fnErr.toLowerCase().includes('error sending recovery email')) {
        setResetError(
          `Supabase could not send the email because Custom SMTP is not configured yet. Please add your Gmail App Password for ${BUSINESS_INFO.email} in Supabase Dashboard → Project Settings → Authentication → SMTP Settings.`,
        );
      } else {
        setResetError(fnErr);
      }
      return;
    }

    setResetSuccess(
      data?.message ?? `Password reset link sent to ${BUSINESS_INFO.email}. Please check Inbox or Spam.`,
    );
  };

  return (
    <div className="min-h-screen ekvant-gradient flex flex-col items-center justify-center px-4 py-10">
      {showSplash && <BrandSplash onComplete={() => setShowSplash(false)} durationMs={1350} />}

      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <img
            src={BUSINESS_INFO.logoPath}
            alt={BUSINESS_INFO.name}
            className="h-14 w-auto object-contain"
          />
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-ekvant-cyanSoft px-3 py-1 text-xs font-semibold text-ekvant-navy">
            <ShieldCheck className="h-3.5 w-3.5 text-ekvant-royal" />
            Staff Portal Access
          </span>
          <h1 className="mt-2 text-xl font-bold text-ekvant-navy">Sign In to {BUSINESS_INFO.name}</h1>
          <p className="mt-1 text-xs text-slate-500">
            Admin, Customer Care &amp; Mechanic Login (Mobile + Password)
          </p>
        </div>

        {!showForgot ? (
          <>
            {error && (
              <div className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Mobile Number (or Owner Email)</label>
                <div className="relative mt-1.5">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm focus:border-ekvant-royal focus:outline-none focus:ring-2 focus:ring-ekvant-cyan/30"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <div className="relative mt-1.5">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-10 text-sm focus:border-ekvant-royal focus:outline-none focus:ring-2 focus:ring-ekvant-cyan/30"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-ekvant-royal py-3 text-sm font-semibold text-white shadow-md hover:bg-ekvant-navy disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Login to Portal'}
              </button>
            </form>

            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setShowForgot(true);
                  setResetError(null);
                  setResetSuccess(null);
                }}
                className="text-xs font-semibold text-ekvant-royal hover:underline"
              >
                Forgot Admin Password? (Reset via Official EKVANT Gmail)
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
            <div className="rounded-xl bg-ekvant-surface p-3 text-xs text-slate-600">
              Only the official EKVANT Gmail (<strong>{BUSINESS_INFO.email}</strong>) can receive an Admin password reset link. Other staff members should contact Admin to reset their password.
            </div>

            {resetError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{resetError}</span>
              </div>
            )}

            {resetSuccess && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{resetSuccess}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700">Official EKVANT Gmail *</label>
              <div className="relative mt-1.5">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder={BUSINESS_INFO.email}
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm focus:border-ekvant-royal focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={resetSending}
              className="w-full rounded-xl bg-ekvant-royal py-3 text-sm font-semibold text-white shadow-md hover:bg-ekvant-navy disabled:opacity-60"
            >
              {resetSending ? 'Sending Reset Link...' : 'Send Reset Link to EKVANT Gmail'}
            </button>

            <button
              type="button"
              onClick={() => setShowForgot(false)}
              className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              ← Back to Login
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-slate-100 pt-4 text-center">
          <a href="/" className="text-xs font-medium text-ekvant-royal hover:underline">
            ← Back to Public Website
          </a>
          <p className="mt-2 text-[11px] text-slate-400">{BUSINESS_INFO.footerBranding}</p>
        </div>
      </div>
    </div>
  );
}
