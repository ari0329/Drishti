import {
  ArrowRight,
  Car,
  MapPin,
  Navigation,
  Route,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatCommuteMode, formatCoordinates } from '../../utils/formatters'
import { classifyRiskLevel, getTripStatusMeta } from '../../utils/risk'
import DataSourceBadge from '../common/DataSourceBadge'

export default function ActiveTripCard({ activeTrip }) {
  if (!activeTrip) {
    return (
      <section
        aria-labelledby="active-trip-heading"
        className="flex h-full flex-col justify-between rounded-xl border border-slate-800/90 bg-[#111827] p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Navigation className="h-4 w-4 text-sky-400" />
            <h2
              id="active-trip-heading"
              className="text-sm font-semibold tracking-wide text-slate-200 uppercase"
            >
              Active Trip Telemetry
            </h2>
          </div>
        </div>

        <div className="my-6 flex flex-col items-center rounded-lg border border-dashed border-slate-700/80 bg-[#0D1320] px-5 py-7 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-400">
            <Route className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-slate-200">
            No Active Commute Session
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-400">
            Analyze your corridor risk or initialize a scheduled trip to enable real-time
            visibility monitoring and SNS SLA escalation.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link
              to="/route-analyzer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              <span>Start Planning Trip</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/trip-monitoring"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
            >
              Open Trip Monitor
            </Link>
          </div>
        </div>
      </section>
    )
  }

  const statusMeta = getTripStatusMeta(activeTrip.status)
  const riskMeta = classifyRiskLevel(
    activeTrip.trip_risk_level || activeTrip.trip_risk_score
  )

  return (
    <section
      aria-labelledby="active-trip-heading"
      className="flex h-full flex-col justify-between rounded-xl border border-slate-800/90 bg-[#111827] p-5"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Navigation className="h-4 w-4 text-sky-400" />
            <h2
              id="active-trip-heading"
              className="text-sm font-semibold tracking-wide text-slate-200 uppercase"
            >
              Active Trip Telemetry
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <DataSourceBadge isDemo={false} label="LIVE TRIP" />
          </div>
        </div>

        {/* Status & Vehicle row */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0D1320] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.bg} ${statusMeta.border} ${statusMeta.text}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
              {statusMeta.label}
            </span>
            <span className="font-mono text-xs text-slate-400">
              {activeTrip.trip_id}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-300">
            <Car className="h-3.5 w-3.5 text-sky-400" />
            <span>{formatCommuteMode(activeTrip.commute_mode)}</span>
          </div>
        </div>

        {/* Origin -> Destination */}
        <div className="mt-4 space-y-2.5 text-xs">
          <div className="flex items-start gap-2.5">
            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
            <div>
              <span className="text-[11px] text-slate-400">Origin</span>
              <div className="font-medium text-slate-200">{activeTrip.origin_label}</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-sky-400" />
            <div>
              <span className="text-[11px] text-slate-400">Destination</span>
              <div className="font-medium text-slate-200">
                {activeTrip.destination_label}
              </div>
            </div>
          </div>
        </div>

        {/* Last Known Location & Trip Risk */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-sky-400" />
              <span>Last Known Position</span>
            </div>
            <div className="mt-1 text-xs font-medium text-slate-200">
              {activeTrip.last_known_location_name}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-400">
              {formatCoordinates(activeTrip.last_known_lat, activeTrip.last_known_lon)}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-3">
            <div className="text-[11px] text-slate-400">Current Trip Risk</div>
            <div className="mt-1 flex items-center gap-2">
              <span className={`font-mono text-lg font-bold ${riskMeta.text}`}>
                {activeTrip.trip_risk_score}/100
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${riskMeta.bg} ${riskMeta.border} ${riskMeta.text}`}
              >
                {riskMeta.label}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              Local Visibility: <span className="font-mono text-slate-200">{activeTrip.visibility_m} m</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3.5 text-xs">
        <span className="text-slate-400">
          Started {activeTrip.started_at_ist} · ETA {activeTrip.eta_ist}
        </span>
        <Link
          to="/trip-monitoring"
          className="inline-flex items-center gap-1.5 font-medium text-sky-400 transition hover:text-sky-300"
        >
          <span>Trip Monitoring</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  )
}
