import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  Clock,
  Droplets,
  Radio,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import DataSourceBadge from '../common/DataSourceBadge'

function getAlertVisual(alert) {
  const severity = String(alert.severity || '').toUpperCase()
  const category = String(alert.category || '').toUpperCase()

  let Icon = Bell
  if (category.includes('CONDENSATION')) Icon = Droplets
  else if (category.includes('LOW_VISIBILITY')) Icon = AlertOctagon
  else if (category.includes('DEPARTURE')) Icon = Clock
  else if (category.includes('EMERGENCY')) Icon = Radio

  if (severity === 'CRITICAL') {
    return {
      Icon,
      badge: 'border-red-500/35 bg-red-500/15 text-red-300',
      iconColor: 'text-red-400 bg-red-500/10 border-red-500/25',
    }
  }
  if (severity === 'MODERATE') {
    return {
      Icon,
      badge: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
      iconColor: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
    }
  }
  return {
    Icon: severity === 'INFO' ? Radio : AlertTriangle,
    badge: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
    iconColor: 'text-sky-400 bg-sky-400/10 border-sky-400/25',
  }
}

export default function AlertPanel({ alerts }) {
  return (
    <section
      aria-labelledby="recent-alerts-heading"
      className="flex h-full flex-col justify-between rounded-xl border border-slate-800/90 bg-[#111827] p-5"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-sky-400" />
            <h2
              id="recent-alerts-heading"
              className="text-sm font-semibold tracking-wide text-slate-200 uppercase"
            >
              Recent Safety Advisories & Alerts
            </h2>
          </div>
          <DataSourceBadge isDemo={false} label="LIVE SNS FEED" />
        </div>

        <div className="mt-4 space-y-2.5">
          {!alerts.length && (
            <div className="rounded-lg border border-dashed border-slate-700 bg-[#0D1320] px-4 py-5 text-center text-xs text-slate-400">
              No recent safety alerts to show.
            </div>
          )}
          {alerts.map((alert) => {
            const { Icon, badge, iconColor } = getAlertVisual(alert)
            return (
              <div
                key={alert.id}
                className="flex items-start gap-3 rounded-lg border border-slate-800 bg-[#0D1320] p-3 transition hover:border-slate-700"
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${iconColor}`}
                >
                  <Icon className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-slate-100">
                      {alert.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badge}`}
                      >
                        {alert.severity}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {alert.timestamp_ist}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {alert.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3.5 text-xs">
        <span className="text-slate-400">
          SNS Topic: <code className="text-slate-300">drishti-alerts</code>
        </span>
        <Link
          to="/alert-operations"
          className="font-medium text-sky-400 transition hover:text-sky-300"
        >
          Alert Operations →
        </Link>
      </div>
    </section>
  )
}
