import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { formatDateTime } from '../../lib/formatters';

interface AuditRow {
  id: string;
  actor_role: string | null;
  action: string;
  table_name: string;
  record_id: string;
  created_at: string;
}

interface NotificationRow {
  id: string;
  channel: string;
  recipient_mobile: string;
  template_key: string;
  delivery_status: string;
  error_message: string | null;
  created_at: string;
}

export function AdminAuditLogsPage() {
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);

  const loadLogs = useCallback(async () => {
    const [aRes, nRes] = await Promise.all([
      supabase.from('audit_logs').select('id, actor_role, action, table_name, record_id, created_at').order('created_at', { ascending: false }).limit(50),
      supabase.from('notification_logs').select('*').order('created_at', { ascending: false }).limit(30),
    ]);
    setAudits((aRes.data as AuditRow[]) ?? []);
    setNotifications((nRes.data as NotificationRow[]) ?? []);
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  useRealtimeSync(['bookings', 'staff_profiles', 'invoices', 'payments'], loadLogs);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-ekvant-navy">Security Audit Logs &amp; Messaging Status</h2>
        <p className="text-xs text-slate-500">Database-level audit trail and honest WhatsApp/SMS provider delivery logs.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-ekvant-navy">Important Activity Audit Log</h3>
          <div className="mt-3 space-y-2 max-h-[500px] overflow-y-auto">
            {audits.map((a) => (
              <div key={a.id} className="rounded-xl bg-ekvant-surface p-3 text-xs">
                <p className="font-bold text-ekvant-navy">
                  {a.action} on <span className="text-ekvant-royal">{a.table_name}</span>
                </p>
                <p className="text-slate-600">Role: {a.actor_role || 'system'} • Record: {a.record_id}</p>
                <p className="text-[11px] text-slate-400">{formatDateTime(a.created_at)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-ekvant-navy">Notification &amp; Messaging Logs</h3>
          <div className="mt-3 space-y-2 max-h-[500px] overflow-y-auto">
            {notifications.map((n) => (
              <div key={n.id} className="rounded-xl bg-ekvant-surface p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase text-ekvant-navy">{n.channel} → {n.recipient_mobile}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    n.delivery_status === 'sent'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {n.delivery_status}
                  </span>
                </div>
                {n.error_message && <p className="mt-1 text-[11px] text-rose-700">{n.error_message}</p>}
                <p className="mt-0.5 text-[11px] text-slate-400">{formatDateTime(n.created_at)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
