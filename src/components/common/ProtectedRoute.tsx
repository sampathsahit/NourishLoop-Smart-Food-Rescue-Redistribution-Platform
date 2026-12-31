import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { usePlatform } from '../../contexts/PlatformContext';
import type { UserRole } from '../../types/platform';
import { getDashboardPath } from '../../utils/helpers';

export const ProtectedRoute: React.FC<{
  allowedRoles: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { currentUser } = usePlatform();
  const location = useLocation();

  if (!currentUser) {
    const loginPath = allowedRoles.includes('admin') && allowedRoles.length === 1 ? '/admin/login' : '/login';
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(currentUser.role)) {
    return <Navigate to={getDashboardPath(currentUser.role)} replace />;
  }

  return <>{children}</>;
};
