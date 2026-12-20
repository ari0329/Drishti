import { useState } from 'react'
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { runAlertsCron } from '../api/drishti'
import { useApp } from '../context/useApp'
import { formatIstDateTime } from '../utils/formatters'

// ---------------------------------------------------------------------------
// Presentational sections
// ---------------------------------------------------------------------------

function PreferenceRow({ title, description, icon: Icon }) {
  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div>
        <p className="text-sm font-medium text-slate-200">{title}</p>
        <p className="mt-1 text-xs text-slate-400">{description}</p>
      </div>
      <Icon className="h-4 w-4 shrink-0 text-sky-400" />
    </div>
  )
}

function CheckResult({ result, checkedAt }) {
  const hasErrors = (result.errors || []).length > 0

  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <h3 className="text-base font-semibold text-slate-100">Morning check complete</h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">Checked {checkedAt || 'just now'}</p>
        </div>

        <span className="rounded border border-sky-400/30 bg-sky-400/10 px-2 py-1 text-xs font-medium text-sky-300">
          {result.notifications_sent ?? 0} safety reminder{result.notifications_sent === 1 ? '' : 's'} sent
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-4">
          <p className="text-xs text-slate-400">Safety reminders</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-100">
            {result.notifications_sent ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Sent when conditions warranted extra caution.</p>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-4">
          <p className="text-xs text-slate-400">Check result</p>
          <p className="mt-2 text-lg font-semibold text-slate-100">
            {hasErrors ? 'Some checks need attention' : 'All checks completed'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {hasErrors
              ? 'Try again shortly if you expected a reminder.'
              : 'Your saved journey has been reviewed.'}
          </p>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AlertOperations() {
  // ---- Context & state -------------------------------------------------
  const { apiBaseUrl, hasConfiguredApi, userProfile } = useApp()
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  // ---- Handlers --------------------------------------------------------
  const checkConditions = async () => {
    if (!hasConfiguredApi) {
      setError({ message: 'The live backend is not configured. Set VITE_API_BASE_URL and reload.' })
      return
    }

    setBusy(true)
    setError(null)

    try {
      setResult(await runAlertsCron({ baseUrl: apiBaseUrl }))
    } catch (requestError) {
      setError(requestError)
      setResult(null)
    } finally {
      setBusy(false)
    }
  }

  // ---- Derived values --------------------------------------------------
  const checkedAt = result?.checked_at_ist ? formatIstDateTime(result.checked_at_ist) : null

  // ---- Render ----------------------------------------------------------
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-400/10 text-sky-400">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-100">Morning Safety Alerts</h2>
              <p className="mt-1 text-sm text-slate-400">
                Check current morning conditions and send a safety reminder when fog makes your usual
                journey risky.
              </p>
            </div>
          </div>

          <button
            onClick={checkConditions}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
            {busy
              ? 'Checking conditions…'
              : hasConfiguredApi
                ? 'Check Morning Conditions'
                : 'Set Up Live Data'}
          </button>
        </div>
      </section>

      {/* Preferences + explanation */}
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 lg:col-span-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-100">Your alert preferences</h3>
          </div>

          <div className="mt-4 divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#0D1320]">
            <PreferenceRow
              title="Usual route"
              description={
                userProfile.corridor_name ||
                `${userProfile.origin.label} to ${userProfile.destination.label}`
              }
              icon={MapPin}
            />
            <PreferenceRow
              title="Emergency contact"
              description={userProfile.emergency_contact || 'Add one in your commute profile'}
              icon={BellRing}
            />
            <PreferenceRow
              title="Morning check"
              description="Safety reminders are checked before typical morning travel."
              icon={Clock}
            />
          </div>
        </section>

        <aside className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-5 lg:col-span-2">
          <AlertTriangle className="h-5 w-5 text-amber-400" />
          <h3 className="mt-3 text-sm font-semibold text-slate-100">When will I be alerted?</h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            You receive a reminder when visibility near your starting point is poor or fog is likely to
            become denser. If you need immediate help while travelling, use Emergency SOS in Trip
            Monitoring.
          </p>
        </aside>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <AlertTriangle className="h-4 w-4" />
          {error.message || 'Conditions could not be checked. Please try again.'}
        </div>
      )}

      {/* Result */}
      {result && <CheckResult result={result} checkedAt={checkedAt} />}
    </div>
  )
}
