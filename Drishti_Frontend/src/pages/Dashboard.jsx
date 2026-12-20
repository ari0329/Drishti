import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CloudOff,
  RefreshCw,
} from 'lucide-react'
import ActiveTripCard from '../components/dashboard/ActiveTripCard'
import AlertPanel from '../components/dashboard/AlertPanel'
import QuickActions from '../components/dashboard/QuickActions'
import RiskScoreCard from '../components/dashboard/RiskScoreCard'
import VisibilityChart from '../components/dashboard/VisibilityChart'
import WeatherOverview from '../components/dashboard/WeatherOverview'
import { useApp } from '../context/useApp'
import { formatIstDate, formatIstTime } from '../utils/formatters'

function LiveDataPending({ connecting, title }) {
  return (
    <section className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700/80 bg-[#111827] px-5 py-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-400">
        {connecting ? (
          <RefreshCw className="h-5 w-5 animate-spin" />
        ) : (
          <CloudOff className="h-5 w-5" />
        )}
      </div>
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      <p className="max-w-sm text-xs text-slate-400">
        {connecting
          ? 'Fetching the latest conditions from the Drishti AWS backend…'
          : 'This will populate as soon as the backend returns a result.'}
      </p>
    </section>
  )
}

function greetingForIst(date = new Date()) {
  const hour =
    Number(
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        hour12: false,
      }).format(date),
    ) % 24

  if (hour >= 5 && hour < 12) return 'Good Morning'
  if (hour >= 12 && hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

export default function Dashboard() {
  const {
    userProfile,
    connectionStatus,
    apiError,
    isRefreshing,
    lastUpdated,
    refreshDashboard,
    weatherTelemetry,
    riskOverview,
    visibilityForecast,
    alerts,
    activeTrip,
  } = useApp()

  const isConnecting = connectionStatus === 'connecting'
  const hasRouteData = Boolean(weatherTelemetry && riskOverview)
  const hasForecastData = Boolean(visibilityForecast)

  return (
    <div className="space-y-6">
      {/* A. Dashboard Header */}
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-sky-400/25 bg-sky-400/10 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                <Calendar className="h-3 w-3" />
                {formatIstDate(new Date())}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                Last Sync: {formatIstTime(lastUpdated, true)}
              </span>
            </div>

            <h2 className="mt-2.5 text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">
              {greetingForIst()}, {userProfile.name}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Your morning commute, monitored intelligently.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={refreshDashboard}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#1E293B] px-3.5 py-2 text-xs font-medium text-slate-100 transition hover:border-slate-600 hover:bg-slate-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Syncing...' : 'Refresh Telemetry'}</span>
            </button>
          </div>
        </div>

        {/* Explicit Connectivity Banner */}
        {connectionStatus === 'error' && apiError ? (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200 sm:items-center"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400 sm:mt-0" />
            <div>
              <strong>Backend Connection Error:</strong> {apiError.message}
            </div>
          </div>
        ) : isConnecting ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-sky-400/30 bg-sky-400/10 px-3.5 py-2.5 text-xs text-sky-200">
            <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-sky-400" />
            <span>Connecting to the live Drishti backend…</span>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                <strong>Live conditions are active:</strong> Your latest route and forecast
                information is ready to view.
              </span>
            </div>
          </div>
        )}
      </section>

      {/* B. Weather & Visibility Overview */}
      {hasRouteData ? (
        <WeatherOverview telemetry={weatherTelemetry} />
      ) : (
        <LiveDataPending connecting={isConnecting} title="Waiting for hyperlocal telemetry" />
      )}

      {/* C & D. Safety Risk Indicator + Visibility Trend Chart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-4">
          {hasRouteData ? (
            <RiskScoreCard riskOverview={riskOverview} />
          ) : (
            <LiveDataPending connecting={isConnecting} title="Waiting for route risk score" />
          )}
        </div>
        <div className="xl:col-span-8">
          {hasForecastData ? (
            <VisibilityChart forecast={visibilityForecast} />
          ) : (
            <LiveDataPending connecting={isConnecting} title="Waiting for departure forecast" />
          )}
        </div>
      </div>

      {/* E & F. Active Trip Overview + Recent Alerts Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <ActiveTripCard activeTrip={activeTrip} />
        </div>
        <div className="xl:col-span-7">
          <AlertPanel alerts={alerts} />
        </div>
      </div>

      {/* G. Quick Action Section */}
      <QuickActions />
    </div>
  )
}
