import { useEffect, useState } from 'react';
import { Plus, Search, Trash2, UserCheck, History, CalendarClock, AlertCircle, CheckCircle2, IndianRupee, MessageCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import {
  AC_BRANDS,
  AC_TYPES,
  BOOKING_STATUSES,
  SIMPLE_BOOKING_STATUSES,
  SERVICE_TYPES,
  TIME_SLOTS,
} from '../../lib/constants';
import { buildWhatsAppLink, formatDate, formatDateTime, formatINR, isValidIndianMobile, normalizeMobile } from '../../lib/formatters';
import type { Booking, BookingStatus, StaffProfile } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmModal } from '../../components/ConfirmModal';

export function AdminBookingsPage() {
  const { profile } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [mechanics, setMechanics] = useState<StaffProfile[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newForm, setNewForm] = useState({
    customer_name: '',
    mobile: '',
    alternate_mobile: '',
    service_type: 'AC Servicing' as 'AC Installation' | 'AC Servicing',
    ac_brand: 'Voltas',
    ac_type: 'Split' as 'Split' | 'Window',
    unit_count: 1,
    address: '',
    area: '',
    landmark: '',
    preferred_date: new Date().toISOString().slice(0, 10),
    preferred_slot: TIME_SLOTS[0] as string,
    notes: '',
  });

  const [assignModal, setAssignModal] = useState<Booking | null>(null);
  const [selectedMechanicId, setSelectedMechanicId] = useState('');
  const [rescheduleModal, setRescheduleModal] = useState<Booking | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState<string>(TIME_SLOTS[0]);
  const [quoteModal, setQuoteModal] = useState<Booking | null>(null);
  const [quotePrice, setQuotePrice] = useState('');
  const [quoteNote, setQuoteNote] = useState('');
  const [quoteSaving, setQuoteSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Booking | null>(null);
  const [historyModal, setHistoryModal] = useState<{
    booking: Booking;
    items: Array<{ to_status: string; changed_by_role: string; note: string | null; created_at: string }>;
  } | null>(null);

  const load = async () => {
    setLoading(true);
    const [bRes, mRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('*, customer:customers(*), mechanic:staff_profiles!bookings_assigned_mechanic_id_fkey(id, full_name, mobile, availability_status)')
        .order('created_at', { ascending: false }),
      supabase.from('staff_profiles').select('*').eq('role', 'mechanic').eq('is_active', true).order('full_name'),
    ]);
    setBookings((bRes.data as unknown as Booking[]) ?? []);
    setMechanics((mRes.data as StaffProfile[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  useRealtimeSync(['bookings', 'staff_profiles', 'customers', 'booking_status_history'], load);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const mobile = normalizeMobile(newForm.mobile);
    if (!isValidIndianMobile(mobile)) {
      setErrorMsg('Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }
    const cleanAlt = newForm.alternate_mobile.trim() ? normalizeMobile(newForm.alternate_mobile) : null;
    if (cleanAlt && !isValidIndianMobile(cleanAlt)) {
      setErrorMsg('Alternate mobile number must be a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }

    const { data: existing, error: lookupErr } = await supabase.from('customers').select('id').eq('mobile', mobile).maybeSingle();
    if (lookupErr) {
      setErrorMsg(lookupErr.message);
      return;
    }
    let customerId = existing?.id;
    if (!customerId) {
      const { data: created, error: custErr } = await supabase
        .from('customers')
        .insert({
          full_name: newForm.customer_name,
          mobile,
          address: newForm.address,
          area: newForm.area,
          landmark: newForm.landmark || null,
          created_by: profile?.id,
        })
        .select('id')
        .single();
      if (custErr) {
        setErrorMsg(custErr.message);
        return;
      }
      customerId = created?.id;
    }
    if (!customerId) return;

    const { data: createdBooking, error: bookErr } = await supabase
      .from('bookings')
      .insert({
        booking_code: '',
        customer_id: customerId,
        alternate_mobile: cleanAlt,
        service_type: newForm.service_type,
        ac_brand: newForm.ac_brand,
        ac_type: newForm.ac_type,
        unit_count: newForm.unit_count,
        address: newForm.address,
        area: newForm.area,
        landmark: newForm.landmark || null,
        preferred_date: newForm.preferred_date,
        preferred_slot: newForm.preferred_slot,
        notes: newForm.notes || null,
        source: 'admin',
        status: 'Confirmed',
        confirmed_by: profile?.id,
      })
      .select('id, booking_code')
      .single();

    if (bookErr || !createdBooking) {
      setErrorMsg(bookErr?.message ?? 'Failed to create booking.');
      return;
    }

    await supabase.from('booking_status_history').insert({
      booking_id: createdBooking.id,
      to_status: 'Confirmed',
      changed_by: profile?.id,
      changed_by_role: 'owner_admin',
      note: 'Created directly by Admin',
    });

    setShowCreate(false);
    setSuccessMsg(`Booking ${createdBooking.booking_code} created.`);
    load();
  };

  const assignMechanic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModal || !selectedMechanicId) return;
    await supabase
      .from('bookings')
      .update({ assigned_mechanic_id: selectedMechanicId, status: 'Technician Assigned' })
      .eq('id', assignModal.id);

    await supabase.from('booking_status_history').insert({
      booking_id: assignModal.id,
      from_status: assignModal.status,
      to_status: 'Technician Assigned',
      changed_by: profile?.id,
      changed_by_role: 'owner_admin',
      note: 'Technician assigned by Admin',
    });

    setAssignModal(null);
    setSelectedMechanicId('');
    load();
  };

  const changeStatus = async (booking: Booking, nextStatus: BookingStatus) => {
    await supabase.from('bookings').update({ status: nextStatus }).eq('id', booking.id);
    await supabase.from('booking_status_history').insert({
      booking_id: booking.id,
      from_status: booking.status,
      to_status: nextStatus,
      changed_by: profile?.id,
      changed_by_role: 'owner_admin',
      note: `Status updated by Admin`,
    });
    load();
  };

  const saveReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleModal || !rescheduleDate) return;
    await supabase
      .from('bookings')
      .update({
        status: 'Rescheduled',
        rescheduled_date: rescheduleDate,
        rescheduled_slot: rescheduleSlot,
      })
      .eq('id', rescheduleModal.id);

    await supabase.from('booking_status_history').insert({
      booking_id: rescheduleModal.id,
      from_status: rescheduleModal.status,
      to_status: 'Rescheduled',
      changed_by: profile?.id,
      changed_by_role: 'owner_admin',
      note: `Rescheduled to ${rescheduleDate} (${rescheduleSlot})`,
    });
    setRescheduleModal(null);
    load();
  };

  const buildQuoteWhatsAppUrl = (b: Booking, price: number, noteText?: string | null) => {
    const mobile = b.customer?.mobile ?? '';
    const trackUrl = `${window.location.origin}/track?code=${encodeURIComponent(b.booking_code)}&mobile=${encodeURIComponent(mobile)}`;
    const notePart = noteText ? ` (${noteText})` : '';
    const msg =
      `Namaste ${b.customer?.full_name || 'Customer'}, EKVANT AC SERVICE se aapki Booking ${b.booking_code} (${b.service_type} - ${b.ac_brand}) ki approximate cost ${formatINR(price)}${notePart} lagegi. ` +
      `Kya aap booking continue karna chahte hain? Neeche diye link par click karke YES ya NO confirm karein: ${trackUrl}`;
    return buildWhatsAppLink(mobile, msg);
  };

  const saveQuote = async (e: React.FormEvent, sendWhatsApp: boolean) => {
    e.preventDefault();
    if (!quoteModal) return;
    const numericPrice = Number(quotePrice);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setErrorMsg('Enter a valid approximate price greater than 0.');
      return;
    }

    setQuoteSaving(true);
    setErrorMsg(null);
    const cleanNote = quoteNote.trim() || null;

    const { error: updErr } = await supabase
      .from('bookings')
      .update({
        estimated_price: numericPrice,
        estimated_price_note: cleanNote,
        customer_quote_response: 'pending',
        customer_quote_responded_at: null,
      })
      .eq('id', quoteModal.id);

    if (updErr) {
      setQuoteSaving(false);
      setErrorMsg(updErr.message);
      return;
    }

    await supabase.from('booking_status_history').insert({
      booking_id: quoteModal.id,
      from_status: quoteModal.status,
      to_status: quoteModal.status,
      changed_by: profile?.id,
      changed_by_role: 'owner_admin',
      note: `Approximate cost shared: ${formatINR(numericPrice)}${cleanNote ? ` (${cleanNote})` : ''}`,
    });

    if (sendWhatsApp && quoteModal.customer?.mobile) {
      window.open(buildQuoteWhatsAppUrl(quoteModal, numericPrice, cleanNote), '_blank', 'noopener,noreferrer');
    }

    setQuoteSaving(false);
    setSuccessMsg(`Approximate price ${formatINR(numericPrice)} saved for ${quoteModal.booking_code}.`);
    setQuoteModal(null);
    load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await supabase.from('bookings').delete().eq('id', deleteTarget.id);
    setDeleteTarget(null);
    load();
  };

  const viewHistory = async (booking: Booking) => {
    const { data } = await supabase
      .from('booking_status_history')
      .select('to_status, changed_by_role, note, created_at')
      .eq('booking_id', booking.id)
      .order('created_at', { ascending: true });
    setHistoryModal({ booking, items: (data as typeof historyModal extends { items: infer T } ? T : never) ?? [] });
  };

  const filtered = bookings.filter((b) => {
    const okStatus = statusFilter === 'ALL' || b.status === statusFilter;
    const q = search.trim().toLowerCase();
    const okQ =
      !q ||
      b.booking_code.toLowerCase().includes(q) ||
      (b.customer?.full_name ?? '').toLowerCase().includes(q) ||
      (b.customer?.mobile ?? '').includes(q);
    return okStatus && okQ;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ekvant-navy">Booking Dispatch &amp; Management</h2>
          <p className="text-xs text-slate-500">Create, assign/reassign mechanics, reschedule, cancel, or delete bookings.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white hover:bg-ekvant-navy"
        >
          <Plus className="h-4 w-4" />
          New Booking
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
          <input
            type="text"
            required
            placeholder="Customer Name"
            value={newForm.customer_name}
            onChange={(e) => setNewForm({ ...newForm, customer_name: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="tel"
            required
            maxLength={10}
            placeholder="10-digit Mobile"
            value={newForm.mobile}
            onChange={(e) => setNewForm({ ...newForm, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="tel"
            maxLength={10}
            placeholder="Alternate Mobile (Optional)"
            value={newForm.alternate_mobile}
            onChange={(e) => setNewForm({ ...newForm, alternate_mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            value={newForm.service_type}
            onChange={(e) => setNewForm({ ...newForm, service_type: e.target.value as 'AC Installation' | 'AC Servicing' })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            {SERVICE_TYPES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={newForm.ac_brand}
            onChange={(e) => setNewForm({ ...newForm, ac_brand: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            {AC_BRANDS.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <select
            value={newForm.ac_type}
            onChange={(e) => setNewForm({ ...newForm, ac_type: e.target.value as 'Split' | 'Window' })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            {AC_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            value={newForm.unit_count}
            onChange={(e) => setNewForm({ ...newForm, unit_count: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            placeholder="Units"
          />
          <input
            type="text"
            required
            placeholder="Complete Address"
            value={newForm.address}
            onChange={(e) => setNewForm({ ...newForm, address: e.target.value })}
            className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="City / Area / Locality"
            value={newForm.area}
            onChange={(e) => setNewForm({ ...newForm, area: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="date"
            required
            value={newForm.preferred_date}
            onChange={(e) => setNewForm({ ...newForm, preferred_date: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <select
            value={newForm.preferred_slot}
            onChange={(e) => setNewForm({ ...newForm, preferred_slot: e.target.value })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            {TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>{slot}</option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">
              Create Booking
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Booking ID, customer, mobile..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All Statuses</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading bookings...</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => (
            <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-ekvant-royal">{b.booking_code}</span>
                    <StatusBadge status={b.status} />
                    <span className="text-xs font-medium text-slate-600">
                      {b.service_type} • {b.ac_brand} ({b.ac_type} × {b.unit_count})
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {b.customer?.full_name} ({b.customer?.mobile})
                    {b.alternate_mobile && <span className="ml-2 text-xs font-medium text-slate-600">• Alt: {b.alternate_mobile}</span>}
                  </p>
                  <p className="text-xs text-slate-600">{b.address}, {b.area}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Slot: {formatDate(b.rescheduled_date || b.preferred_date)} ({b.rescheduled_slot || b.preferred_slot})
                    {b.mechanic ? ` • Assigned: ${b.mechanic.full_name} (${b.mechanic.availability_status})` : ' • Unassigned'}
                  </p>
                  {b.rejection_reason && (
                    <p className="mt-1 text-xs font-medium text-rose-600">Last Mechanic Rejection: {b.rejection_reason}</p>
                  )}
                  {b.estimated_price != null && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-800">
                        <IndianRupee className="h-3 w-3" />
                        Approx Cost: {formatINR(b.estimated_price)}
                        {b.estimated_price_note ? ` (${b.estimated_price_note})` : ''}
                      </span>
                      {b.customer_quote_response === 'accepted' && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                          Customer Said YES — Ready to Assign
                        </span>
                      )}
                      {b.customer_quote_response === 'declined' && (
                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-bold text-rose-800">
                          Customer Said NO (Declined)
                        </span>
                      )}
                      {(!b.customer_quote_response || b.customer_quote_response === 'pending') && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">
                          Waiting Customer Yes/No
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setQuoteModal(b);
                      setQuotePrice(b.estimated_price != null ? String(b.estimated_price) : '');
                      setQuoteNote(b.estimated_price_note ?? '');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                  >
                    <IndianRupee className="h-3.5 w-3.5" />
                    {b.estimated_price != null ? 'Edit Approx Price' : 'Approx Price & Quote'}
                  </button>
                  {b.estimated_price != null && b.customer?.mobile && (
                    <a
                      href={buildQuoteWhatsAppUrl(b, Number(b.estimated_price), b.estimated_price_note)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp Quote
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAssignModal(b);
                      setSelectedMechanicId(b.assigned_mechanic_id || mechanics[0]?.id || '');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-ekvant-royal px-3 py-1.5 text-xs font-semibold text-white hover:bg-ekvant-navy"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    {b.assigned_mechanic_id ? 'Reassign' : 'Assign Mechanic'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRescheduleModal(b);
                      setRescheduleDate(b.preferred_date);
                      setRescheduleSlot(b.preferred_slot);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    Reschedule
                  </button>
                  <select
                    value={b.status}
                    onChange={(e) => changeStatus(b, e.target.value as BookingStatus)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    {!SIMPLE_BOOKING_STATUSES.includes(b.status as (typeof SIMPLE_BOOKING_STATUSES)[number]) && (
                      <option value={b.status}>{b.status}</option>
                    )}
                    {SIMPLE_BOOKING_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => viewHistory(b)}
                    className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                    title="View Status History"
                  >
                    <History className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(b)}
                    className="rounded-xl border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                    title="Delete Booking"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {assignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={assignMechanic} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-ekvant-navy">Assign Mechanic to {assignModal.booking_code}</h3>
            <select
              required
              value={selectedMechanicId}
              onChange={(e) => setSelectedMechanicId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            >
              <option value="">Select Mechanic...</option>
              {mechanics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name} ({m.availability_status}) — {m.service_area || 'All Areas'}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAssignModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">
                Confirm Assignment
              </button>
            </div>
          </form>
        </div>
      )}

      {rescheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={saveReschedule} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-ekvant-navy">Reschedule {rescheduleModal.booking_code}</h3>
            <input
              type="date"
              required
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={rescheduleSlot}
              onChange={(e) => setRescheduleSlot(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>{slot}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRescheduleModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">
                Save Reschedule
              </button>
            </div>
          </form>
        </div>
      )}

      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-ekvant-navy">History: {historyModal.booking.booking_code}</h3>
              <button type="button" onClick={() => setHistoryModal(null)} className="rounded-lg border px-3 py-1 text-xs">
                Close
              </button>
            </div>
            <div className="mt-4 space-y-2.5 max-h-80 overflow-y-auto">
              {historyModal.items.map((h, i) => (
                <div key={i} className="rounded-xl bg-ekvant-surface p-3 text-xs">
                  <p className="font-bold text-ekvant-navy">{h.to_status} <span className="font-normal text-slate-500">({h.changed_by_role})</span></p>
                  {h.note && <p className="text-slate-600">{h.note}</p>}
                  <p className="text-[11px] text-slate-400">{formatDateTime(h.created_at)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {quoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={(e) => saveQuote(e, true)} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-ekvant-navy">
                Approximate Cost Quote — {quoteModal.booking_code}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Set approx service/repairing cost for {quoteModal.customer?.full_name} and send on WhatsApp so customer can confirm Yes/No.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Approximate Price (₹) *</label>
              <input
                type="number"
                required
                min={1}
                step="1"
                value={quotePrice}
                onChange={(e) => setQuotePrice(e.target.value)}
                placeholder="e.g. 1200"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Cost Breakdown / Note (Optional)</label>
              <input
                type="text"
                value={quoteNote}
                onChange={(e) => setQuoteNote(e.target.value)}
                placeholder="e.g. Servicing + gas top-up approx"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuoteModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={quoteSaving}
                onClick={(e) => saveQuote(e, false)}
                className="rounded-xl border border-ekvant-royal px-4 py-2 text-xs font-semibold text-ekvant-royal hover:bg-ekvant-surface disabled:opacity-60"
              >
                Save Only
              </button>
              <button
                type="submit"
                disabled={quoteSaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {quoteSaving ? 'Saving...' : 'Save & Send WhatsApp'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Booking?"
        message={`Permanently delete booking ${deleteTarget?.booking_code}? Only delete spam or duplicate entries; use Cancelled for real customer cancellations.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
