import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Navigation,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react'
import { triggerTripSos, updateTripLifecycle } from '../api/drishti'
import { useApp } from '../context/useApp'
import { formatCommuteMode } from '../utils/formatters'
import { getTripStatusMeta } from '../utils/risk'

export default function TripMonitoring() {
  // ---- Context & state -------------------------------------------------
  const { apiBaseUrl, hasConfiguredApi, userProfile, activeTrip, setActiveTrip, authUser } = useApp()
  const [visibility, setVisibility] = useState(activeTrip?.visibility_m ?? '')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)

  // ---- Derived values --------------------------------------------------
  const status = activeTrip?.status || 'SCHEDULED'
  const statusMeta = getTripStatusMeta(status)
  const location = { lat: userProfile.origin.lat, lon: userProfile.origin.lon }

  // ---- Handlers --------------------------------------------------------
  // Trips and SOS are stored against a saved profile, so they need a signed-in user.
  const needsAccount = () => {
    if (authUser) return false

    setNotice({
      type: 'error',
      text: 'Save your commute profile (Commuter Profile → Save Profile) to use trip monitoring and SOS.',
    })
    return true
  }

  const act = async (nextStatus) => {
    if (!hasConfiguredApi) {
      setNotice({
        type: 'error',
        text: 'The live backend is not configured. Set VITE_API_BASE_URL and reload.',
      })
      return
    }

    if (needsAccount()) return

    setBusy(true)
    setNotice(null)

    try {
      const response = await updateTripLifecycle(
        {
          trip_id: activeTrip?.trip_id,
          status: nextStatus,
          lat: location.lat,
          lon: location.lon,
          visibility_m: Number(visibility) || undefined,
          commute_mode: userProfile.commute_mode,
          emergency_contact: userProfile.emergency_contact,
          route_waypoints: userProfile.route_waypoints,
        },
        { baseUrl: apiBaseUrl },
      )

      setActiveTrip({
        trip_id: response.trip_id,
        status: response.status,
        commute_mode: userProfile.commute_mode,
        origin_label: userProfile.origin.label,
        destination_label: userProfile.destination.label,
        last_known_lat: location.lat,
        last_known_lon: location.lon,
        last_known_location_name: userProfile.origin.label,
        visibility_m: Number(visibility) || null,
        trip_risk_score: 0,
        started_at_ist: 'Now',
        eta_ist: '—',
      })

      setNotice({
        type: 'success',
        text:
          nextStatus === 'IN_TRANSIT'
            ? 'Your trip is now being monitored.'
            : nextStatus === 'COMPLETED'
              ? 'Trip marked as completed. Stay safe!'
              : 'Trip updated.',
      })
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'We could not update your trip.' })
    } finally {
      setBusy(false)
    }
  }

  const sendSos = async () => {
    if (!hasConfiguredApi) {
      setNotice({
        type: 'error',
        text: 'The live backend is not configured. Set VITE_API_BASE_URL and reload.',
      })
      return
    }

    if (needsAccount()) return
    if (!window.confirm('Send an emergency alert to your saved contact?')) return

    setBusy(true)
    setNotice(null)

    try {
      await triggerTripSos(
        {
          trip_id: activeTrip?.trip_id,
          lat: location.lat,
          lon: location.lon,
          visibility_m: Number(visibility) || undefined,
          reason: 'manual_sos',
        },
        { baseUrl: apiBaseUrl },
      )

      setActiveTrip((trip) => ({ ...trip, status: 'ESCALATED' }))
      setNotice({ type: 'success', text: 'Emergency alert sent to your saved contact.' })
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'Emergency alert could not be sent.' })
    } finally {
      setBusy(false)
    }
  }

  // ---- Render ----------------------------------------------------------
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-400/10 text-sky-400">
            <Navigation className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Trip Monitoring & Emergency Help</h2>
            <p className="mt-1 text-sm text-slate-400">
              Start your journey, update conditions, and quickly notify your emergency contact if you
              need help.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-5">
        {/* Trip controls */}
        <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-400">Trip status</p>
              <span
                className={`mt-1 inline-flex rounded border px-2 py-1 text-xs font-semibold ${statusMeta.bg} ${statusMeta.border} ${statusMeta.text}`}
              >
                {statusMeta.label}
              </span>
            </div>
            <p className="text-right text-xs text-slate-400">
              {userProfile.origin.label}
              <br />
              to {userProfile.destination.label}
            </p>
          </div>

          <div className="mt-5 rounded-lg border border-slate-800 bg-[#0D1320] p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
              <MapPin className="h-4 w-4 text-sky-400" />
              Current location
            </div>
            <p className="mt-2 text-xs text-slate-400">{userProfile.origin.label}</p>
            <p className="mt-1 font-mono text-xs text-slate-500">
              {Number(location.lat).toFixed(4)}, {Number(location.lon).toFixed(4)}
            </p>
          </div>

          <label className="mt-4 block text-xs font-medium text-slate-300">
            Current visibility (metres)
            <input
              type="number"
              min="0"
              value={visibility}
              onChange={(event) => setVisibility(event.target.value)}
              placeholder="e.g. 200"
              className="mt-1.5 block w-full rounded-md border border-slate-700 bg-[#0D1320] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-sky-400"
            />
          </label>

          <div className="mt-5 flex flex-wrap gap-2">
            {status === 'SCHEDULED' && (
              <button
                onClick={() => act('IN_TRANSIT')}
                disabled={busy}
                className="rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60"
              >
                {busy ? 'Starting…' : 'Start My Trip'}
              </button>
            )}

            {status === 'IN_TRANSIT' && (
              <button
                onClick={() => act('COMPLETED')}
                disabled={busy}
                className="rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60"
              >
                Mark Trip Complete
              </button>
            )}

            <button
              onClick={sendSos}
              disabled={busy || status === 'COMPLETED'}
              className="inline-flex items-center gap-2 rounded-lg border border-red-500/45 bg-red-500/15 px-4 py-2.5 text-sm font-semibold text-red-200 disabled:opacity-50"
            >
              <PhoneCall className="h-4 w-4" />
              Emergency SOS
            </button>
          </div>
        </div>

        {/* Safety contact */}
        <aside className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 lg:col-span-2">
          <ShieldAlert className="h-5 w-5 text-amber-400" />
          <h3 className="mt-3 text-sm font-semibold text-slate-100">Your safety contact</h3>
          <p className="mt-2 text-sm text-slate-300">
            {userProfile.emergency_contact || 'No emergency contact saved'}
          </p>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            An SOS shares your last saved location and current visibility with this contact.
          </p>
          <div className="mt-5 border-t border-slate-800 pt-4 text-xs text-slate-400">
            Travel mode:{' '}
            <span className="text-slate-200">{formatCommuteMode(userProfile.commute_mode)}</span>
          </div>
        </aside>
      </section>

      {/* Notice */}
      {notice && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${notice.type === 'success' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200' : 'border-red-500/30 bg-red-500/10 text-red-200'}`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          {notice.text}
        </div>
      )}
    </div>
  )
}
