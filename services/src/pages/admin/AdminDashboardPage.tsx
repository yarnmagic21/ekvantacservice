import { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck2,
  Wrench,
  Users,
  Building2,
  IndianRupee,
  AlertTriangle,
  AirVent,
  TrendingUp,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { formatINR } from '../../lib/formatters';
import { QrBookingCard } from '../../components/QrBookingCard';

export function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [kpi, setKpi] = useState({
    totalBookings: 0,
    todayBookings: 0,
    pendingBookings: 0,
    completedBookings: 0,
    cancelledBookings: 0,
    availableMechanics: 0,
    mechanicsInField: 0,
    totalCustomers: 0,
    commercialClients: 0,
    totalAcUnits: 0,
    todayCollection: 0,
    monthlyRevenue: 0,
    pendingPayments: 0,
    totalExpenses: 0,
    estimatedProfit: 0,
    amcRenewalsDue: 0,
  });

  const load = useCallback(async () => {
      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
      const monthStart = `${todayStr.slice(0, 7)}-01`;
      const in30Days = new Date(now.getTime() + 30 * 86400000).toISOString().slice(0, 10);

      const [
        bookingsRes,
        staffRes,
        customersRes,
        commRes,
        acRes,
        paymentsRes,
        invoicesRes,
        expensesRes,
        amcRes,
      ] = await Promise.all([
        supabase.from('bookings').select('id, status, preferred_date'),
        supabase.from('staff_profiles').select('id, role, availability_status, is_active'),
        supabase.from('customers').select('id', { count: 'exact', head: true }),
        supabase.from('commercial_clients').select('id', { count: 'exact', head: true }),
        supabase.from('ac_inventory').select('id', { count: 'exact', head: true }),
        supabase.from('payments').select('amount, paid_at'),
        supabase.from('invoices').select('pending_amount, status'),
        supabase.from('expenses').select('amount, expense_date, is_void').eq('is_void', false),
        supabase.from('amc_contracts').select('id, end_date, status'),
      ]);

      const bList = bookingsRes.data ?? [];
      const mechList = (staffRes.data ?? []).filter((s) => s.role === 'mechanic' && s.is_active);
      const payList = paymentsRes.data ?? [];
      const invList = invoicesRes.data ?? [];
      const expList = expensesRes.data ?? [];
      const amcList = amcRes.data ?? [];

      const todayCollection = payList
        .filter((p) => (p.paid_at ?? '').slice(0, 10) === todayStr)
        .reduce((s, p) => s + Number(p.amount), 0);

      const monthlyRevenue = payList
        .filter((p) => (p.paid_at ?? '').slice(0, 10) >= monthStart)
        .reduce((s, p) => s + Number(p.amount), 0);

      const pendingPayments = invList
        .filter((i) => i.status !== 'Void')
        .reduce((s, i) => s + Number(i.pending_amount), 0);

      const monthlyExpenses = expList
        .filter((e) => (e.expense_date ?? '') >= monthStart)
        .reduce((s, e) => s + Number(e.amount), 0);

      const totalExpensesAll = expList.reduce((s, e) => s + Number(e.amount), 0);
      const totalRevenueAll = payList.reduce((s, p) => s + Number(p.amount), 0);

      setKpi({
        totalBookings: bList.length,
        todayBookings: bList.filter((b) => b.preferred_date === todayStr).length,
        pendingBookings: bList.filter((b) => !['Completed', 'Cancelled'].includes(b.status)).length,
        completedBookings: bList.filter((b) => b.status === 'Completed').length,
        cancelledBookings: bList.filter((b) => b.status === 'Cancelled').length,
        availableMechanics: mechList.filter((m) => m.availability_status === 'Available').length,
        mechanicsInField: mechList.filter((m) => ['Assigned', 'In Field'].includes(m.availability_status)).length,
        totalCustomers: customersRes.count ?? 0,
        commercialClients: commRes.count ?? 0,
        totalAcUnits: acRes.count ?? 0,
        todayCollection,
        monthlyRevenue,
        pendingPayments,
        totalExpenses: monthlyExpenses,
        estimatedProfit: totalRevenueAll - totalExpensesAll,
        amcRenewalsDue: amcList.filter((a) => a.end_date <= in30Days && a.status !== 'Cancelled').length,
      });
      setLoading(false);
    }, []);

  useEffect(() => {
    load();
  }, [load]);

  useRealtimeSync(
    ['bookings', 'staff_profiles', 'customers', 'commercial_clients', 'ac_inventory', 'payments', 'invoices', 'expenses', 'amc_contracts'],
    load,
  );

  if (loading) return <p className="text-sm text-slate-500">Loading business dashboard...</p>;

  const statCards = [
    { label: 'Total Bookings', value: kpi.totalBookings, icon: <CalendarCheck2 className="h-4 w-4 text-ekvant-royal" /> },
    { label: "Today's Bookings", value: kpi.todayBookings, icon: <CalendarCheck2 className="h-4 w-4 text-ekvant-cyan" /> },
    { label: 'Pending Bookings', value: kpi.pendingBookings, icon: <AlertTriangle className="h-4 w-4 text-amber-500" /> },
    { label: 'Completed Bookings', value: kpi.completedBookings, icon: <CalendarCheck2 className="h-4 w-4 text-emerald-600" /> },
    { label: 'Cancelled Bookings', value: kpi.cancelledBookings, icon: <AlertTriangle className="h-4 w-4 text-rose-500" /> },
    { label: 'Available Mechanics', value: kpi.availableMechanics, icon: <Wrench className="h-4 w-4 text-emerald-600" /> },
    { label: 'Mechanics in Field', value: kpi.mechanicsInField, icon: <Wrench className="h-4 w-4 text-amber-600" /> },
    { label: 'Total Customers', value: kpi.totalCustomers, icon: <Users className="h-4 w-4 text-ekvant-royal" /> },
    { label: 'Commercial Clients', value: kpi.commercialClients, icon: <Building2 className="h-4 w-4 text-ekvant-navy" /> },
    { label: 'AC Units Managed', value: kpi.totalAcUnits, icon: <AirVent className="h-4 w-4 text-ekvant-cyan" /> },
    { label: "Today's Collection", value: formatINR(kpi.todayCollection), icon: <IndianRupee className="h-4 w-4 text-emerald-600" /> },
    { label: 'Monthly Revenue', value: formatINR(kpi.monthlyRevenue), icon: <IndianRupee className="h-4 w-4 text-ekvant-royal" /> },
    { label: 'Pending Payments', value: formatINR(kpi.pendingPayments), icon: <AlertTriangle className="h-4 w-4 text-rose-600" /> },
    { label: 'Monthly Expenses', value: formatINR(kpi.totalExpenses), icon: <IndianRupee className="h-4 w-4 text-amber-600" /> },
    { label: 'Estimated Profit (Net)', value: formatINR(kpi.estimatedProfit), icon: <TrendingUp className="h-4 w-4 text-emerald-600" /> },
    { label: 'AMC Renewals Due (30d)', value: kpi.amcRenewalsDue, icon: <AlertTriangle className="h-4 w-4 text-purple-600" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{card.label}</span>
              {card.icon}
            </div>
            <p className="mt-2 text-xl font-extrabold text-ekvant-navy">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-ekvant-navy">Owner Control Summary</h2>
          <p className="mt-1 text-sm text-slate-600">
            All payments are tracked strictly under EKVANT AC SERVICE. Use the sidebar modules to dispatch mechanics, manage commercial AC inventories &amp; AMCs, review Customer Care escalations, and export PDF/CSV reports.
          </p>
        </div>
        <QrBookingCard compact />
      </div>
    </div>
  );
}
