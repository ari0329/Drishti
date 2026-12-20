import { useState } from 'react'
import { CheckCircle2, Mail, MapPin, Phone, Route, Smartphone, UserCheck } from 'lucide-react'
import { saveUserProfile } from '../api/drishti'
import EmailOtpForm from '../components/auth/EmailOtpForm'
import { useApp } from '../context/useApp'
import { toProfilePayload } from '../utils/profile'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const POINT_FIELDS = [
  ['origin', 'Starting point'],
  ['destination', 'Destination'],
]

// ---------------------------------------------------------------------------
// Presentational sections
// ---------------------------------------------------------------------------

function ProfileHeader() {
  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-400/10 text-sky-400">
          <UserCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Your Commute Profile</h2>
          <p className="mt-1 text-sm text-slate-400">
            Save your usual journey and an emergency contact so safety guidance is tailored to you.
            Saving links your profile to your email, so you can sign in on any device and use trip
            monitoring, SOS and morning alerts.
          </p>
        </div>
      </div>
    </section>
  )
}

function AboutYouSection({ form, update, authUser }) {
  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
      <div className="flex items-center gap-2">
        <UserCheck className="h-4 w-4 text-sky-400" />
        <h3 className="text-sm font-semibold text-slate-100">About you</h3>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-300">
          Your name
          <input
            value={form.name}
            onChange={update('name')}
            className="mt-1.5 block w-full rounded-md border border-slate-700 bg-[#0D1320] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-sky-400"
          />
        </label>

        <label className="text-xs font-medium text-slate-300">
          Mobile number
          <div className="relative mt-1.5">
            <Smartphone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="tel"
              value={form.mobile || ''}
              onChange={update('mobile')}
              placeholder="+91 98765 43210"
              className="block w-full rounded-md border border-slate-700 bg-[#0D1320] py-2.5 pr-3 pl-9 text-sm text-slate-100 outline-none focus:border-sky-400"
            />
          </div>
        </label>

        <label className="text-xs font-medium text-slate-300">
          How do you usually travel?
          <select
            value={form.commute_mode}
            onChange={update('commute_mode')}
            className="mt-1.5 block w-full rounded-md border border-slate-700 bg-[#0D1320] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-sky-400"
          >
            <option value="two_wheeler">Two-Wheeler</option>
            <option value="four_wheeler">Four-Wheeler</option>
            <option value="heavy_vehicle">Heavy / Transit Vehicle</option>
          </select>
        </label>

        <label className="text-xs font-medium text-slate-300">
          Emergency contact number
          <div className="relative mt-1.5">
            <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="tel"
              value={form.emergency_contact || ''}
              onChange={update('emergency_contact')}
              placeholder="+91 98765 43210"
              className="block w-full rounded-md border border-slate-700 bg-[#0D1320] py-2.5 pr-3 pl-9 text-sm text-slate-100 outline-none focus:border-sky-400"
            />
          </div>
        </label>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0D1320] px-3.5 py-2.5 text-xs text-slate-400">
        <Mail className="h-4 w-4 shrink-0 text-sky-400" />
        {authUser ? (
          <span>
            Signed in as <span className="text-slate-200">{authUser.email}</span>
          </span>
        ) : (
          <span>Not saved yet — your details stay in this browser until you save your profile.</span>
        )}
      </div>
    </section>
  )
}

function PointCard({ pointKey, title, form, updatePoint }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-[#0D1320] p-4">
      <div className="flex items-center gap-2">
        <MapPin className="h-4 w-4 text-sky-400" />
        <h4 className="text-sm font-medium text-slate-200">{title}</h4>
      </div>

      <label className="mt-3 block text-xs text-slate-400">
        Place name
        <input
          value={form[pointKey].label || ''}
          onChange={updatePoint(pointKey, 'label')}
          className="mt-1 block w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-2 text-sm text-slate-100 outline-none focus:border-sky-400"
        />
      </label>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <label className="text-xs text-slate-400">
          Latitude
          <input
            value={form[pointKey].lat}
            onChange={updatePoint(pointKey, 'lat')}
            inputMode="decimal"
            className="mt-1 block w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-2 font-mono text-xs text-slate-100 outline-none focus:border-sky-400"
          />
        </label>

        <label className="text-xs text-slate-400">
          Longitude
          <input
            value={form[pointKey].lon}
            onChange={updatePoint(pointKey, 'lon')}
            inputMode="decimal"
            className="mt-1 block w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-2 font-mono text-xs text-slate-100 outline-none focus:border-sky-400"
          />
        </label>
      </div>
    </div>
  )
}

