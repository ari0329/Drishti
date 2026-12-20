import {
  BellRing,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPinned,
  Navigation,
  Route,
  Settings,
  UserCheck,
  X,
} from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useApp } from '../../context/useApp'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/route-analyzer', label: 'Route Analyzer', icon: Route },
  { to: '/departure-planner', label: 'Departure Planner', icon: Clock },
  { to: '/profile', label: 'Commuter Profile', icon: UserCheck },
  { to: '/trip-monitoring', label: 'Trip Monitoring', icon: Navigation },
  { to: '/alert-operations', label: 'Alert Operations', icon: BellRing },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function DrishtiLogo({ collapsed }) {
  return (
    <div className="flex items-center gap-3 overflow-hidden">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-400/10 text-sky-400">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
          <circle cx="12" cy="12" r="2.75" />
          <path d="M4 18h4M16 18h4M6 6h2M16 6h2" strokeLinecap="round" opacity="0.55" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-semibold tracking-wider text-[var(--text-primary)]">
              DRISHTI
            </span>
            <span className="rounded border border-sky-400/25 bg-sky-400/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
              FOGGUARD
            </span>
          </div>
          <p className="truncate text-[11px] text-[var(--text-secondary)]">
            Visibility Command Center
          </p>
        </div>
      )}
    </div>
  )
}

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  connectionStatus,
  userProfile,
}) {
  const navigate = useNavigate()
  const { authUser, isAuthConfigured, signOutUser } = useApp()

  const goTo = (path) => {
    onCloseMobile?.()
    navigate(path)
  }

  const handleSignOut = async () => {
    onCloseMobile?.()
    await signOutUser()
    navigate('/welcome', { replace: true })
  }

  const statusLabel =
    connectionStatus === 'connected'
      ? 'AWS API Connected'
      : connectionStatus === 'connecting'
        ? 'Syncing Backend...'
        : 'Backend Unreachable'

  const statusDotClass =
    connectionStatus === 'connected'
      ? 'bg-emerald-400'
      : connectionStatus === 'connecting'
        ? 'bg-sky-400 animate-pulse'
        : 'bg-red-400'

  const navContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-default)] px-4">
          <DrishtiLogo collapsed={!isMobile && collapsed} />
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--hover-surface)] hover:text-[var(--text-primary)]"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden rounded-md border border-[var(--border-default)] bg-[var(--bg-inset)] p-1 text-[var(--text-secondary)] transition hover:border-slate-500/50 hover:text-[var(--text-primary)] lg:inline-flex"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        <nav className="mt-4 space-y-1 px-2.5" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={isMobile ? onCloseMobile : undefined}
                title={!isMobile && collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'border border-sky-400/25 bg-sky-400/10 text-sky-300'
                      : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--hover-surface)] hover:text-[var(--text-primary)]'
                  } ${!isMobile && collapsed ? 'justify-center px-2' : ''}`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="border-t border-[var(--border-default)] p-3">
        {!isMobile && collapsed ? (
          <div className="flex justify-center py-1" title={statusLabel}>
            <span className={`h-2.5 w-2.5 rounded-full ${statusDotClass}`} />
          </div>
        ) : (
          <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-inset)] p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-400/15 text-sky-300">
                {(userProfile?.name || 'U').slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate">{userProfile?.name || 'Commuter'}</span>
            </div>

            <p className="mt-2 truncate text-xs text-[var(--text-secondary)]">
              {authUser?.email || 'Guest · not signed in'}
            </p>
            <p className="mt-1 truncate text-[11px] text-[var(--text-secondary)] opacity-80">
              {userProfile?.corridor_name || userProfile?.origin?.label || 'Location not set'}
            </p>

            <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--border-default)] pt-2.5">
              <button
                type="button"
                onClick={() => goTo('/welcome')}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] text-[var(--text-secondary)] transition hover:bg-[var(--hover-surface)] hover:text-sky-400"
              >
                <MapPinned className="h-3.5 w-3.5" />
                Change route
              </button>

              {authUser ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] text-[var(--text-secondary)] transition hover:bg-[var(--hover-surface)] hover:text-red-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              ) : isAuthConfigured ? (
                <button
                  type="button"
                  onClick={() => goTo('/welcome?mode=signin')}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] text-[var(--text-secondary)] transition hover:bg-[var(--hover-surface)] hover:text-sky-400"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign in
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[var(--border-default)] bg-[var(--bg-sidebar)] transition-all duration-200 lg:block ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 border-r border-[var(--border-default)] bg-[var(--bg-sidebar)] shadow-2xl">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  )
}
