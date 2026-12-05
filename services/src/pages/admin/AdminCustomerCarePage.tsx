import { useEffect, useState } from 'react';
import { Plus, KeyRound, Power, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { invokeFunction } from '../../lib/invokeFunction';
import { isValidIndianMobile, normalizeMobile } from '../../lib/formatters';
import type { StaffProfile } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminCustomerCarePage() {
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [callCounts, setCallCounts] = useState<Record<string, number>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ full_name: '', mobile: '', password: '' });
  const [resetTarget, setResetTarget] = useState<StaffProfile | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const todayIso = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
    const [sRes, cRes] = await Promise.all([
      supabase.from('staff_profiles').select('*').eq('role', 'customer_care').order('created_at', { ascending: false }),
      supabase.from('call_logs').select('staff_id').gte('created_at', todayIso),
    ]);
    setStaff((sRes.data as StaffProfile[]) ?? []);
    const counts: Record<string, number> = {};
    for (const c of cRes.data ?? []) {
      counts[c.staff_id] = (counts[c.staff_id] ?? 0) + 1;
    }
    setCallCounts(counts);
  };

  useEffect(() => {
    load();
  }, []);

  useRealtimeSync(['staff_profiles', 'call_logs'], load);

  const createCareStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanMobile = normalizeMobile(form.mobile);
    if (!isValidIndianMobile(cleanMobile)) {
      setErrorMsg('Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }
    if (form.password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }

    setSaving(true);
    const { error } = await invokeFunction('manage-staff', {
      action: 'create',
      role: 'customer_care',
      full_name: form.full_name.trim(),
      mobile: cleanMobile,
      password: form.password,
    });
    setSaving(false);

    if (error) {
      setErrorMsg(error);
      return;
    }

    setForm({ full_name: '', mobile: '', password: '' });
    setShowCreate(false);
    setSuccessMsg('Customer Care staff account created successfully.');
    load();
  };

  const toggleActive = async (s: StaffProfile) => {
    setErrorMsg(null);
    const { error } = await invokeFunction('manage-staff', {
      action: 'toggle_active',
      staff_id: s.id,
      is_active: !s.is_active,
    });
    if (error) setErrorMsg(error);
    else load();
  };

  const resetPw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setErrorMsg(null);
    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters.');
      return;
    }
    const { error } = await invokeFunction('manage-staff', {
      action: 'reset_password',
      staff_id: resetTarget.id,
      new_password: newPassword,
    });
    if (error) {
      setErrorMsg(error);
      return;
    }
    setResetTarget(null);
    setNewPassword('');
    setSuccessMsg('Password updated successfully.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ekvant-navy">Customer Care Staff &amp; Daily Activity</h2>
          <p className="text-xs text-slate-500">Add and manage Customer Care staff with restricted access.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowCreate(!showCreate);
            setErrorMsg(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white hover:bg-ekvant-navy"
        >
          <Plus className="h-4 w-4" />
          Add Customer Care Staff
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {showCreate && (
        <form onSubmit={createCareStaff} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600">Staff Full Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Mayur Sharma"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">10-Digit Mobile (Login ID) *</label>
            <input
              type="tel"
              inputMode="numeric"
              required
              maxLength={10}
              placeholder="10 digits (e.g. 9301699620)"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Password (min 8 chars) *</label>
            <input
              type="password"
              required
              minLength={8}
              placeholder="Minimum 8 characters"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-ekvant-royal px-4 py-2.5 text-xs font-semibold text-white hover:bg-ekvant-navy disabled:opacity-60"
            >
              {saving ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {staff.map((s) => (
          <div key={s.id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-ekvant-navy">{s.full_name}</h3>
                <StatusBadge status={s.is_active ? 'Active' : 'Inactive'} />
              </div>
              <p className="text-xs text-slate-600">{s.mobile}</p>
              <p className="mt-1 text-xs font-semibold text-ekvant-royal">
                Calls Logged Today: {callCounts[s.id] ?? 0}
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setResetTarget(s)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Reset PW
              </button>
              <button
                type="button"
                onClick={() => toggleActive(s)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  s.is_active ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {s.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
        {staff.length === 0 && (
          <div className="md:col-span-2 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            No Customer Care staff added yet. Click &ldquo;Add Customer Care Staff&rdquo; above to create one.
          </div>
        )}
      </div>

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={resetPw} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-3">
            <h3 className="text-base font-bold text-ekvant-navy">Reset Password: {resetTarget.full_name}</h3>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResetTarget(null)} className="rounded-xl border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
