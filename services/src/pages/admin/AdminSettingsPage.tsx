import { useEffect, useState } from 'react';
import { Save, KeyRound, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { staffMobileToAuthEmail } from '../../lib/formatters';
import type { CompanySettings, ServiceCatalogItem } from '../../lib/types';

export function AdminSettingsPage() {
  const { profile, user } = useAuth();
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [areasText, setAreasText] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('company_settings')
      .select('*')
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const typed = data as CompanySettings;
          setSettings(typed);
          setAreasText((typed.service_areas ?? []).join(', '));
        }
      });
  }, []);

  useEffect(() => {
    if (settings && window.location.hash === '#password') {
      document.getElementById('password')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [settings]);

  const updateCatalogPrice = (id: string, price: number) => {
    if (!settings) return;
    setSettings({
      ...settings,
      service_catalog: settings.service_catalog.map((item: ServiceCatalogItem) =>
        item.id === id ? { ...item, base_price: price } : item,
      ),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMsg(null);
    const serviceAreas = areasText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const { error } = await supabase
      .from('company_settings')
      .update({
        business_name: settings.business_name,
        parent_company: settings.parent_company,
        phone: settings.phone,
        whatsapp: settings.whatsapp,
        email: settings.email,
        location: settings.location,
        gst_number: settings.gst_number,
        default_tax_rate: settings.default_tax_rate,
        invoice_prefix: settings.invoice_prefix,
        service_areas: serviceAreas,
        service_catalog: settings.service_catalog,
      })
      .eq('id', settings.id);

    setSaving(false);
    setMsg(error ? `Error: ${error.message}` : 'Company settings & service pricing saved.');
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (!profile?.mobile) {
      setPwError('Active Admin profile not found.');
      return;
    }
    if (!currentPassword) {
      setPwError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and Confirm password do not match.');
      return;
    }

    setPwSaving(true);
    // Verify current password first
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: user?.email || staffMobileToAuthEmail(profile.mobile),
      password: currentPassword,
    });
    if (verifyErr) {
      setPwSaving(false);
      setPwError('Current password is incorrect.');
      return;
    }

    const { error: updErr } = await supabase.auth.updateUser({ password: newPassword });
    setPwSaving(false);

    if (updErr) {
      setPwError(updErr.message);
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPwSuccess('Admin password updated successfully! Use your new password on your next login.');
  };

  if (!settings) return <p className="text-sm text-slate-500">Loading settings...</p>;

  return (
    <div className="space-y-8 max-w-4xl">
      <form onSubmit={handleSave} className="space-y-6">
        <div>
          <h2 className="text-lg font-bold text-ekvant-navy">Company Profile, Service Pricing &amp; Areas</h2>
          <p className="text-xs text-slate-500">Owner-only configuration for EKVANT AC SERVICE.</p>
        </div>

        {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">{msg}</div>}

        <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-slate-600">Business Name</label>
            <input
              type="text"
              value={settings.business_name}
              onChange={(e) => setSettings({ ...settings, business_name: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Parent Company</label>
            <input
              type="text"
              value={settings.parent_company}
              onChange={(e) => setSettings({ ...settings, parent_company: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Customer Care Number</label>
            <input
              type="text"
              value={settings.phone}
              onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">WhatsApp Number</label>
            <input
              type="text"
              value={settings.whatsapp}
              onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Official Email</label>
            <input
              type="email"
              value={settings.email}
              onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Location</label>
            <input
              type="text"
              value={settings.location}
              onChange={(e) => setSettings({ ...settings, location: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Default Tax Rate (%)</label>
            <input
              type="number"
              step="0.01"
              min={0}
              max={100}
              value={settings.default_tax_rate}
              onChange={(e) => setSettings({ ...settings, default_tax_rate: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">GST Number (Optional)</label>
            <input
              type="text"
              value={settings.gst_number || ''}
              onChange={(e) => setSettings({ ...settings, gst_number: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600">Service Areas (comma-separated)</label>
            <textarea
              rows={2}
              value={areasText}
              onChange={(e) => setAreasText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-ekvant-navy">Service Catalog &amp; Base Pricing (INR)</h3>
          {settings.service_catalog.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ekvant-surface p-3">
              <div>
                <p className="text-sm font-bold text-ekvant-navy">{item.title_en}</p>
                <p className="text-xs text-slate-500">{item.service_type} • {item.ac_type}</p>
              </div>
              <input
                type="number"
                min={0}
                value={item.base_price}
                onChange={(e) => updateCatalogPrice(item.id, e.target.value === '' ? ('' as unknown as number) : Number(e.target.value))}
                className="w-32 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold"
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-ekvant-royal px-5 py-2.5 text-sm font-semibold text-white hover:bg-ekvant-navy"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Company Settings'}
        </button>
      </form>

      {/* Owner / Super Admin Self Password Change */}
      <form id="password" onSubmit={handleChangeOwnPassword} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-ekvant-royal" />
          <div>
            <h3 className="text-base font-bold text-ekvant-navy">Change Owner / Super Admin Password</h3>
            <p className="text-xs text-slate-500">Logged in as {profile?.full_name} ({profile?.mobile})</p>
          </div>
        </div>

        {pwError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{pwError}</span>
          </div>
        )}

        {pwSuccess && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{pwSuccess}</span>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600">Current Password *</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">New Password (min 8 chars) *</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Confirm New Password *</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={pwSaving}
          className="inline-flex items-center gap-2 rounded-xl bg-ekvant-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-ekvant-royal disabled:opacity-60"
        >
          <KeyRound className="h-4 w-4" />
          {pwSaving ? 'Updating Password...' : 'Update My Admin Password'}
        </button>
      </form>
    </div>
  );
}
