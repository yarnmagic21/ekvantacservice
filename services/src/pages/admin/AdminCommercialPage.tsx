import { useEffect, useState } from 'react';
import { Plus, Upload, Download, Building2, AirVent } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { AC_TYPES, COMMERCIAL_CATEGORIES } from '../../lib/constants';
import { exportToCsv, parseSpreadsheetFile } from '../../lib/exports';
import { formatDate, normalizeMobile } from '../../lib/formatters';
import type { AcCondition, AcInventoryUnit, CommercialCategory, CommercialClient } from '../../lib/types';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminCommercialPage() {
  const [clients, setClients] = useState<CommercialClient[]>([]);
  const [units, setUnits] = useState<AcInventoryUnit[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('ALL');
  const [showAddClient, setShowAddClient] = useState(false);
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [clientForm, setClientForm] = useState({
    org_name: '',
    business_category: 'Hotel' as CommercialCategory,
    contact_person: '',
    mobile: '',
    email: '',
    address: '',
    building_floor_details: '',
  });

  const [unitForm, setUnitForm] = useState({
    commercial_client_id: '',
    building: '',
    floor: '',
    room_location: '',
    brand: 'Voltas',
    model: '',
    ac_type: 'Split' as 'Split' | 'Window',
    capacity: '1.5 Ton',
    serial_number: '',
    installation_date: '',
    warranty_expiry: '',
    last_service_date: '',
    next_service_date: '',
    condition: 'Good' as AcCondition,
  });

  const load = async () => {
    const [cRes, uRes] = await Promise.all([
      supabase.from('commercial_clients').select('*').order('org_name'),
      supabase.from('ac_inventory').select('*, commercial_client:commercial_clients(id, org_name, business_category)').order('created_at', { ascending: false }),
    ]);
    const cList = (cRes.data as CommercialClient[]) ?? [];
    setClients(cList);
    if (!unitForm.commercial_client_id && cList[0]) {
      setUnitForm((prev) => ({ ...prev, commercial_client_id: cList[0].id }));
    }
    setUnits((uRes.data as unknown as AcInventoryUnit[]) ?? []);
  };

  useEffect(() => {
    load();
  }, []);

  useRealtimeSync(['commercial_clients', 'ac_inventory'], load);

  const createClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const mobile = normalizeMobile(clientForm.mobile);
    if (!/^[0-9]{10}$/.test(mobile)) {
      setMsg(`Error: Mobile number must be 10 digits (entered ${mobile.length}).`);
      return;
    }
    const { error } = await supabase.from('commercial_clients').insert({
      ...clientForm,
      mobile,
      email: clientForm.email || null,
      building_floor_details: clientForm.building_floor_details || null,
    });
    if (error) {
      setMsg(`Error: ${error.message}`);
      return;
    }
    setShowAddClient(false);
    setClientForm({ org_name: '', business_category: 'Hotel', contact_person: '', mobile: '', email: '', address: '', building_floor_details: '' });
    load();
  };

  const createUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const { error } = await supabase.from('ac_inventory').insert({
      ac_code: '',
      commercial_client_id: unitForm.commercial_client_id,
      building: unitForm.building || null,
      floor: unitForm.floor || null,
      room_location: unitForm.room_location || null,
      brand: unitForm.brand,
      model: unitForm.model || null,
      ac_type: unitForm.ac_type,
      capacity: unitForm.capacity,
      serial_number: unitForm.serial_number || null,
      installation_date: unitForm.installation_date || null,
      warranty_expiry: unitForm.warranty_expiry || null,
      last_service_date: unitForm.last_service_date || null,
      next_service_date: unitForm.next_service_date || null,
      condition: unitForm.condition,
    });
    if (error) {
      setMsg(`Error: ${error.message}`);
      return;
    }
    setShowAddUnit(false);
    load();
  };

  const handleBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (selectedClientId === 'ALL' && clients.length === 0) {
      setMsg('Please add a commercial client first before importing AC inventory.');
      return;
    }
    const targetClientId = selectedClientId !== 'ALL' ? selectedClientId : clients[0].id;
    const rows = await parseSpreadsheetFile(file);
    const payload = rows
      .filter((r) => r.brand || r.Brand)
      .map((r) => ({
        ac_code: '',
        commercial_client_id: targetClientId,
        building: r.building || r.Building || null,
        floor: r.floor || r.Floor || null,
        room_location: r.room_location || r.Room || null,
        brand: r.brand || r.Brand || 'Voltas',
        model: r.model || r.Model || null,
        ac_type: (r.ac_type || r.Type) === 'Window' ? 'Window' : 'Split',
        capacity: r.capacity || r.Capacity || '1.5 Ton',
        serial_number: r.serial_number || r.Serial || null,
        condition: (['Good', 'Needs Service', 'Critical', 'Out of Order'].includes(r.condition)
          ? r.condition
          : 'Good') as AcCondition,
      }));

    if (payload.length === 0) {
      setMsg('No valid rows found. Include columns: brand, model, ac_type, capacity, building, floor, room_location, serial_number, condition.');
      return;
    }

    const { error } = await supabase.from('ac_inventory').insert(payload);
    setMsg(error ? `Import error: ${error.message}` : `Imported ${payload.length} AC units successfully.`);
    load();
  };

  const filteredUnits = selectedClientId === 'ALL' ? units : units.filter((u) => u.commercial_client_id === selectedClientId);

  const exportInventory = () => {
    exportToCsv(
      'ekvant-ac-inventory.csv',
      filteredUnits.map((u) => ({
        ac_code: u.ac_code,
        client: u.commercial_client?.org_name ?? '',
        building: u.building ?? '',
        floor: u.floor ?? '',
        room_location: u.room_location ?? '',
        brand: u.brand,
        model: u.model ?? '',
        ac_type: u.ac_type,
        capacity: u.capacity,
        serial_number: u.serial_number ?? '',
        last_service_date: u.last_service_date ?? '',
        next_service_date: u.next_service_date ?? '',
        condition: u.condition,
      })),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ekvant-navy">Commercial Clients &amp; AC Inventory</h2>
          <p className="text-xs text-slate-500">Manage hotels, hospitals, factories, offices, schools, marriage gardens &amp; bulk AC assets.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAddClient(!showAddClient)}
            className="inline-flex items-center gap-1 rounded-xl bg-ekvant-navy px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Add Commercial Client
          </button>
          <button
            type="button"
            onClick={() => setShowAddUnit(!showAddUnit)}
            className="inline-flex items-center gap-1 rounded-xl bg-ekvant-royal px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Add AC Unit
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-ekvant-navy">
            <Upload className="h-4 w-4" />
            Import CSV/Excel
            <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleBulkImport} />
          </label>
          <button
            type="button"
            onClick={exportInventory}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-ekvant-navy"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {msg && <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs text-sky-900">{msg}</div>}

      {showAddClient && (
        <form onSubmit={createClient} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
          <input type="text" required placeholder="Organization Name" value={clientForm.org_name} onChange={(e) => setClientForm({ ...clientForm, org_name: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <select value={clientForm.business_category} onChange={(e) => setClientForm({ ...clientForm, business_category: e.target.value as CommercialCategory })} className="rounded-xl border px-3 py-2 text-sm">
            {COMMERCIAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="text" required placeholder="Contact Person" value={clientForm.contact_person} onChange={(e) => setClientForm({ ...clientForm, contact_person: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="tel" required maxLength={10} placeholder="10-digit Mobile" value={clientForm.mobile} onChange={(e) => setClientForm({ ...clientForm, mobile: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="email" placeholder="Email" value={clientForm.email} onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="text" required placeholder="Address" value={clientForm.address} onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="text" placeholder="Building & Floor Details" value={clientForm.building_floor_details} onChange={(e) => setClientForm({ ...clientForm, building_floor_details: e.target.value })} className="sm:col-span-2 rounded-xl border px-3 py-2 text-sm" />
          <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">Save Client</button>
        </form>
      )}

      {showAddUnit && (
        <form onSubmit={createUnit} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-4">
          <select required value={unitForm.commercial_client_id} onChange={(e) => setUnitForm({ ...unitForm, commercial_client_id: e.target.value })} className="rounded-xl border px-3 py-2 text-sm">
            {clients.length === 0 ? <option value="">Add a commercial client first...</option> : clients.map((c) => <option key={c.id} value={c.id}>{c.org_name}</option>)}
          </select>
          <input type="text" placeholder="Building" value={unitForm.building} onChange={(e) => setUnitForm({ ...unitForm, building: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="text" placeholder="Floor" value={unitForm.floor} onChange={(e) => setUnitForm({ ...unitForm, floor: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="text" placeholder="Room / Location" value={unitForm.room_location} onChange={(e) => setUnitForm({ ...unitForm, room_location: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="text" required placeholder="Brand" value={unitForm.brand} onChange={(e) => setUnitForm({ ...unitForm, brand: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="text" placeholder="Model" value={unitForm.model} onChange={(e) => setUnitForm({ ...unitForm, model: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <select value={unitForm.ac_type} onChange={(e) => setUnitForm({ ...unitForm, ac_type: e.target.value as 'Split' | 'Window' })} className="rounded-xl border px-3 py-2 text-sm">
            {AC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <input type="text" placeholder="Capacity (e.g. 1.5 Ton)" value={unitForm.capacity} onChange={(e) => setUnitForm({ ...unitForm, capacity: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="text" placeholder="Serial Number" value={unitForm.serial_number} onChange={(e) => setUnitForm({ ...unitForm, serial_number: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="date" title="Installation Date" value={unitForm.installation_date} onChange={(e) => setUnitForm({ ...unitForm, installation_date: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <input type="date" title="Next Service Date" value={unitForm.next_service_date} onChange={(e) => setUnitForm({ ...unitForm, next_service_date: e.target.value })} className="rounded-xl border px-3 py-2 text-sm" />
          <button type="submit" className="rounded-xl bg-ekvant-royal px-4 py-2 text-xs font-semibold text-white">Save AC Unit</button>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {clients.map((c) => {
          const unitCount = units.filter((u) => u.commercial_client_id === c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedClientId(selectedClientId === c.id ? 'ALL' : c.id)}
              className={`rounded-2xl border p-4 text-left transition ${
                selectedClientId === c.id
                  ? 'border-ekvant-royal bg-ekvant-cyanSoft/30'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ekvant-royal">
                  <Building2 className="h-3.5 w-3.5" />
                  {c.business_category}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-ekvant-surface px-2 py-0.5 text-xs font-bold text-ekvant-navy">
                  <AirVent className="h-3 w-3" />
                  {unitCount} ACs
                </span>
              </div>
              <p className="mt-1.5 text-sm font-bold text-ekvant-navy">{c.org_name}</p>
              <p className="text-xs text-slate-600">{c.contact_person} • {c.mobile}</p>
            </button>
          );
        })}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
              <th className="px-4 py-3">AC ID</th>
              <th className="px-4 py-3">Client &amp; Location</th>
              <th className="px-4 py-3">Unit Details</th>
              <th className="px-4 py-3">Next Service</th>
              <th className="px-4 py-3">Condition</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredUnits.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-bold text-ekvant-royal">{u.ac_code}</td>
                <td className="px-4 py-3 text-xs">
                  <p className="font-semibold text-ekvant-navy">{u.commercial_client?.org_name}</p>
                  <p className="text-slate-500">{[u.building, u.floor, u.room_location].filter(Boolean).join(' • ') || '—'}</p>
                </td>
                <td className="px-4 py-3 text-xs">
                  {u.brand} {u.model} ({u.ac_type} • {u.capacity})
                  {u.serial_number && <p className="text-slate-400">SN: {u.serial_number}</p>}
                </td>
                <td className="px-4 py-3 text-xs">{formatDate(u.next_service_date)}</td>
                <td className="px-4 py-3"><StatusBadge status={u.condition} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
