const STATUS_STYLES: Record<string, string> = {
  'New Booking': 'bg-sky-100 text-sky-800 border-sky-200',
  'Customer Care Confirmation': 'bg-indigo-100 text-indigo-800 border-indigo-200',
  Confirmed: 'bg-blue-100 text-blue-800 border-blue-200',
  'Technician Assigned': 'bg-violet-100 text-violet-800 border-violet-200',
  Accepted: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  'On The Way': 'bg-amber-100 text-amber-800 border-amber-200',
  'Work Started': 'bg-orange-100 text-orange-800 border-orange-200',
  Completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Cancelled: 'bg-rose-100 text-rose-800 border-rose-200',
  Rescheduled: 'bg-purple-100 text-purple-800 border-purple-200',
  Available: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Assigned: 'bg-blue-100 text-blue-800 border-blue-200',
  'In Field': 'bg-amber-100 text-amber-800 border-amber-200',
  'On Break': 'bg-slate-100 text-slate-700 border-slate-200',
  Inactive: 'bg-rose-100 text-rose-800 border-rose-200',
  Paid: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Partial: 'bg-amber-100 text-amber-800 border-amber-200',
  Unpaid: 'bg-rose-100 text-rose-800 border-rose-200',
  Void: 'bg-slate-200 text-slate-700 border-slate-300',
  Pending: 'bg-amber-100 text-amber-800 border-amber-200',
  Approved: 'bg-blue-100 text-blue-800 border-blue-200',
  Urgent: 'bg-rose-100 text-rose-800 border-rose-200',
  High: 'bg-orange-100 text-orange-800 border-orange-200',
  Normal: 'bg-slate-100 text-slate-700 border-slate-200',
  Resolved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Forwarded to Admin': 'bg-purple-100 text-purple-800 border-purple-200',
  Open: 'bg-sky-100 text-sky-800 border-sky-200',
  'In Progress': 'bg-amber-100 text-amber-800 border-amber-200',
  Active: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Expiring Soon': 'bg-amber-100 text-amber-800 border-amber-200',
  Expired: 'bg-rose-100 text-rose-800 border-rose-200',
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {status}
    </span>
  );
}
