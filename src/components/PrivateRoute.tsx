import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from './LoadingSpinner';

interface PrivateRouteProps {
  children: React.ReactNode;
  adminOnly?: boolean;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ children, adminOnly = false }) => {
  const { user, loading, profile } = useAuth();

  console.log('PrivateRoute check:', {
    loading,
    hasUser: !!user,
    userId: user?.id,
    hasProfile: !!profile,
    isAdmin: profile?.is_admin,
    adminOnly
  });

  if (loading) {
    console.log('PrivateRoute: Still loading auth state');
    return <LoadingSpinner fullScreen />;
  }

  if (!user) {
    console.log('PrivateRoute: No user, redirecting to signin');
    return <Navigate to="/signin" replace />;
  }

  // For admin routes, wait for profile to load
  if (adminOnly) {
    if (!profile) {
      console.log('PrivateRoute: Waiting for profile to load for admin check');
      return <LoadingSpinner fullScreen />;
    }

    if (!profile.is_admin) {
      console.log('PrivateRoute: Admin required but user is not admin, redirecting to orders');
      return <Navigate to="/orders/new" replace />;
    }
  }

  console.log('PrivateRoute: Access granted');
  return <>{children}</>;
};

export default PrivateRoute;