import { useMemo, useState } from 'react'
import { AlertTriangle, Clock, Eye, RefreshCw, Thermometer, Wind } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getDepartureWindow } from '../api/drishti'
import DataSourceBadge from '../components/common/DataSourceBadge'
import { useApp } from '../context/useApp'
import { formatVisibilityMeters } from '../utils/formatters'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const asNumber = (value) => (Number.isFinite(Number(value)) ? Number(value) : null)

function formatOptimalWindow(window) {
  if (!window) return 'No safe window found'
  if (typeof window === 'string') return window

  return window.depart_after_ist
    ? `Depart after ${window.depart_after_ist} IST`
    : 'No safe window found'
}

// ---------------------------------------------------------------------------
// Presentational sections
// ---------------------------------------------------------------------------

function ForecastTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null

  const point = payload[0].payload

  return (
    <div className="rounded-lg border border-slate-700 bg-[#0D1320] px-3 py-2.5 text-xs shadow-xl">
      <p className="font-mono font-semibold text-slate-100">{label} IST</p>
      <div className="mt-2 space-y-1 text-slate-300">
        <p>
          Visibility:{' '}
          <span className="font-mono text-sky-300">{formatVisibilityMeters(point.visibility_m)}</span>
        </p>
        <p>
          Temperature: <span className="font-mono">{point.temp_c ?? '—'}°C</span>
        </p>
        <p>
          Dew-point spread: <span className="font-mono">{point.spread_c ?? '—'}°C</span>
        </p>
      </div>
    </div>
  )
}

