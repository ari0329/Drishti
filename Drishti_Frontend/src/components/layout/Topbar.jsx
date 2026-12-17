import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Menu,
  RefreshCw,
  User,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useApp } from '../../context/useApp'
import { formatCommuteMode, formatIstDate, formatIstTime } from '../../utils/formatters'

export default function Topbar({ pageMeta, onOpenMobileMenu }) {
  const { userProfile, connectionStatus, isRefreshing } = useApp()

  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const renderStatusBadge = () => {
    if (connectionStatus === 'connecting' || isRefreshing) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/30 bg-sky-400/10 px-2.5 py-1 text-xs font-medium text-sky-300">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          <span>Connecting</span>
        </span>
      )
    }

    if (connectionStatus === 'connected') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Online</span>
        </span>
      )
    }

    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-md border border-red-500/35 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300"
        title="Backend unreachable"
      >
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>Offline</span>
      </span>
    )
  }

  const initials = (userProfile.name || userProfile.user_id || 'DR')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/95 backdrop-blur-md">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="inline-flex rounded-md border border-[var(--border-default)] bg-[var(--bg-card)] p-2 text-[var(--text-secondary)] hover:bg-[var(--hover-surface)] lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <span>Drishti</span>
              <span>/</span>
              <span className="truncate text-sky-400">{pageMeta.breadcrumb}</span>
            </div>
            <h1 className="truncate text-base font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg">
              {pageMeta.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* IST Clock */}
          <div className="hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-card)] px-3 py-1.5 text-right md:block">
            <div className="font-mono text-xs font-semibold text-[var(--text-primary)]">
              {formatIstTime(now, true)}
            </div>
            <div className="text-[10px] text-[var(--text-secondary)]">{formatIstDate(now)}</div>
          </div>

          {/* Connectivity badge */}
          {renderStatusBadge()}

          {/* Active Commuter Profile Chip */}
          <Link
            to="/profile"
            className="flex items-center gap-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 py-1.5 transition hover:border-slate-500/50 hover:bg-[var(--hover-surface)]"
            title="Manage Commuter Profile"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sky-400/15 text-xs font-semibold text-sky-300">
              {initials || <User className="h-3.5 w-3.5" />}
            </div>
            <div className="hidden text-left xl:block">
              <div className="max-w-[130px] truncate text-xs font-medium text-[var(--text-primary)]">
                {userProfile.user_id}
              </div>
              <div className="text-[10px] text-[var(--text-secondary)]">
                {formatCommuteMode(userProfile.commute_mode)}
              </div>
            </div>
          </Link>
        </div>
      </div>
    </header>
  )
}
