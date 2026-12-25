import { useEffect, useState } from 'react';
import { Plus, KeyRound, Power, Edit3, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { invokeFunction } from '../../lib/invokeFunction';
import { MECHANIC_AVAILABILITY_STATUSES } from '../../lib/constants';
import { formatINR, isValidIndianMobile, normalizeMobile } from '../../lib/formatters';
import type { MechanicAvailability, StaffProfile } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminMechanicsPage() {
  const [mechanics, setMechanics] = useState<StaffProfile[]>([]);
  const [jobCounts, setJobCounts] = useState<Record<string, { assigned: number; completed: number }>>({});
  const [payoutTotals, setPayoutTotals] = useState<Record<string, number>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<StaffProfile | null>(null);
  const [resetTarget, setResetTarget] = useState<StaffProfile | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    mobile: '',
    password: '',
    aadhaar_number: '',
    address: '',
    experience_years: 2,
    skills: 'Split AC, Window AC',
    service_area: '',
    commission_type: 'fixed' as 'fixed' | 'percentage',
    commission_value: 200,
  });

  const load = async () => {
    const [mRes, bRes, cRes] = await Promise.all([
      supabase.from('staff_profiles').select('*').eq('role', 'mechanic').order('created_at', { ascending: false }),
      supabase.from('bookings').select('assigned_mechanic_id, status').not('assigned_mechanic_id', 'is', null),
      supabase.from('mechanic_commissions').select('mechanic_id, commission_amount, status'),
    ]);

    setMechanics((mRes.data as StaffProfile[]) ?? []);

    const jc: Record<string, { assigned: number; completed: number }> = {};
    for (const b of bRes.data ?? []) {
      const id = b.assigned_mechanic_id as string;
      if (!jc[id]) jc[id] = { assigned: 0, completed: 0 };
      jc[id].assigned += 1;
      if (b.status === 'Completed') jc[id].completed += 1;
    }
    setJobCounts(jc);

    const pt: Record<string, number> = {};
    for (const c of cRes.data ?? []) {
      if (c.status === 'Paid') {
        pt[c.mechanic_id] = (pt[c.mechanic_id] ?? 0) + Number(c.commission_amount);
      }
    }
    setPayoutTotals(pt);
  };

  useEffect(() => {
    load();
  }, []);

  useRealtimeSync(['staff_profiles', 'bookings', 'mechanic_commissions'], load);

  const handleCreate = async (e: React.FormEvent) => {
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
    const cleanAadhaar = form.aadhaar_number.replace(/\D/g, '');
    if (!/^\d{12}$/.test(cleanAadhaar)) {
      setErrorMsg('Aadhaar Card Number must be a valid 12-digit number.');
      return;
    }

    const addressWithAadhaar = form.address.trim()
      ? `${form.address.trim()} | Aadhaar: ${cleanAadhaar}`
      : `Aadhaar: ${cleanAadhaar}`;

    setSaving(true);
    const { error } = await invokeFunction('manage-staff', {
      action: 'create',
      role: 'mechanic',
      full_name: form.full_name.trim(),
      mobile: cleanMobile,
      password: form.password,
      address: addressWithAadhaar,
      experience_years: form.experience_years,
      skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
      service_area: form.service_area,
      commission_type: form.commission_type,
      commission_value: form.commission_value,
    });
    setSaving(false);

    if (error) {
      setErrorMsg(error);
      return;
    }

    setForm({
      full_name: '',
      mobile: '',
      password: '',
      aadhaar_number: '',
      address: '',
      experience_years: 2,
      skills: 'Split AC, Window AC',
      service_area: '',
      commission_type: 'fixed',
      commission_value: 200,
    });
    setShowCreate(false);
    setSuccessMsg('Mechanic account created successfully.');
    load();
  };

  const toggleActive = async (m: StaffProfile) => {
    setErrorMsg(null);
    const { error } = await invokeFunction('manage-staff', {
      action: 'toggle_active',
      staff_id: m.id,
      is_active: !m.is_active,
    });
    if (error) setErrorMsg(error);
    else load();
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setErrorMsg(null);
    if (newPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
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
    setSuccessMsg(`Password reset for ${resetTarget.full_name}.`);
    setResetTarget(null);
    setNewPassword('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setErrorMsg(null);
    const cleanEditMobile = normalizeMobile(editing.mobile);
    if (!isValidIndianMobile(cleanEditMobile)) {
      setErrorMsg('Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }
    const { error } = await supabase
      .from('staff_profiles')
      .update({
        full_name: editing.full_name.trim(),
        mobile: cleanEditMobile,
        address: editing.address,
        experience_years: editing.experience_years,
        service_area: editing.service_area,
        availability_status: editing.availability_status,
        commission_type: editing.commission_type,
        commission_value: editing.commission_value,
      })
      .eq('id', editing.id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setEditing(null);
    setSuccessMsg('Mechanic profile updated.');
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ekvant-navy">Mechanic / Technician Management</h2>
          <p className="text-xs text-slate-500">Manage technician profiles, availability, commission rules, password resets, and payouts.</p>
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
          Add Mechanic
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
        <form onSubmit={handleCreate} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600">Full Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Suresh Verma"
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
              placeholder="10-digit mobile"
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
          <div>
            <label className="block text-xs font-semibold text-slate-600">Aadhaar Card Number (12 digits) *</label>
            <input
              type="text"
              inputMode="numeric"
              required
              maxLength={12}
              placeholder="12-digit Aadhaar number"
              value={form.aadhaar_number}
              onChange={(e) => setForm({ ...form, aadhaar_number: e.target.value.replace(/\D/g, '').slice(0, 12) })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Address</label>
            <input
              type="text"
              placeholder="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Service Area</label>
            <input
              type="text"
              placeholder="Service Area / City"
              value={form.service_area}
              onChange={(e) => setForm({ ...form, service_area: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Skills (comma-separated)</label>
            <input
              type="text"
              placeholder="Split AC, Window AC"
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Commission Type</label>
            <select
              value={form.commission_type}
              onChange={(e) => setForm({ ...form, commission_type: e.target.value as 'fixed' | 'percentage' })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="fixed">Fixed ₹ per job</option>
              <option value="percentage">Percentage (%) of service</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">
              Commission Value ({form.commission_type === 'fixed' ? '₹' : '%'})
            </label>
            <input
              type="number"
              min={0}
              value={form.commission_value}
              onChange={(e) => setForm({ ...form, commission_value: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">
              {saving ? 'Creating...' : 'Create Mechanic'}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {mechanics.map((m) => {
          const counts = jobCounts[m.id] ?? { assigned: 0, completed: 0 };
          const paid = payoutTotals[m.id] ?? 0;
          return (
            <div key={m.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-ekvant-navy">{m.full_name}</h3>
                    <StatusBadge status={m.is_active ? m.availability_status : 'Inactive'} />
                  </div>
                  <p className="text-xs text-slate-600">{m.mobile} • {m.service_area || 'All Areas'}</p>
                  {m.address?.match(/Aadhaar:\s*(\d{12})/)?.[1] && (
                    <p className="mt-0.5 text-xs font-semibold text-slate-700">
                      Aadhaar (Admin Only): {m.address.match(/Aadhaar:\s*(\d{12})/)?.[1]}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-slate-500">
                    Skills: {m.skills.join(', ') || 'AC Installation & Servicing'} • Exp: {m.experience_years} yrs
                  </p>
                  <p className="mt-1 text-xs font-semibold text-ekvant-royal">
                    Commission: {m.commission_type === 'fixed' ? formatINR(m.commission_value) : `${m.commission_value}%`} • Paid Total: {formatINR(paid)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Assigned: {counts.assigned} • Completed: {counts.completed}
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditing(m)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetTarget(m)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Reset PW
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(m)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      m.is_active ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {m.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        {mechanics.length === 0 && (
          <div className="md:col-span-2 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            No mechanics added yet. Click &ldquo;Add Mechanic&rdquo; above to create one.
          </div>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={handleSaveEdit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3">
            <h3 className="text-base font-bold text-ekvant-navy">Edit Mechanic Profile</h3>
            <input
              type="text"
              required
              value={editing.full_name}
              onChange={(e) => setEditing({ ...editing, full_name: e.target.value })}
              placeholder="Full Name"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="tel"
              required
              value={editing.mobile}
              onChange={(e) => setEditing({ ...editing, mobile: e.target.value })}
              placeholder="10-digit Mobile Number"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={editing.availability_status}
              onChange={(e) => setEditing({ ...editing, availability_status: e.target.value as MechanicAvailability })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {MECHANIC_AVAILABILITY_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input
              type="text"
              value={editing.service_area || ''}
              onChange={(e) => setEditing({ ...editing, service_area: e.target.value })}
              placeholder="Service Area"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={editing.commission_type}
                onChange={(e) => setEditing({ ...editing, commission_type: e.target.value as 'fixed' | 'percentage' })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="fixed">Fixed ₹</option>
                <option value="percentage">Percentage %</option>
              </select>
              <input
                type="number"
                min={0}
                value={editing.commission_value}
                onChange={(e) => setEditing({ ...editing, commission_value: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={handleResetPassword} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-ekvant-navy">Reset Password for {resetTarget.full_name}</h3>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 characters)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResetTarget(null)} className="rounded-xl border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">Reset Password</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
