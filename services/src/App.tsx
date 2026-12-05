import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck2,
  Wrench,
  Headphones,
  Users,
  Building2,
  FileCheck2,
  IndianRupee,
  AlertCircle,
  BarChart3,
  Settings,
  ShieldAlert,
  History,
  Wallet,
} from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PortalLayout, type NavItem } from './components/PortalLayout';

import { PublicHomePage } from './pages/public/PublicHomePage';
import { BookServicePage } from './pages/public/BookServicePage';
import { TrackBookingPage } from './pages/public/TrackBookingPage';
import { StaffLoginPage } from './pages/auth/StaffLoginPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminMechanicsPage } from './pages/admin/AdminMechanicsPage';
import { AdminCustomerCarePage } from './pages/admin/AdminCustomerCarePage';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminCommercialPage } from './pages/admin/AdminCommercialPage';
import { AdminAmcPage } from './pages/admin/AdminAmcPage';
import { AdminFinancePage } from './pages/admin/AdminFinancePage';
import { AdminComplaintsPage } from './pages/admin/AdminComplaintsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';

import { CareDashboardPage } from './pages/care/CareDashboardPage';
import { CareBookingsPage } from './pages/care/CareBookingsPage';
import { CareCustomersPage } from './pages/care/CareCustomersPage';
import { CareComplaintsPage } from './pages/care/CareComplaintsPage';
import { CareFeedbackPage } from './pages/care/CareFeedbackPage';

import { MechanicDashboardPage } from './pages/mechanic/MechanicDashboardPage';
import { MechanicJobDetailPage } from './pages/mechanic/MechanicJobDetailPage';
import { MechanicHistoryPage } from './pages/mechanic/MechanicHistoryPage';
import { MechanicCommissionsPage } from './pages/mechanic/MechanicCommissionsPage';

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/admin/bookings', label: 'Bookings', icon: <CalendarCheck2 className="h-4 w-4" /> },
  { to: '/admin/mechanics', label: 'Mechanics', icon: <Wrench className="h-4 w-4" /> },
  { to: '/admin/care-staff', label: 'Customer Care Staff', icon: <Headphones className="h-4 w-4" /> },
  { to: '/admin/customers', label: 'Customers', icon: <Users className="h-4 w-4" /> },
  { to: '/admin/commercial', label: 'Commercial & AC Inventory', icon: <Building2 className="h-4 w-4" /> },
  { to: '/admin/amc', label: 'AMC Contracts', icon: <FileCheck2 className="h-4 w-4" /> },
  { to: '/admin/finance', label: 'Accounts & Finance', icon: <IndianRupee className="h-4 w-4" /> },
  { to: '/admin/complaints', label: 'Complaints & Feedback', icon: <AlertCircle className="h-4 w-4" /> },
  { to: '/admin/reports', label: 'Reports (PDF/CSV)', icon: <BarChart3 className="h-4 w-4" /> },
  { to: '/admin/settings', label: 'Company Settings', icon: <Settings className="h-4 w-4" /> },
  { to: '/admin/audit-logs', label: 'Audit & Messaging Logs', icon: <ShieldAlert className="h-4 w-4" /> },
];

const CARE_NAV: NavItem[] = [
  { to: '/care', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/care/bookings', label: 'Confirm Bookings', icon: <CalendarCheck2 className="h-4 w-4" /> },
  { to: '/care/customers', label: 'Customers & Reminders', icon: <Users className="h-4 w-4" /> },
  { to: '/care/complaints', label: 'Enquiries & Complaints', icon: <AlertCircle className="h-4 w-4" /> },
  { to: '/care/feedback', label: 'Feedback Calls', icon: <Headphones className="h-4 w-4" /> },
];

const MECHANIC_NAV: NavItem[] = [
  { to: '/mechanic', label: 'Assigned Jobs', icon: <Wrench className="h-4 w-4" />, end: true },
  { to: '/mechanic/history', label: 'Job History', icon: <History className="h-4 w-4" /> },
  { to: '/mechanic/commissions', label: 'My Commissions', icon: <Wallet className="h-4 w-4" /> },
];

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Customer Website & QR Booking */}
          <Route path="/" element={<PublicHomePage />} />
          <Route path="/book" element={<BookServicePage />} />
          <Route path="/track" element={<TrackBookingPage />} />
          <Route path="/staff/login" element={<StaffLoginPage />} />
          <Route path="/staff/reset-password" element={<ResetPasswordPage />} />

          {/* Owner / Super Admin Portal */}
          <Route element={<ProtectedRoute allowedRoles={['owner_admin']} />}>
            <Route
              path="/admin"
              element={
                <PortalLayout
                  portalTitle="Owner / Super Admin Console"
                  roleBadge="Owner / Super Admin"
                  navItems={ADMIN_NAV}
                />
              }
            >
              <Route index element={<AdminDashboardPage />} />
              <Route path="bookings" element={<AdminBookingsPage />} />
              <Route path="mechanics" element={<AdminMechanicsPage />} />
              <Route path="care-staff" element={<AdminCustomerCarePage />} />
              <Route path="customers" element={<AdminCustomersPage />} />
              <Route path="commercial" element={<AdminCommercialPage />} />
              <Route path="amc" element={<AdminAmcPage />} />
              <Route path="finance" element={<AdminFinancePage />} />
              <Route path="complaints" element={<AdminComplaintsPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="audit-logs" element={<AdminAuditLogsPage />} />
            </Route>
          </Route>

          {/* Customer Care Portal (Strictly Limited Access) */}
          <Route element={<ProtectedRoute allowedRoles={['customer_care']} />}>
            <Route
              path="/care"
              element={
                <PortalLayout
                  portalTitle="Customer Care Workspace"
                  roleBadge="Customer Care"
                  navItems={CARE_NAV}
                />
              }
            >
              <Route index element={<CareDashboardPage />} />
              <Route path="bookings" element={<CareBookingsPage />} />
              <Route path="customers" element={<CareCustomersPage />} />
              <Route path="complaints" element={<CareComplaintsPage />} />
              <Route path="feedback" element={<CareFeedbackPage />} />
            </Route>
          </Route>

          {/* Mechanic / Technician Portal (Own Assigned Jobs Only) */}
          <Route element={<ProtectedRoute allowedRoles={['mechanic']} />}>
            <Route
              path="/mechanic"
              element={
                <PortalLayout
                  portalTitle="Technician Field Portal"
                  roleBadge="Mechanic / Technician"
                  navItems={MECHANIC_NAV}
                />
              }
            >
              <Route index element={<MechanicDashboardPage />} />
              <Route path="jobs/:bookingId" element={<MechanicJobDetailPage />} />
              <Route path="history" element={<MechanicHistoryPage />} />
              <Route path="commissions" element={<MechanicCommissionsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
