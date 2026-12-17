import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useApp } from '../../context/useApp'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

const ROUTE_META = {
  '/': { title: 'Commuter Safety Overview', breadcrumb: 'Dashboard' },
  '/route-analyzer': { title: 'Hyperlocal Route Risk Analyzer', breadcrumb: 'Route Analyzer' },
  '/departure-planner': { title: 'Departure Window & Forecast', breadcrumb: 'Departure Planner' },
  '/profile': { title: 'Commuter Profile & Corridor', breadcrumb: 'Commuter Profile' },
  '/trip-monitoring': { title: 'Live Trip Lifecycle & SOS', breadcrumb: 'Trip Monitoring' },
  '/alert-operations': { title: 'Pre-Dawn Alert Operations', breadcrumb: 'Alert Operations' },
  '/settings': { title: 'Platform Settings', breadcrumb: 'Settings' },
}

export default function AppLayout() {
  const location = useLocation()
  const { connectionStatus, userProfile } = useApp()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const pageMeta = ROUTE_META[location.pathname] || {
    title: 'Drishti Platform',
    breadcrumb: 'Overview',
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        connectionStatus={connectionStatus}
        userProfile={userProfile}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          pageMeta={pageMeta}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
