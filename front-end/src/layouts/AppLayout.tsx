import { useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Building2,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  LogOut,
  Menu,
  PawPrint,
  Receipt,
  Scissors,
  ShieldAlert,
  UserCircle,
  Users,
  X,
} from 'lucide-react'
import type { UserRole } from '../api/types'
import { DemoBanner } from '../components/DemoBanner'
import { Badge } from '../components/ui'
import { useAuth } from '../features/auth/AuthContext'
import { ProfileModal } from '../features/auth/ProfileModal'
import { cn } from '../lib/cn'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
}

function getNavItems(role: UserRole): NavItem[] {
  if (role === 'CUSTOMER') {
    return [
      { to: '/customer', label: 'Overview', icon: <BarChart3 className="h-4 w-4" />, end: true },
      { to: '/customer/pets', label: 'My Pets', icon: <PawPrint className="h-4 w-4" /> },
      { to: '/customer/book', label: 'Book Service', icon: <CalendarPlus className="h-4 w-4" /> },
      {
        to: '/customer/bookings',
        label: 'My Bookings',
        icon: <CalendarDays className="h-4 w-4" />,
      },
      { to: '/customer/billing', label: 'Invoices & Billing', icon: <Receipt className="h-4 w-4" /> },
    ]
  }
  if (role === 'STAFF') {
    return [
      { to: '/staff', label: 'Operations Desk', icon: <BarChart3 className="h-4 w-4" />, end: true },
      {
        to: '/staff/schedule',
        label: 'My Schedule',
        icon: <CalendarDays className="h-4 w-4" />,
      },
      {
        to: '/staff/vaccinations',
        label: 'Vaccinations Due',
        icon: <ShieldAlert className="h-4 w-4" />,
      },
      { to: '/staff/invoices', label: 'Operational Billing', icon: <Receipt className="h-4 w-4" /> },
    ]
  }
  return [
    { to: '/admin', label: 'Dashboard', icon: <BarChart3 className="h-4 w-4" />, end: true },
    { to: '/admin/bookings', label: 'Bookings', icon: <ClipboardList className="h-4 w-4" /> },
    { to: '/admin/services', label: 'Services & Variants', icon: <Scissors className="h-4 w-4" /> },
    { to: '/admin/locations', label: 'Locations', icon: <Building2 className="h-4 w-4" /> },
    { to: '/admin/staff', label: 'Staff Roster', icon: <Users className="h-4 w-4" /> },
    { to: '/admin/invoices', label: 'Invoices & Payments', icon: <Receipt className="h-4 w-4" /> },
    {
      to: '/admin/vaccinations',
      label: 'Vaccinations Due',
      icon: <ShieldAlert className="h-4 w-4" />,
    },
  ]
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  if (!user) return null

  const navItems = getNavItems(user.role)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[#EFE9E0] px-5 py-4">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F5C52] text-white">
            <PawPrint className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-base font-extrabold tracking-tight text-[#1E1B18]">
              PAWTOCOL
            </span>
            <p className="text-[11px] font-medium text-[#7D7469] capitalize">
              {user.role.toLowerCase()} Portal
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-[#615950] hover:bg-[#F2EDE6] lg:hidden cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-[#0F5C52] text-white shadow-xs'
                  : 'text-[#544C43] hover:bg-[#F2EDE6] hover:text-[#1E1B18]',
              )
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-[#EFE9E0] p-3">
        <div className="rounded-xl bg-[#FAF8F5] border border-[#EFE9E0] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#1E1B18]">{user.full_name}</p>
              <p className="truncate text-xs text-[#7D7469]">{user.email}</p>
            </div>
            <Badge tone="brand">{user.role}</Badge>
          </div>
          <div className="mt-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E2D9CE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3F3A34] hover:bg-[#F2EDE6] cursor-pointer"
            >
              <UserCircle className="h-3.5 w-3.5" />
              Profile
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[#E2D9CE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#C43C2E] hover:bg-rose-50 cursor-pointer"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5]">
      <DemoBanner />
      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-[#E7E0D6] bg-white">
          <div className="sticky top-0 h-screen">{sidebarContent}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#1E1B18]/40 backdrop-blur-[1px]"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-10 w-72 max-w-[85vw] bg-white shadow-xl">
              {sidebarContent}
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Header */}
          <header className="flex items-center justify-between border-b border-[#E7E0D6] bg-white px-4 py-3 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[#1E1B18] hover:bg-[#F2EDE6] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-display text-base font-extrabold text-[#1E1B18]">PAWTOCOL</span>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="rounded-lg p-2 text-[#615950] hover:bg-[#F2EDE6] cursor-pointer"
              aria-label="Profile"
            >
              <UserCircle className="h-5 w-5" />
            </button>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Outlet />
          </main>
        </div>
      </div>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  )
}
