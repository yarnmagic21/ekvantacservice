export type StaffRole = 'owner_admin' | 'customer_care' | 'mechanic';
export type MechanicAvailability = 'Available' | 'Assigned' | 'In Field' | 'On Break' | 'Inactive';
export type BookingStatus =
  | 'New Booking'
  | 'Customer Care Confirmation'
  | 'Confirmed'
  | 'Technician Assigned'
  | 'Accepted'
  | 'On The Way'
  | 'Work Started'
  | 'Completed'
  | 'Cancelled'
  | 'Rescheduled';

export type ServiceType = 'AC Installation' | 'AC Servicing';
export type AcType = 'Split' | 'Window';
export type CommercialCategory =
  | 'Hotel'
  | 'Hospital'
  | 'Marriage Garden'
  | 'Factory'
  | 'Office'
  | 'School'
  | 'Mall'
  | 'Shop'
  | 'Other';
export type AcCondition = 'Good' | 'Needs Service' | 'Critical' | 'Out of Order';
export type AmcStatus = 'Active' | 'Expiring Soon' | 'Expired' | 'Renewed' | 'Cancelled';
export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Online';
export type InvoiceStatus = 'Unpaid' | 'Partial' | 'Paid' | 'Void';
export type CommissionStatus = 'Pending' | 'Approved' | 'Paid';
export type TicketPriority = 'Normal' | 'High' | 'Urgent';
export type TicketStatus = 'Open' | 'In Progress' | 'Forwarded to Admin' | 'Resolved';

export interface StaffProfile {
  id: string;
  role: StaffRole;
  full_name: string;
  mobile: string;
  address: string | null;
  experience_years: number;
  skills: string[];
  service_area: string | null;
  joining_date: string | null;
  photo_url: string | null;
  availability_status: MechanicAvailability;
  commission_type: 'fixed' | 'percentage';
  commission_value: number;
  is_active: boolean;
  created_at: string;
}

export interface Customer {
  id: string;
  full_name: string;
  mobile: string;
  email: string | null;
  address: string;
  area: string;
  landmark: string | null;
  next_service_reminder_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface Booking {
  id: string;
  booking_code: string;
  customer_id: string;
  alternate_mobile: string | null;
  commercial_client_id: string | null;
  ac_unit_id: string | null;
  service_type: ServiceType;
  ac_brand: string;
  ac_type: AcType;
  unit_count: number;
  address: string;
  area: string;
  landmark: string | null;
  preferred_date: string;
  preferred_slot: string;
  notes: string | null;
  customer_photo_url: string | null;
  source: string;
  status: BookingStatus;
  assigned_mechanic_id: string | null;
  confirmed_by: string | null;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  rescheduled_date: string | null;
  rescheduled_slot: string | null;
  estimated_price?: number | null;
  estimated_price_note?: string | null;
  customer_quote_response?: 'pending' | 'accepted' | 'declined' | null;
  customer_quote_responded_at?: string | null;
  created_at: string;
  updated_at: string;
  customer?: Customer;
  mechanic?: Pick<StaffProfile, 'id' | 'full_name' | 'mobile' | 'availability_status'> | null;
}

export interface BookingJobDetails {
  id: string;
  booking_id: string;
  mechanic_id: string;
  before_photo_urls: string[];
  after_photo_urls: string[];
  parts_used: Array<{ name: string; qty: number; cost: number }>;
  completion_notes: string | null;
  customer_confirmation_name: string | null;
  customer_confirmed: boolean;
  customer_confirmed_at: string | null;
  started_at: string | null;
  completed_at: string | null;
}

export interface CommercialClient {
  id: string;
  org_name: string;
  business_category: CommercialCategory;
  contact_person: string;
  mobile: string;
  email: string | null;
  address: string;
  building_floor_details: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AcInventoryUnit {
  id: string;
  ac_code: string;
  commercial_client_id: string;
  building: string | null;
  floor: string | null;
  room_location: string | null;
  brand: string;
  model: string | null;
  ac_type: AcType;
  capacity: string;
  serial_number: string | null;
  installation_date: string | null;
  warranty_expiry: string | null;
  last_service_date: string | null;
  next_service_date: string | null;
  condition: AcCondition;
  photo_urls: string[];
  notes: string | null;
  commercial_client?: Pick<CommercialClient, 'id' | 'org_name' | 'business_category'>;
}

export interface AmcContract {
  id: string;
  contract_code: string;
  commercial_client_id: string;
  start_date: string;
  end_date: string;
  ac_units_count: number;
  included_visits: number;
  service_frequency: string;
  contract_amount: number;
  payment_schedule: string;
  document_url: string | null;
  status: AmcStatus;
  notes: string | null;
  commercial_client?: Pick<CommercialClient, 'id' | 'org_name' | 'contact_person' | 'mobile'>;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  invoice_date: string;
  booking_id: string | null;
  amc_contract_id: string | null;
  customer_id: string | null;
  commercial_client_id: string | null;
  service_charge: number;
  material_charge: number;
  discount: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  pending_amount: number;
  status: InvoiceStatus;
  notes: string | null;
  created_at: string;
  customer?: Pick<Customer, 'full_name' | 'mobile'> | null;
  commercial_client?: Pick<CommercialClient, 'org_name' | 'mobile'> | null;
  booking?: Pick<Booking, 'booking_code' | 'service_type'> | null;
}

export interface PaymentRecord {
  id: string;
  receipt_number: string;
  invoice_id: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_no: string | null;
  paid_at: string;
  collected_for: string;
  notes: string | null;
}

export interface MechanicCommission {
  id: string;
  booking_id: string;
  mechanic_id: string;
  invoice_id: string | null;
  commission_amount: number;
  status: CommissionStatus;
  payout_date: string | null;
  payout_reference: string | null;
  notes: string | null;
  created_at: string;
  booking?: Pick<Booking, 'booking_code' | 'service_type' | 'preferred_date'>;
  mechanic?: Pick<StaffProfile, 'full_name' | 'mobile'>;
}

export interface Expense {
  id: string;
  expense_date: string;
  category: string;
  description: string;
  amount: number;
  payment_method: PaymentMethod;
  is_void: boolean;
  created_at: string;
}

export interface ServiceCatalogItem {
  id: string;
  service_type: ServiceType;
  ac_type: AcType;
  title_en: string;
  title_hi: string;
  base_price: number;
  description_en: string;
  description_hi: string;
}

export interface CompanySettings {
  id: string;
  business_name: string;
  parent_company: string;
  logo_url: string;
  phone: string;
  whatsapp: string;
  email: string;
  location: string;
  gst_number: string | null;
  default_tax_rate: number;
  invoice_prefix: string;
  service_areas: string[];
  service_catalog: ServiceCatalogItem[];
  whatsapp_provider_configured: boolean;
  sms_provider_configured: boolean;
}
