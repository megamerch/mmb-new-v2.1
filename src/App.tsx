import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import PrivateRoute from './components/PrivateRoute';
import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';

// Auth components
import SignIn from './components/Auth/SignIn';
import SignUp from './components/Auth/SignUp';
import ResetPassword from './components/Auth/ResetPassword';

// Page components
import Products from './pages/Products';
import Success from './pages/Success';
import Cancel from './pages/Cancel';
import OrderList from './components/Orders/OrderList';
import OrderForm from './components/Orders/OrderForm';
import OrderBasket from './components/Orders/OrderBasket';
import AdminDashboard from './components/Admin/AdminDashboard';
import UserManagement from './components/Admin/UserManagement';
import StockManagement from './components/Admin/StockManagement';
import AssetManagement from './components/Admin/AssetManagement';
import Settings from './components/Settings/Settings';
import Debug from './pages/Debug';
import MyFiles from './pages/MyFiles';
import Calculator from './pages/Calculator';
import SavedCalculations from './pages/SavedCalculations';
import GangSheetBuilderPage from './pages/GangSheetBuilder';
import QRCodePage from './pages/QRCodePage';
import CustomerFiles from './pages/CustomerFiles';
import AdminResources from './pages/AdminResources';
import CustomerFeedbackPage from './pages/CustomerFeedback';
import VersionIndicator from './components/VersionIndicator';

// Component to handle root route based on user role
const RootRedirect: React.FC = () => {
  const { profile, loading } = useAuth();

  console.log('RootRedirect: Checking role redirect', {
    loading,
    hasProfile: !!profile,
    isAdmin: profile?.is_admin,
  });

  // Wait for profile to load before redirecting
  if (loading) {
    console.log('RootRedirect: Still loading, showing spinner');
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (profile?.is_admin) {
    console.log('RootRedirect: Admin user, redirecting to /admin');
    return <Navigate to="/admin" replace />;
  }

  console.log('RootRedirect: Regular user, showing order form');
  return (
    <Layout>
      <OrderForm />
    </Layout>
  );
};

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Router>
          <VersionIndicator />
          <Routes>
          {/* Public routes */}
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/success" element={<Success />} />
          <Route path="/cancel" element={<Cancel />} />

          {/* Root and Dashboard - redirects based on role */}
          <Route path="/" element={
            <PrivateRoute>
              <RootRedirect />
            </PrivateRoute>
          } />

          <Route path="/dashboard" element={
            <PrivateRoute>
              <RootRedirect />
            </PrivateRoute>
          } />

          {/* User-only routes - regular users can create and view orders */}
          <Route path="/orders/new" element={
            <PrivateRoute>
              <Layout>
                <ErrorBoundary>
                  <OrderForm />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/orders" element={
            <PrivateRoute>
              <Layout>
                <ErrorBoundary>
                  <OrderList />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/products" element={
            <PrivateRoute>
              <Layout>
                <Products />
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/basket" element={
            <PrivateRoute>
              <Layout>
                <OrderBasket />
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/files" element={
            <PrivateRoute>
              <Layout>
                <ErrorBoundary>
                  <MyFiles />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/calculator" element={
            <PrivateRoute>
              <Layout>
                <ErrorBoundary>
                  <Calculator />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/gang-sheet-builder" element={
            <PrivateRoute>
              <Layout>
                <ErrorBoundary>
                  <GangSheetBuilderPage />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/saved-calculations" element={
            <PrivateRoute>
              <Layout>
                <SavedCalculations />
              </Layout>
            </PrivateRoute>
          } />

          {/* Admin-only routes */}
          <Route path="/admin" element={
            <PrivateRoute adminOnly>
              <Layout>
                <ErrorBoundary>
                  <AdminDashboard />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/admin/users" element={
            <PrivateRoute adminOnly>
              <Layout>
                <ErrorBoundary>
                  <UserManagement />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/debug" element={
            <PrivateRoute adminOnly>
              <Layout>
                <ErrorBoundary>
                  <Debug />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/admin/qr-code" element={
            <PrivateRoute adminOnly>
              <Layout>
                <ErrorBoundary>
                  <QRCodePage />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/admin/customer-files" element={
            <PrivateRoute adminOnly>
              <Layout>
                <ErrorBoundary>
                  <CustomerFiles />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/admin/resources" element={
            <PrivateRoute adminOnly>
              <Layout>
                <AdminResources />
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/admin/feedback" element={
            <PrivateRoute adminOnly>
              <Layout>
                <ErrorBoundary>
                  <CustomerFeedbackPage />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/admin/stock-management" element={
            <PrivateRoute adminOnly>
              <Layout>
                <ErrorBoundary>
                  <StockManagement />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          <Route path="/admin/asset-management" element={
            <PrivateRoute adminOnly>
              <Layout>
                <ErrorBoundary>
                  <AssetManagement />
                </ErrorBoundary>
              </Layout>
            </PrivateRoute>
          } />

          {/* Settings - available to non-admin users only */}
          <Route path="/settings" element={
            <PrivateRoute>
              <Layout>
                <Settings />
              </Layout>
            </PrivateRoute>
          } />

          {/* Catch all route */}
          <Route path="*" element={<Navigate to="/signin" replace />} />
          </Routes>
        </Router>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