function PageHeader({ result }) {
  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-400/10 text-sky-400">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-100">Best Time to Leave</h2>
              {result && <DataSourceBadge isDemo={false} label="CURRENT FORECAST" />}
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Find the first forecast interval that meets your visibility safety threshold.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

function VisibilityChart({ timeline, threshold }) {
  return (
    <div className="mt-4 h-[315px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={timeline} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
          <defs>
            <linearGradient id="departureVisibility" x1="0" x2="0" y1="0" y2="1">
              <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="time_ist"
            stroke="#64748B"
            tick={{ fill: '#94A3B8', fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: '#1E293B' }}
          />
          <YAxis
            stroke="#64748B"
            tick={{ fill: '#94A3B8', fontSize: 11 }}
            tickFormatter={(value) => `${value}m`}
            tickLine={false}
            axisLine={false}
            width={52}
          />
          <Tooltip content={<ForecastTooltip />} />
          <ReferenceLine
            y={threshold}
            stroke="#10B981"
            strokeDasharray="5 5"
            label={{
              value: `Safe threshold (${threshold}m)`,
              position: 'insideTopRight',
              fill: '#10B981',
              fontSize: 11,
            }}
          />
          <Area
            type="monotone"
            dataKey="visibility_m"
            stroke="#38BDF8"
            strokeWidth={2.5}
            fill="url(#departureVisibility)"
            activeDot={{ r: 5, fill: '#38BDF8', stroke: '#090D16', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

function EmptyForecast() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="max-w-sm text-center">
        <Eye className="mx-auto h-8 w-8 text-slate-600" />
        <p className="mt-3 text-sm font-medium text-slate-300">No live forecast loaded</p>
        
      </div>
    </div>
  )
}

function SummaryCards({ result, threshold }) {
  return (
    <section className="grid gap-4 md:grid-cols-3">
      <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
        <div className="flex gap-2 text-xs text-slate-400">
          <Clock className="h-4 w-4 text-sky-400" />
          OPTIMAL DEPARTURE
        </div>
        <p className="mt-3 text-lg font-semibold text-slate-100">
          {formatOptimalWindow(result.optimal_departure_window)}
        </p>
      </div>

      <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
        <div className="flex gap-2 text-xs text-slate-400">
          <Eye className="h-4 w-4 text-sky-400" />
          SAFETY THRESHOLD
        </div>
        <p className="mt-3 font-mono text-2xl font-semibold text-emerald-300">{threshold} m</p>
      </div>

      <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
        <div className="flex gap-2 text-xs text-slate-400">
          <Wind className="h-4 w-4 text-sky-400" />
          BACKEND RECOMMENDATION
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-200">{result.recommendation || '—'}</p>
      </div>
    </section>
  )
}

function SafetyBadge({ safe }) {
  return safe ? (
    <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
      SAFE
    </span>
  ) : (
    <span className="rounded border border-red-500/30 bg-red-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-red-300">
      BELOW THRESHOLD
    </span>
  )
}

function IntervalDetailTable({ timeline }) {
  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Forecast interval detail</h3>
          <p className="mt-1 text-xs text-slate-400">
            Raw returned telemetry for each selected IST forecast point.
          </p>
        </div>
        <DataSourceBadge isDemo={false} label="LIVE TIMELINE" />
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[690px] text-left text-xs">
          <thead className="border-b border-slate-800 text-[11px] tracking-wide text-slate-400 uppercase">
            <tr>
              <th className="px-3 py-3">IST time</th>
              <th className="px-3 py-3">Visibility</th>
              <th className="px-3 py-3">Temperature</th>
              <th className="px-3 py-3">Dew point</th>
              <th className="px-3 py-3">ΔT spread</th>
              <th className="px-3 py-3">Safety result</th>
            </tr>
          </thead>
          <tbody>
            {timeline.map((item) => (
              <tr key={item.time_ist} className="border-b border-slate-800/70 text-slate-300">
                <td className="px-3 py-3 font-mono">{item.time_ist} IST</td>
                <td className="px-3 py-3 font-mono">{formatVisibilityMeters(item.visibility_m)}</td>
                <td className="px-3 py-3">
                  <Thermometer className="mr-1 inline h-3.5 w-3.5 text-sky-400" />
                  {item.temp_c ?? '—'}°C
                </td>
                <td className="px-3 py-3">{item.dew_point_c ?? '—'}°C</td>
                <td className="px-3 py-3 font-mono">{item.spread_c ?? '—'}°C</td>
                <td className="px-3 py-3">
                  <SafetyBadge safe={item.safe} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function DeparturePlanner() {
  // ---- Context & state -------------------------------------------------
  const { apiBaseUrl, hasConfiguredApi, userProfile } = useApp()
  const [form, setForm] = useState(() => ({
    lat: String(userProfile.origin.lat),
    lon: String(userProfile.origin.lon),
    threshold: '500',
  }))
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  // ---- Derived values --------------------------------------------------
  const timeline = useMemo(
    () =>
      Array.isArray(result?.forecast_timeline_ist)
        ? result.forecast_timeline_ist.map((item) => ({
            time_ist: item.local_time_ist || '—',
            visibility_m: asNumber(item.visibility_m),
            temp_c: item.temp_c,
            dew_point_c: item.dew_point_c,
            spread_c: item.dew_point_spread_c,
            safe: item.meets_safety_threshold,
          }))
        : [],
    [result],
  )
  const threshold = asNumber(result?.min_visibility_m) ?? asNumber(form.threshold) ?? 500

  // ---- Handlers --------------------------------------------------------
  const submit = async (event) => {
    event.preventDefault()

    if (!hasConfiguredApi) {
      setError({ message: 'The live backend is not configured. Set VITE_API_BASE_URL and reload.' })
      return
    }

    const lat = asNumber(form.lat)
    const lon = asNumber(form.lon)
    const minVisibility = asNumber(form.threshold)

    if (lat === null || lon === null || minVisibility === null || minVisibility <= 0) {
      setError({ message: 'Enter valid coordinates and a visibility threshold greater than zero.' })
      return
    }

    setLoading(true)
    setError(null)

    try {
      setResult(
        await getDepartureWindow({ lat, lon, min_visibility_m: minVisibility }, { baseUrl: apiBaseUrl }),
      )
    } catch (requestError) {
      setError(requestError)
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  // ---- Render ----------------------------------------------------------
  return (
    <div className="space-y-6">
      <PageHeader result={result} />

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Forecast request form */}
        <form
          onSubmit={submit}
          className="space-y-5 rounded-xl border border-slate-800/90 bg-[#111827] p-5 xl:col-span-4"
        >
          <div>
            <h3 className="text-sm font-semibold text-slate-100">Forecast request</h3>
            <p className="mt-1 text-xs text-slate-400">
              Drishti evaluates the default 05:00–11:00 IST forecast window.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-xs text-slate-300">
              Latitude
              <input
                value={form.lat}
                onChange={update('lat')}
                inputMode="decimal"
                className="mt-1.5 block w-full rounded-md border border-slate-700 bg-[#0D1320] px-2.5 py-2 font-mono text-xs text-slate-100 outline-none focus:border-sky-400"
              />
            </label>

            <label className="text-xs text-slate-300">
              Longitude
              <input
                value={form.lon}
                onChange={update('lon')}
                inputMode="decimal"
                className="mt-1.5 block w-full rounded-md border border-slate-700 bg-[#0D1320] px-2.5 py-2 font-mono text-xs text-slate-100 outline-none focus:border-sky-400"
              />
            </label>
          </div>

          <label className="block text-xs text-slate-300">
            Minimum safe visibility (m)
            <input
              type="number"
              min="1"
              value={form.threshold}
              onChange={update('threshold')}
              className="mt-1.5 block w-full rounded-md border border-slate-700 bg-[#0D1320] px-2.5 py-2 font-mono text-xs text-slate-100 outline-none focus:border-sky-400"
            />
          </label>

          
          {error && (
            <div
              role="alert"
              className="flex gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{error.message}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {loading
              ? 'Scanning live forecast…'
              : hasConfiguredApi
                ? 'Find Safe Departure Window'
                : 'Configure API to Scan'}
          </button>
        </form>

        {/* Visibility dissipation curve */}
        <section className="flex min-h-[410px] flex-col rounded-xl border border-slate-800/90 bg-[#111827] p-5 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Visibility dissipation curve</h3>
              <p className="mt-1 text-xs text-slate-400">
                {timeline.length
                  ? `${timeline.length} forecast intervals returned by backend`
                  : 'Run a live forecast scan to plot returned intervals.'}
              </p>
            </div>

            {result && (
              <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300">
                <Clock className="mr-1 inline h-3.5 w-3.5" />
                {formatOptimalWindow(result.optimal_departure_window)}
              </div>
            )}
          </div>

          {timeline.length ? (
            <VisibilityChart timeline={timeline} threshold={threshold} />
          ) : (
            <EmptyForecast />
          )}
        </section>
      </div>

      {/* Results */}
      {result && (
        <>
          <SummaryCards result={result} threshold={threshold} />
          <IntervalDetailTable timeline={timeline} />
        </>
      )}
    </div>
  )
}
