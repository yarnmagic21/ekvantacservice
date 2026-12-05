import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { StaffRole } from '../lib/types';

interface ProtectedRouteProps {
  allowedRoles: StaffRole[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { loading, session, profile } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ekvant-surface">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-ekvant-royal border-t-ekvant-cyan" />
          <p className="text-sm font-medium text-slate-600">Verifying secure session...</p>
        </div>
      </div>
    );
  }

  if (!session || !profile) {
    return <Navigate to="/staff/login" replace />;
  }

  if (!allowedRoles.includes(profile.role)) {
    const homeByRole: Record<StaffRole, string> = {
      owner_admin: '/admin',
      customer_care: '/care',
      mechanic: '/mechanic',
    };
    return <Navigate to={homeByRole[profile.role]} replace />;
  }

  return <Outlet />;
}