function UsualJourneySection({ form, update, updatePoint }) {
  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
      <div className="flex items-center gap-2">
        <Route className="h-4 w-4 text-sky-400" />
        <h3 className="text-sm font-semibold text-slate-100">Usual journey</h3>
      </div>

      <label className="mt-4 block text-xs font-medium text-slate-300">
        Route name
        <input
          value={form.corridor_name}
          onChange={update('corridor_name')}
          placeholder="Home to work"
          className="mt-1.5 block w-full rounded-md border border-slate-700 bg-[#0D1320] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-sky-400"
        />
      </label>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {POINT_FIELDS.map(([key, title]) => (
          <PointCard key={key} pointKey={key} title={title} form={form} updatePoint={updatePoint} />
        ))}
      </div>
    </section>
  )
}

function VerifyEmailSection({ onVerified }) {
  return (
    <section className="rounded-xl border border-sky-400/30 bg-[#111827] p-5">
      <div className="max-w-md">
        <h3 className="text-sm font-semibold text-slate-100">Verify your email to save</h3>
        <p className="mt-1 mb-4 text-xs text-slate-400">
          We'll link your commute profile to this email. Next time, sign in with a one-time code to
          restore it on any device.
        </p>
        <EmailOtpForm
          autoFocus
          sendLabel="Email me a verification code"
          verifyLabel="Verify & save profile"
          onVerified={onVerified}
        />
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function Profile() {
  // ---- Context & state -------------------------------------------------
  const { apiBaseUrl, hasConfiguredApi, setUserProfile, userProfile, authUser, isAuthConfigured } =
    useApp()
  const [form, setForm] = useState(userProfile)
  const [status, setStatus] = useState(null)
  const [saving, setSaving] = useState(false)

  // Profile waiting for the guest to verify their email before it is saved.
  const [pendingProfile, setPendingProfile] = useState(null)

  // ---- Form updaters ---------------------------------------------------
  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }))

  const updatePoint = (point, field) => (event) =>
    setForm((current) => ({
      ...current,
      [point]: { ...current[point], [field]: event.target.value },
    }))

  // ---- Saving ----------------------------------------------------------
  const persistProfile = async (profile) => {
    setSaving(true)
    setStatus(null)

    try {
      await saveUserProfile(toProfilePayload(profile), { baseUrl: apiBaseUrl })
      setUserProfile(profile)
      setPendingProfile(null)
      setStatus({ type: 'success', text: 'Your commute profile has been saved.' })
    } catch (error) {
      setStatus({
        type: 'error',
        text: error.message || 'We could not save your profile. Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  const saveProfile = async (event) => {
    event.preventDefault()

    if (!hasConfiguredApi) {
      setStatus({
        type: 'error',
        text: 'The live backend is not configured. Set VITE_API_BASE_URL and reload.',
      })
      return
    }

    const origin = { ...form.origin, lat: Number(form.origin.lat), lon: Number(form.origin.lon) }
    const destination = {
      ...form.destination,
      lat: Number(form.destination.lat),
      lon: Number(form.destination.lon),
    }

    if (![origin.lat, origin.lon, destination.lat, destination.lon].every(Number.isFinite)) {
      setStatus({
        type: 'error',
        text: 'Please enter valid coordinates for your starting point and destination.',
      })
      return
    }

    const profile = {
      ...form,
      name: (form.name || '').trim(),
      origin,
      destination,
      route_waypoints: [origin, ...form.route_waypoints.slice(1, -1), destination],
    }

    if (!authUser) {
      // Saving is what creates the account: verify the email first.
      if (!isAuthConfigured) {
        setStatus({
          type: 'error',
          text: 'Sign-in is not configured. Set VITE_COGNITO_REGION and VITE_COGNITO_CLIENT_ID and reload.',
        })
        return
      }

      setStatus(null)
      setPendingProfile(profile)
      return
    }

    await persistProfile(profile)
  }

  // ---- Render ----------------------------------------------------------
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <ProfileHeader />

      <form onSubmit={saveProfile} className="space-y-6">
        <AboutYouSection form={form} update={update} authUser={authUser} />
        <UsualJourneySection form={form} update={update} updatePoint={updatePoint} />

        {pendingProfile && !authUser && (
          <VerifyEmailSection onVerified={() => persistProfile(pendingProfile)} />
        )}

        {status && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-3 text-sm ${status.type === 'success' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200' : 'border-red-500/30 bg-red-500/10 text-red-200'}`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {status.text}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
          >
            {saving
              ? 'Saving profile…'
              : !hasConfiguredApi
                ? 'Set Up Live Data'
                : authUser
                  ? 'Save Commute Profile'
                  : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  )
}
