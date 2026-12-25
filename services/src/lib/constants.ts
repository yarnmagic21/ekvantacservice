export const BUSINESS_INFO = {
  name: 'EKVANT AC SERVICE',
  parentCompany: 'EKVANT GROUP',
  footerBranding: 'Powered by EKVANT GROUP',
  location: 'Madhya Pradesh, India',
  phone: '9009718857',
  whatsapp: '9009718857',
  email: 'ekvantgroup.info@gmail.com',
  logoPath: '/ekvant-logo.jpg',
} as const;

export const SIMPLE_BOOKING_STATUSES = [
  'Confirmed',
  'Cancelled',
  'Completed',
  'Rescheduled',
] as const;

export const BOOKING_STATUSES = [
  'New Booking',
  'Customer Care Confirmation',
  'Confirmed',
  'Technician Assigned',
  'Accepted',
  'On The Way',
  'Work Started',
  'Completed',
  'Cancelled',
  'Rescheduled',
] as const;

export const MECHANIC_AVAILABILITY_STATUSES = [
  'Available',
  'Assigned',
  'In Field',
  'On Break',
  'Inactive',
] as const;

export const SERVICE_TYPES = ['AC Installation', 'AC Servicing'] as const;

export const AC_TYPES = ['Split', 'Window'] as const;

export const AC_BRANDS = [
  'Voltas',
  'LG',
  'Daikin',
  'Blue Star',
  'Hitachi',
  'Lloyd',
  'Samsung',
  'Carrier',
  'Godrej',
  'O General',
  'Panasonic',
  'Haier',
  'Other',
] as const;

export const TIME_SLOTS = [
  '09:00 AM - 11:00 AM',
  '11:00 AM - 01:00 PM',
  '01:00 PM - 03:00 PM',
  '03:00 PM - 05:00 PM',
  '05:00 PM - 07:00 PM',
] as const;

export const COMMERCIAL_CATEGORIES = [
  'Hotel',
  'Hospital',
  'Marriage Garden',
  'Factory',
  'Office',
  'School',
  'Mall',
  'Shop',
  'Other',
] as const;

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer', 'Online'] as const;

export const COMPLAINT_PRIORITIES = ['Normal', 'High', 'Urgent'] as const;
