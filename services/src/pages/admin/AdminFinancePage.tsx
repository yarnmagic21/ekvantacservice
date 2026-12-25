import { useEffect, useState } from 'react';
import { Plus, IndianRupee, FileDown, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { PAYMENT_METHODS } from '../../lib/constants';
import { computeInvoiceAmounts, formatDate, formatINR } from '../../lib/formatters';
import { exportInvoicePdf } from '../../lib/exports';
import type {
  AmcContract,
  Booking,
  CommercialClient,
  Customer,
  Expense,
  Invoice,
  MechanicCommission,
  PaymentMethod,
  PaymentRecord,
} from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminFinancePage() {
  const { profile } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [commissions, setCommissions] = useState<MechanicCommission[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [commercialClients, setCommercialClients] = useState<CommercialClient[]>([]);
  const [amcContracts, setAmcContracts] = useState<AmcContract[]>([]);
  const [tab, setTab] = useState<'invoices' | 'commissions' | 'expenses'>('invoices');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showNewInv, setShowNewInv] = useState(false);
  const [invTargetType, setInvTargetType] = useState<'booking' | 'customer' | 'commercial' | 'amc'>('booking');
  const [invForm, setInvForm] = useState({
    booking_id: '',
    customer_id: '',
    commercial_client_id: '',
    amc_contract_id: '',
    service_charge: 599,
    material_charge: 0,
    discount: 0,
    tax_rate: 0,
    notes: '',
  });

  const [payModal, setPayModal] = useState<Invoice | null>(null);
  const [payForm, setPayForm] = useState({
    amount: 0,
    payment_method: 'UPI' as PaymentMethod,
    reference_no: '',
  });

  const [expForm, setExpForm] = useState({
    expense_date: new Date().toISOString().slice(0, 10),
    category: 'Fuel & Travel',
    description: '',
    amount: 0,
    payment_method: 'Cash' as PaymentMethod,
  });

  const load = async () => {
    const [iRes, pRes, cRes, eRes, bRes, custRes, commRes, amcRes] = await Promise.all([
      supabase
        .from('invoices')
        .select('*, customer:customers(full_name, mobile), commercial_client:commercial_clients(org_name, mobile), booking:bookings(booking_code, service_type)')
        .order('created_at', { ascending: false }),
      supabase.from('payments').select('*').order('paid_at', { ascending: false }),
      supabase
        .from('mechanic_commissions')
        .select('*, booking:bookings(booking_code, service_type, preferred_date), mechanic:staff_profiles!mechanic_commissions_mechanic_id_fkey(full_name, mobile)')
        .order('created_at', { ascending: false }),
      supabase.from('expenses').select('*').eq('is_void', false).order('expense_date', { ascending: false }),
      supabase.from('bookings').select('id, booking_code, customer_id, assigned_mechanic_id, service_type').order('created_at', { ascending: false }).limit(50),
      supabase.from('customers').select('*').order('full_name'),
      supabase.from('commercial_clients').select('*').order('org_name'),
      supabase.from('amc_contracts').select('*').order('created_at', { ascending: false }),
    ]);

    setInvoices((iRes.data as unknown as Invoice[]) ?? []);
    setPayments((pRes.data as PaymentRecord[]) ?? []);
    setCommissions((cRes.data as unknown as MechanicCommission[]) ?? []);
    setExpenses((eRes.data as Expense[]) ?? []);

    const bList = (bRes.data as unknown as Booking[]) ?? [];
    const custList = (custRes.data as Customer[]) ?? [];
    const commList = (commRes.data as CommercialClient[]) ?? [];
    const amcList = (amcRes.data as AmcContract[]) ?? [];

    setBookings(bList);
    setCustomers(custList);
    setCommercialClients(commList);
    setAmcContracts(amcList);

    // Auto-select customer tab if no bookings exist yet
    if (bList.length === 0 && custList.length > 0 && invTargetType === 'booking') {
      setInvTargetType('customer');
    }
  };

  useEffect(() => {
    load();
  }, []);

  useRealtimeSync(['invoices', 'payments', 'mechanic_commissions', 'expenses', 'bookings'], load);

  const autofillFromBooking = async (bookingId: string) => {
    if (!bookingId) return;
    const { data: jobDetail } = await supabase
      .from('booking_job_details')
      .select('parts_used, completion_notes')
      .eq('booking_id', bookingId)
      .maybeSingle();
    const parts = (jobDetail?.parts_used as Array<{ name: string; qty: number; cost: number }> | null) ?? [];
    if (parts.length > 0) {
      const matTotal = parts.reduce((s, p) => s + (Number(p.qty) || 1) * (Number(p.cost) || 0), 0);
      const partsText = parts.map((p) => `${p.name} x${Number(p.qty) || 1} (₹${Number(p.cost) || 0})`).join(', ');
      setInvForm((prev) => ({
        ...prev,
        material_charge: matTotal,
        notes: `Parts: ${partsText}`,
      }));
    }
  };

  const previewTotals = computeInvoiceAmounts({
    serviceCharge: Number(invForm.service_charge) || 0,
    materialCharge: Number(invForm.material_charge) || 0,
    discount: Number(invForm.discount) || 0,
    taxRate: Number(invForm.tax_rate) || 0,
    paidAmount: 0,
  });

  const createInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    let bookingId: string | null = null;
    let customerId: string | null = null;
    let commercialClientId: string | null = null;
    let amcContractId: string | null = null;
    let linkedBooking: Booking | undefined;

    if (invTargetType === 'booking') {
      linkedBooking = bookings.find((b) => b.id === invForm.booking_id);
      if (!linkedBooking) {
        setErrorMsg('Please select a booking (or switch Invoice For to Customer / Commercial / AMC).');
        return;
      }
      bookingId = linkedBooking.id;
      customerId = linkedBooking.customer_id;
    } else if (invTargetType === 'customer') {
      if (!invForm.customer_id) {
        setErrorMsg('Please select a customer.');
        return;
      }
      customerId = invForm.customer_id;
    } else if (invTargetType === 'commercial') {
      if (!invForm.commercial_client_id) {
        setErrorMsg('Please select a commercial client.');
        return;
      }
      commercialClientId = invForm.commercial_client_id;
    } else if (invTargetType === 'amc') {
      const amc = amcContracts.find((a) => a.id === invForm.amc_contract_id);
      if (!amc) {
        setErrorMsg('Please select an AMC contract.');
        return;
      }
      amcContractId = amc.id;
      commercialClientId = amc.commercial_client_id;
    }

    const { data: createdInv, error: invErr } = await supabase
      .from('invoices')
      .insert({
        invoice_number: '',
        booking_id: bookingId,
        amc_contract_id: amcContractId,
        customer_id: customerId,
        commercial_client_id: commercialClientId,
        service_charge: invForm.service_charge,
        material_charge: invForm.material_charge,
        discount: invForm.discount,
        tax_rate: invForm.tax_rate,
        notes: invForm.notes || null,
        created_by: profile?.id,
      })
      .select('id, invoice_number, service_charge')
      .single();

    if (invErr || !createdInv) {
      setErrorMsg(invErr?.message ?? 'Failed to create invoice.');
      return;
    }

    if (linkedBooking?.assigned_mechanic_id) {
      const { data: mech } = await supabase
        .from('staff_profiles')
        .select('commission_type, commission_value')
        .eq('id', linkedBooking.assigned_mechanic_id)
        .maybeSingle();

      if (mech) {
        const commAmt =
          mech.commission_type === 'percentage'
            ? Math.round((Number(createdInv.service_charge) * Number(mech.commission_value)) / 100)
            : Number(mech.commission_value);
        await supabase.from('mechanic_commissions').insert({
          booking_id: linkedBooking.id,
          mechanic_id: linkedBooking.assigned_mechanic_id,
          invoice_id: createdInv.id,
          commission_amount: commAmt,
          status: 'Pending',
        });
      }
    }

    setShowNewInv(false);
    setSuccessMsg(`Invoice ${createdInv.invoice_number} created.`);
    load();
  };

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal || payForm.amount <= 0) return;
    setErrorMsg(null);
    const { error } = await supabase.from('payments').insert({
      receipt_number: '',
      invoice_id: payModal.id,
      amount: payForm.amount,
      payment_method: payForm.payment_method,
      reference_no: payForm.reference_no || null,
      collected_for: 'EKVANT AC SERVICE',
      recorded_by: profile?.id,
    });
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setPayModal(null);
    setSuccessMsg('Payment recorded under EKVANT AC SERVICE.');
    load();
  };

  const markCommissionPaid = async (c: MechanicCommission) => {
    setErrorMsg(null);
    const { error } = await supabase
      .from('mechanic_commissions')
      .update({
        status: 'Paid',
        payout_date: new Date().toISOString().slice(0, 10),
        paid_by: profile?.id,
      })
      .eq('id', c.id);
    if (error) setErrorMsg(error.message);
    else load();
  };

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (expForm.amount <= 0) {
      setErrorMsg('Expense amount must be greater than 0.');
      return;
    }
    const { error } = await supabase.from('expenses').insert({
      ...expForm,
      recorded_by: profile?.id,
    });
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setExpForm({ ...expForm, description: '', amount: 0 });
    setSuccessMsg('Business expense recorded.');
    load();
  };

  const totalCollected = payments.reduce((s, p) => s + Number(p.amount), 0);
  const totalExpenses = expenses.reduce((s, x) => s + Number(x.amount), 0);
  const totalPending = invoices.filter((i) => i.status !== 'Void').reduce((s, i) => s + Number(i.pending_amount), 0);

  const downloadInvoicePdf = (inv: Invoice) => {
    exportInvoicePdf(inv);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Total Revenue Collected</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-600">{formatINR(totalCollected)}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Pending Invoices</p>
          <p className="mt-1 text-xl font-extrabold text-rose-600">{formatINR(totalPending)}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Business Expenses</p>
          <p className="mt-1 text-xl font-extrabold text-amber-600">{formatINR(totalExpenses)}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Estimated Profit</p>
          <p className="mt-1 text-xl font-extrabold text-ekvant-navy">{formatINR(totalCollected - totalExpenses)}</p>
        </div>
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

      <div className="flex flex-wrap gap-2">
        {(['invoices', 'commissions', 'expenses'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-xl px-4 py-2 text-xs font-bold capitalize ${
              tab === t ? 'bg-ekvant-royal text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'invoices' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowNewInv(!showNewInv)}
              className="inline-flex items-center gap-1 rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white hover:bg-ekvant-navy"
            >
              <Plus className="h-4 w-4" />
              Create Customer Invoice
            </button>
          </div>

          {showNewInv && (
            <form onSubmit={createInvoice} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">Invoice Linked To</label>
                  <select
                    value={invTargetType}
                    onChange={(e) => setInvTargetType(e.target.value as typeof invTargetType)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="booking">Booking ({bookings.length})</option>
                    <option value="customer">Direct Customer ({customers.length})</option>
                    <option value="commercial">Commercial Client ({commercialClients.length})</option>
                    <option value="amc">AMC Contract ({amcContracts.length})</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  {invTargetType === 'booking' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">Select Booking *</label>
                      {bookings.length === 0 ? (
                        <p className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          No bookings found yet. Create a booking first or switch &ldquo;Invoice Linked To&rdquo; above.
                        </p>
                      ) : (
                        <select
                          value={invForm.booking_id}
                          onChange={(e) => setInvForm({ ...invForm, booking_id: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                          required
                        >
                          <option value="">Select Booking...</option>
                          {bookings.map((b) => (
                            <option key={b.id} value={b.id}>{b.booking_code} ({b.service_type})</option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}

                  {invTargetType === 'customer' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">Select Customer *</label>
                      {customers.length === 0 ? (
                        <p className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          No customers exist yet. Add a booking or customer first.
                        </p>
                      ) : (
                        <select
                          value={invForm.customer_id}
                          onChange={(e) => {
                            const cid = e.target.value;
                            setInvForm({ ...invForm, customer_id: cid });
                            const custBooking = bookings.find((b) => b.customer_id === cid);
                            if (custBooking) autofillFromBooking(custBooking.id);
                          }}
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                          required
                        >
                          <option value="">Select Customer (Invoice Pending)...</option>
                          {customers
                            .filter((c) => !invoices.some((inv) => inv.customer_id === c.id))
                            .map((c) => (
                              <option key={c.id} value={c.id}>{c.full_name} ({c.mobile})</option>
                            ))}
                        </select>
                      )}
                    </div>
                  )}

                  {invTargetType === 'commercial' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">Select Commercial Client *</label>
                      {commercialClients.length === 0 ? (
                        <p className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          No commercial clients exist yet. Add one in Commercial &amp; AC Inventory first.
                        </p>
                      ) : (
                        <select
                          value={invForm.commercial_client_id}
                          onChange={(e) => setInvForm({ ...invForm, commercial_client_id: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                          required
                        >
                          <option value="">Select Commercial Client...</option>
                          {commercialClients.map((c) => (
                            <option key={c.id} value={c.id}>{c.org_name}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}

                  {invTargetType === 'amc' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">Select AMC Contract *</label>
                      {amcContracts.length === 0 ? (
                        <p className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          No AMC contracts exist yet. Create one in AMC Contracts first.
                        </p>
                      ) : (
                        <select
                          value={invForm.amc_contract_id}
                          onChange={(e) => setInvForm({ ...invForm, amc_contract_id: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                          required
                        >
                          <option value="">Select AMC Contract...</option>
                          {amcContracts.map((a) => (
                            <option key={a.id} value={a.id}>{a.contract_code} ({formatINR(a.contract_amount)})</option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">Service Charge (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={invForm.service_charge}
                    onChange={(e) => setInvForm({ ...invForm, service_charge: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">Material Charge (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={invForm.material_charge}
                    onChange={(e) => setInvForm({ ...invForm, material_charge: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">Discount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={invForm.discount}
                    onChange={(e) => setInvForm({ ...invForm, discount: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ekvant-surface px-4 py-3 text-xs">
                <span>
                  Subtotal: <strong>{formatINR(previewTotals.subtotal)}</strong> • Invoice Total:{' '}
                  <strong className="text-sm text-ekvant-navy">{formatINR(previewTotals.totalAmount)}</strong>
                </span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowNewInv(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold">
                    Cancel
                  </button>
                  <button type="submit" className="rounded-xl bg-ekvant-royal px-5 py-2 text-xs font-semibold text-white hover:bg-ekvant-navy">
                    Generate Invoice
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {invoices.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 shadow-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-ekvant-royal">{inv.invoice_number}</span>
                    <StatusBadge status={inv.status} />
                  </div>
                  <p className="text-xs text-slate-600">
                    {inv.customer?.full_name || inv.commercial_client?.org_name || 'Customer'} • {inv.booking?.booking_code || ''} • {formatDate(inv.invoice_date)}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-ekvant-navy">
                    Total: {formatINR(inv.total_amount)} • Paid: {formatINR(inv.paid_amount)} • Pending: {formatINR(inv.pending_amount)}
                  </p>
                  {inv.notes && (
                    <p className="mt-0.5 text-[11px] text-slate-600">{inv.notes}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {inv.pending_amount > 0 && inv.status !== 'Void' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayModal(inv);
                        setPayForm({ amount: inv.pending_amount, payment_method: 'UPI', reference_no: '' });
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <IndianRupee className="h-3.5 w-3.5" />
                      Record Payment
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => downloadInvoicePdf(inv)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ekvant-navy"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Delete invoice ${inv.invoice_number}? Booking & customer details will remain safe.`)) return;
                      const { error } = await supabase.from('invoices').delete().eq('id', inv.id);
                      if (error) setErrorMsg(error.message);
                      else {
                        setSuccessMsg(`Invoice ${inv.invoice_number} deleted.`);
                        load();
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    title="Delete Invoice Only"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
            {invoices.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No invoices generated yet.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'commissions' && (
        <div className="space-y-3">
          {commissions.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 shadow-sm">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-ekvant-navy">{c.mechanic?.full_name}</span>
                  <StatusBadge status={c.status} />
                </div>
                <p className="text-xs text-slate-600">
                  Booking {c.booking?.booking_code} ({c.booking?.service_type}) • Amount: <strong>{formatINR(c.commission_amount)}</strong>
                </p>
              </div>
              {c.status !== 'Paid' && (
                <button
                  type="button"
                  onClick={() => markCommissionPaid(c)}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Payout Paid
                </button>
              )}
            </div>
          ))}
          {commissions.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              No mechanic commissions recorded yet.
            </div>
          )}
        </div>
      )}

      {tab === 'expenses' && (
        <div className="space-y-4">
          <form onSubmit={addExpense} className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Expense Date</label>
              <input type="date" required value={expForm.expense_date} onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Category</label>
              <input type="text" required placeholder="Fuel, Tools, Ads..." value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Description</label>
              <input type="text" required placeholder="Details" value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Amount (₹)</label>
              <input type="number" min={1} required placeholder="0" value={expForm.amount || ''} onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
            </div>
            <div className="flex items-end">
              <button type="submit" className="w-full rounded-xl bg-ekvant-royal px-4 py-2.5 text-xs font-semibold text-white">Add Expense</button>
            </div>
          </form>

          <div className="space-y-2">
            {expenses.map((ex) => (
              <div key={ex.id} className="flex items-center justify-between rounded-xl border bg-white p-4 text-xs">
                <div>
                  <p className="font-bold text-ekvant-navy">{ex.category} — {ex.description}</p>
                  <p className="text-slate-500">{formatDate(ex.expense_date)} • {ex.payment_method}</p>
                </div>
                <span className="text-sm font-extrabold text-rose-600">{formatINR(ex.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={recordPayment} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-ekvant-navy">Record Payment for EKVANT AC SERVICE</h3>
            <p className="text-xs text-slate-500">Invoice: {payModal.invoice_number} (Pending {formatINR(payModal.pending_amount)})</p>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Payment Amount (₹)</label>
              <input
                type="number"
                min={1}
                max={payModal.pending_amount}
                required
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })}
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Payment Method</label>
              <select
                value={payForm.payment_method}
                onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value as PaymentMethod })}
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
              >
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">UPI / Bank Reference No. (optional)</label>
              <input
                type="text"
                placeholder="Transaction ID"
                value={payForm.reference_no}
                onChange={(e) => setPayForm({ ...payForm, reference_no: e.target.value })}
                className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayModal(null)} className="rounded-xl border px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">Save Payment Receipt</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
