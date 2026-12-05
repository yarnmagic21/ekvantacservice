import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { BUSINESS_INFO } from '../../lib/constants';

export function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) {
        setReady(true);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSaving(true);
    const { error: updErr } = await supabase.auth.updateUser({ password: newPassword });
    setSaving(false);

    if (updErr) {
      setError(updErr.message);
      return;
    }

    setSuccess(true);
    await supabase.auth.signOut();
    window.setTimeout(() => navigate('/staff/login', { replace: true }), 1800);
  };

  return (
    <div className="min-h-screen ekvant-gradient flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <img src={BUSINESS_INFO.logoPath} alt={BUSINESS_INFO.name} className="h-12 w-auto object-contain" />
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-ekvant-cyanSoft px-3 py-1 text-xs font-semibold text-ekvant-navy">
            <ShieldCheck className="h-3.5 w-3.5 text-ekvant-royal" />
            Owner Password Recovery
          </span>
          <h1 className="mt-2 text-xl font-bold text-ekvant-navy">Set New Admin Password</h1>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Password updated successfully! Redirecting to Staff Login...</span>
          </div>
        ) : !ready ? (
          <div className="mt-6 space-y-4 text-center">
            <p className="text-xs text-slate-600">
              Open this page directly from the password reset link sent to <strong>{BUSINESS_INFO.email}</strong>. If the link expired, request a new reset email.
            </p>
            <Link
              to="/staff/login"
              className="inline-block rounded-xl bg-ekvant-royal px-4 py-2.5 text-xs font-semibold text-white"
            >
              Go to Staff Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">New Password (min 8 chars) *</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Confirm New Password *</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ekvant-royal py-3 text-sm font-semibold text-white hover:bg-ekvant-navy disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              {saving ? 'Updating Password...' : 'Save New Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
