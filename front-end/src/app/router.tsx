import { createBrowserRouter } from 'react-router-dom'
import { ProtectedRoute } from '../features/auth/ProtectedRoute'
import { AppLayout } from '../layouts/AppLayout'
import { LandingPage } from '../pages/LandingPage'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { RegisterPage } from '../pages/RegisterPage'
import { AdminBookingsPage } from '../pages/admin/AdminBookingsPage'
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage'
import { AdminLocationsPage } from '../pages/admin/AdminLocationsPage'
import { AdminServicesPage } from '../pages/admin/AdminServicesPage'
import { AdminStaffPage } from '../pages/admin/AdminStaffPage'
import { BookServicePage } from '../pages/customer/BookServicePage'
import { CustomerBillingPage } from '../pages/customer/CustomerBillingPage'
import { CustomerBookingsPage } from '../pages/customer/CustomerBookingsPage'
import { CustomerDashboardPage } from '../pages/customer/CustomerDashboardPage'
import { PetsPage } from '../pages/customer/PetsPage'
import { StaffBookingDetailPage } from '../pages/staff/StaffBookingDetailPage'
import { StaffDashboardPage } from '../pages/staff/StaffDashboardPage'
import { OperationalInvoicesPage } from '../pages/staff/StaffInvoicesPage'
import { StaffSchedulePage } from '../pages/staff/StaffSchedulePage'
import { DueVaccinationsPage } from '../pages/staff/StaffVaccinationsPage'

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },

  // Customer Portal
  {
    path: '/customer',
    element: <ProtectedRoute allowedRoles={['CUSTOMER']} />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <CustomerDashboardPage /> },
          { path: 'pets', element: <PetsPage /> },
          { path: 'book', element: <BookServicePage /> },
          { path: 'bookings', element: <CustomerBookingsPage /> },
          { path: 'billing', element: <CustomerBillingPage /> },
        ],
      },
    ],
  },

  // Staff Portal
  {
    path: '/staff',
    element: <ProtectedRoute allowedRoles={['STAFF']} />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <StaffDashboardPage /> },
          { path: 'schedule', element: <StaffSchedulePage /> },
          { path: 'bookings/:bookingId', element: <StaffBookingDetailPage /> },
          { path: 'vaccinations', element: <DueVaccinationsPage /> },
          { path: 'invoices', element: <OperationalInvoicesPage scope="staff" /> },
        ],
      },
    ],
  },

  // Admin Portal
  {
    path: '/admin',
    element: <ProtectedRoute allowedRoles={['ADMIN']} />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <AdminDashboardPage /> },
          { path: 'bookings', element: <AdminBookingsPage /> },
          { path: 'services', element: <AdminServicesPage /> },
          { path: 'locations', element: <AdminLocationsPage /> },
          { path: 'staff', element: <AdminStaffPage /> },
          { path: 'invoices', element: <OperationalInvoicesPage scope="admin" /> },
          { path: 'vaccinations', element: <DueVaccinationsPage /> },
        ],
      },
    ],
  },

  { path: '*', element: <NotFoundPage /> },
])
