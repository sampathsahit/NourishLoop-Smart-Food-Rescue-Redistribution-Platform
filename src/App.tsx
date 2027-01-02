import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { PlatformProvider } from './contexts/PlatformContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { ToastContainer } from './components/common/SharedPanels';
import { NotificationsPage } from './components/common/NotificationPanel';

// Preserved Homepage
import { HomePage } from './pages/HomePage';
import { NearbyPlacesPage } from './pages/NearbyPlacesPage';

// Auth & Public Routes
import { LoginPage } from './pages/auth/LoginPage';
import { AdminLoginPage } from './pages/auth/AdminLoginPage';
import { SelectRolePage } from './pages/auth/SelectRolePage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage, PendingVerificationPage, VerifyAccountPage } from './pages/auth/RecoveryPages';

// Donor Routes
import {
  DonorAnalyticsPage,
  DonorCreateDonationPage,
  DonorDashboardPage,
  DonorDonationDetailPage,
  DonorDonationsPage,
  DonorHistoryPage,
  DonorLayout,
  DonorPickupsPage,
  DonorProfilePage,
  DonorSettingsPage,
} from './pages/donor/DonorPages';
import { NearbyNgosPage } from './pages/donor/NearbyNgosPage';

// Receiver (NGO) Routes
import {
  ReceiverAnalyticsPage,
  ReceiverClaimsPage,
  ReceiverDashboardPage,
  ReceiverDistributionPage,
  ReceiverDonationDetailPage,
  ReceiverExplorePage,
  ReceiverFoodRequestsPage,
  ReceiverInventoryPage,
  ReceiverLayout,
  ReceiverProfilePage,
  ReceiverSettingsPage,
} from './pages/receiver/ReceiverPages';
import { ReceiverLocationPage } from './pages/receiver/ReceiverLocationPage';

// Delivery Partner Routes
import {
  DeliveryActivePage,
  DeliveryAvailabilityPage,
  DeliveryDashboardPage,
  DeliveryDocumentsPage,
  DeliveryEarningsPage,
  DeliveryHistoryPage,
  DeliveryLayout,
  DeliveryMissionDetailPage,
  DeliveryMissionsPage,
  DeliveryProfilePage,
  DeliveryRoutePage,
  DeliverySettingsPage,
} from './pages/delivery/DeliveryPages';

// Admin & Trust Verification Routes
import {
  AdminAnalyticsPage,
  AdminAuditLogsPage,
  AdminClaimsPage,
  AdminComplaintsPage,
  AdminDashboardPage,
  AdminDeliveriesPage,
  AdminDonationsPage,
  AdminLayout,
  AdminReportsPage,
  AdminSettingsPage,
  AdminUserDirectoryPage,
  AdminVerificationsPage,
} from './pages/admin/AdminPages';
import { AdminGeospatialPage } from './pages/admin/AdminGeospatialPage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <PlatformProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes — Existing Homepage Preserved Untouched */}
            <Route path="/" element={<HomePage />} />
            <Route path="/nearby" element={<NearbyPlacesPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/select-role" element={<SelectRolePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/register/:role" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/verify-account" element={<VerifyAccountPage />} />
            <Route path="/pending-verification" element={<PendingVerificationPage />} />

            {/* Donor nested routes */}
            <Route
              path="/donor"
              element={
                <ProtectedRoute allowedRoles={['donor']}>
                  <DonorLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DonorDashboardPage />} />
              <Route path="create-donation" element={<DonorCreateDonationPage />} />
              <Route path="donations" element={<DonorDonationsPage />} />
              <Route path="donations/:id" element={<DonorDonationDetailPage />} />
              <Route path="nearby-ngos" element={<NearbyNgosPage />} />
              <Route path="pickups" element={<DonorPickupsPage />} />
              <Route path="history" element={<DonorHistoryPage />} />
              <Route path="analytics" element={<DonorAnalyticsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<DonorProfilePage />} />
              <Route path="settings" element={<DonorSettingsPage />} />
            </Route>

            {/* Receiver (NGO) nested routes */}
            <Route
              path="/receiver"
              element={
                <ProtectedRoute allowedRoles={['receiver']}>
                  <ReceiverLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<ReceiverDashboardPage />} />
              <Route path="explore" element={<ReceiverExplorePage />} />
              <Route path="donations/:id" element={<ReceiverDonationDetailPage />} />
              <Route path="claims" element={<ReceiverClaimsPage />} />
              <Route path="distribution" element={<ReceiverDistributionPage />} />
              <Route path="inventory" element={<ReceiverInventoryPage />} />
              <Route path="food-requests" element={<ReceiverFoodRequestsPage />} />
              <Route path="analytics" element={<ReceiverAnalyticsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ReceiverProfilePage />} />
              <Route path="location" element={<ReceiverLocationPage />} />
              <Route path="settings" element={<ReceiverSettingsPage />} />
            </Route>

            {/* Delivery Partner nested routes */}
            <Route
              path="/delivery"
              element={
                <ProtectedRoute allowedRoles={['delivery']}>
                  <DeliveryLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DeliveryDashboardPage />} />
              <Route path="missions" element={<DeliveryMissionsPage />} />
              <Route path="missions/:id" element={<DeliveryMissionDetailPage />} />
              <Route path="active-delivery" element={<DeliveryActivePage />} />
              <Route path="route" element={<DeliveryRoutePage />} />
              <Route path="history" element={<DeliveryHistoryPage />} />
              <Route path="earnings" element={<DeliveryEarningsPage />} />
              <Route path="availability" element={<DeliveryAvailabilityPage />} />
              <Route path="documents" element={<DeliveryDocumentsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<DeliveryProfilePage />} />
              <Route path="settings" element={<DeliverySettingsPage />} />
            </Route>

            {/* Admin nested routes (strictly restricted to role 'admin') */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="verifications" element={<AdminVerificationsPage />} />
              <Route path="users" element={<AdminUserDirectoryPage title="All Registered Users" />} />
              <Route path="donors" element={<AdminUserDirectoryPage roleFilter="donor" title="Food Donors Directory" />} />
              <Route path="receivers" element={<AdminUserDirectoryPage roleFilter="receiver" title="NGOs & Charitable Trusts" />} />
              <Route path="delivery-partners" element={<AdminUserDirectoryPage roleFilter="delivery" title="Delivery Partners Directory" />} />
              <Route path="donations" element={<AdminDonationsPage />} />
              <Route path="deliveries" element={<AdminDeliveriesPage />} />
              <Route path="claims" element={<AdminClaimsPage />} />
              <Route path="complaints" element={<AdminComplaintsPage />} />
              <Route path="analytics" element={<AdminAnalyticsPage />} />
              <Route path="map" element={<AdminGeospatialPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="audit-logs" element={<AdminAuditLogsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastContainer />
        </BrowserRouter>
      </PlatformProvider>
    </MotionConfig>
  );
}
