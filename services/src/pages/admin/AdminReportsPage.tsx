import { useState } from 'react';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { exportTableToPdf, exportToCsv } from '../../lib/exports';

type ReportKey =
  | 'bookings'
  | 'technician_performance'
  | 'customer_history'
  | 'care_performance'
  | 'income_expense'
  | 'pending_payments'
  | 'commissions'
  | 'commercial_inventory'
  | 'amc';

const REPORT_TYPES: Array<{ key: ReportKey; label: string }> = [
  { key: 'bookings', label: 'Daily / Weekly / Monthly Bookings' },
  { key: 'technician_performance', label: 'Technician-wise Performance' },
  { key: 'customer_history', label: 'Customer-wise Service History' },
  { key: 'care_performance', label: 'Customer Care Activity Performance' },
  { key: 'income_expense', label: 'Income & Expense Report' },
  { key: 'pending_payments', label: 'Pending Payment Report' },
  { key: 'commissions', label: 'Commission & Payout Report' },
  { key: 'commercial_inventory', label: 'Commercial AC Inventory Report' },
  { key: 'amc', label: 'AMC Contracts Report' },
];

export function AdminReportsPage() {
  const [active, setActive] = useState<ReportKey>('bookings');
  const [fromDate, setFromDate] = useState(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<(string | number)[][]>([]);
  const [loading, setLoading] = useState(false);

  const runReport = async (key: ReportKey) => {
    setActive(key);
    setLoading(true);

    if (key === 'bookings') {
      const { data } = await supabase
        .from('bookings')
        .select('booking_code, service_type, ac_brand, ac_type, unit_count, area, preferred_date, status')
        .gte('preferred_date', fromDate)
        .lte('preferred_date', toDate)
        .order('preferred_date', { ascending: false });
      setHeaders(['Booking ID', 'Service', 'AC', 'Units', 'Area', 'Date', 'Status']);
      setRows((data ?? []).map((r) => [r.booking_code, r.service_type, `${r.ac_brand} ${r.ac_type}`, r.unit_count, r.area, r.preferred_date, r.status]));
    } else if (key === 'technician_performance') {
      const [mRes, bRes] = await Promise.all([
        supabase.from('staff_profiles').select('id, full_name, mobile').eq('role', 'mechanic'),
        supabase.from('bookings').select('assigned_mechanic_id, status'),
      ]);
      setHeaders(['Mechanic', 'Mobile', 'Assigned', 'Completed', 'Cancelled']);
      setRows(
        (mRes.data ?? []).map((m) => {
          const mine = (bRes.data ?? []).filter((b) => b.assigned_mechanic_id === m.id);
          return [
            m.full_name,
            m.mobile,
            mine.length,
            mine.filter((b) => b.status === 'Completed').length,
            mine.filter((b) => b.status === 'Cancelled').length,
          ];
        }),
      );
    } else if (key === 'customer_history') {
      const { data } = await supabase
        .from('bookings')
        .select('booking_code, service_type, preferred_date, status, customer:customers(full_name, mobile, area)');
      setHeaders(['Customer', 'Mobile', 'Area', 'Booking ID', 'Service', 'Date', 'Status']);
      setRows(
        (data ?? []).map((r: Record<string, unknown>) => {
          const c = r.customer as { full_name?: string; mobile?: string; area?: string } | null;
          return [c?.full_name ?? '', c?.mobile ?? '', c?.area ?? '', String(r.booking_code), String(r.service_type), String(r.preferred_date), String(r.status)];
        }),
      );
    } else if (key === 'care_performance') {
      const [sRes, cRes] = await Promise.all([
        supabase.from('staff_profiles').select('id, full_name, mobile').eq('role', 'customer_care'),
        supabase.from('call_logs').select('staff_id, created_at'),
      ]);
      setHeaders(['Customer Care Staff', 'Mobile', 'Total Calls Logged']);
      setRows((sRes.data ?? []).map((s) => [s.full_name, s.mobile, (cRes.data ?? []).filter((c) => c.staff_id === s.id).length]));
    } else if (key === 'income_expense') {
      const [pRes, eRes] = await Promise.all([
        supabase.from('payments').select('receipt_number, amount, payment_method, paid_at'),
        supabase.from('expenses').select('category, description, amount, expense_date').eq('is_void', false),
      ]);
      setHeaders(['Type', 'Reference / Category', 'Date', 'Amount (INR)']);
      const incomeRows = (pRes.data ?? []).map((p) => ['Income', `${p.receipt_number} (${p.payment_method})`, String(p.paid_at).slice(0, 10), Number(p.amount)]);
      const expRows = (eRes.data ?? []).map((e) => ['Expense', `${e.category}: ${e.description}`, e.expense_date, -Number(e.amount)]);
      setRows([...incomeRows, ...expRows]);
    } else if (key === 'pending_payments') {
      const { data } = await supabase
        .from('invoices')
        .select('invoice_number, invoice_date, total_amount, paid_amount, pending_amount, status')
        .gt('pending_amount', 0)
        .neq('status', 'Void');
      setHeaders(['Invoice #', 'Date', 'Total', 'Paid', 'Pending', 'Status']);
      setRows((data ?? []).map((i) => [i.invoice_number, i.invoice_date, i.total_amount, i.paid_amount, i.pending_amount, i.status]));
    } else if (key === 'commissions') {
      const { data } = await supabase
        .from('mechanic_commissions')
        .select('commission_amount, status, payout_date, mechanic:staff_profiles!mechanic_commissions_mechanic_id_fkey(full_name), booking:bookings(booking_code)');
      setHeaders(['Mechanic', 'Booking ID', 'Commission', 'Status', 'Payout Date']);
      setRows(
        (data ?? []).map((c: Record<string, unknown>) => [
          (c.mechanic as { full_name?: string } | null)?.full_name ?? '',
          (c.booking as { booking_code?: string } | null)?.booking_code ?? '',
          Number(c.commission_amount),
          String(c.status),
          String(c.payout_date ?? 'Pending'),
        ]),
      );
    } else if (key === 'commercial_inventory') {
      const { data } = await supabase
        .from('ac_inventory')
        .select('ac_code, brand, ac_type, capacity, next_service_date, condition, commercial_client:commercial_clients(org_name)');
      setHeaders(['AC ID', 'Client', 'Brand/Type', 'Capacity', 'Next Service', 'Condition']);
      setRows(
        (data ?? []).map((u: Record<string, unknown>) => [
          String(u.ac_code),
          (u.commercial_client as { org_name?: string } | null)?.org_name ?? '',
          `${u.brand} ${u.ac_type}`,
          String(u.capacity),
          String(u.next_service_date ?? '—'),
          String(u.condition),
        ]),
      );
    } else if (key === 'amc') {
      const { data } = await supabase
        .from('amc_contracts')
        .select('contract_code, start_date, end_date, ac_units_count, contract_amount, status, commercial_client:commercial_clients(org_name)');
      setHeaders(['Contract #', 'Client', 'Start', 'End', 'Units', 'Amount', 'Status']);
      setRows(
        (data ?? []).map((a: Record<string, unknown>) => [
          String(a.contract_code),
          (a.commercial_client as { org_name?: string } | null)?.org_name ?? '',
          String(a.start_date),
          String(a.end_date),
          Number(a.ac_units_count),
          Number(a.contract_amount),
          String(a.status),
        ]),
      );
    }

    setLoading(false);
  };

  const handleExportCsv = () => {
    const objects = rows.map((row) =>
      Object.fromEntries(headers.map((h, idx) => [h, row[idx]])),
    );
    exportToCsv(`ekvant-report-${active}.csv`, objects);
  };

  const handleExportPdf = () => {
    const title = REPORT_TYPES.find((r) => r.key === active)?.label ?? 'Report';
    exportTableToPdf(title, `Date Range: ${fromDate} to ${toDate}`, headers, rows, `ekvant-report-${active}.pdf`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ekvant-navy">Business Reports &amp; Exports (PDF / CSV)</h2>
          <p className="text-xs text-slate-500">Generate operational, financial, commercial AC, and AMC reports.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-ekvant-navy disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1 rounded-xl bg-ekvant-royal px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            <FileDown className="h-4 w-4" />
            Export PDF
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-white p-4">
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-xl border px-3 py-1.5 text-xs" />
        <span className="text-xs text-slate-500">to</span>
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-xl border px-3 py-1.5 text-xs" />
        <div className="flex flex-wrap gap-1.5">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.key}
              type="button"
              onClick={() => runReport(rt.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                active === rt.key ? 'bg-ekvant-navy text-white' : 'bg-ekvant-surface text-slate-700 hover:bg-slate-200'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Generating report...</p>
        ) : headers.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">Select any report type above to generate results.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 font-semibold text-slate-600">
                {headers.map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, idx) => (
                <tr key={idx}>
                  {row.map((cell, cIdx) => <td key={cIdx} className="px-4 py-2.5">{String(cell)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
