import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CircleDot,
  Clock,
  Flag,
  Loader2,
  LogIn,
  Radar,
  ShieldCheck,
  User,
} from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { searchPlaces } from '../api/geocoding'
import EmailOtpForm from '../components/auth/EmailOtpForm'
import { DrishtiLogo } from '../components/layout/Sidebar'
import PlaceInput from '../components/welcome/PlaceInput'
import UseLocationButton from '../components/welcome/UseLocationButton'
import { useApp } from '../context/useApp'

const FEATURES = [
  {
    icon: Radar,
    title: 'Corridor risk intelligence',
    text: 'Every stretch of your route scored from live, road-level weather — not a city-wide average.',
  },
  {
    icon: Clock,
    title: 'Optimal departure windows',
    text: 'Hour-by-hour visibility across the 05:00–11:00 IST fog window, so you leave at the clearest moment.',
  },
  {
    icon: BellRing,
    title: 'Guardian alerts & SOS',
    text: 'Pre-dawn advisories and one-tap emergency outreach to the people who matter most.',
  },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const fromProfilePoint = (point) =>
  point
    ? { text: point.label || '', place: point.label ? point : null }
    : { text: '', place: null }

async function resolvePlace(field, label) {
  if (field.place) return field.place

  const text = field.text.trim()
  if (!text) throw new Error(`Please enter your ${label}.`)

  const [best] = await searchPlaces(text, { limit: 1 })
  if (!best) {
    throw new Error(`We couldn't locate “${text}”. Try a nearby landmark or choose a suggestion.`)
  }

  return best
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------


export default function Welcome() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { userProfile, startJourney, authUser, isAuthConfigured, loadSavedProfile } = useApp()

  const [mode, setMode] = useState(() =>
    searchParams.get('mode') === 'signin' && isAuthConfigured && !authUser ? 'signin' : 'plan',
  )
  const [name, setName] = useState(userProfile?.name || '')
  const [source, setSource] = useState(() => fromProfilePoint(userProfile?.origin))
  const [destination, setDestination] = useState(() => fromProfilePoint(userProfile?.destination))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)

  const analyze = async (event) => {
    event.preventDefault()
    setError(null)

    if (!name.trim()) {
      setError('Please tell us your name.')
      return
    }

    setBusy(true)

    try {
      const [origin, dest] = await Promise.all([
        resolvePlace(source, 'starting point'),
        resolvePlace(destination, 'destination'),
      ])

      if (origin.lat === dest.lat && origin.lon === dest.lon) {
        throw new Error('Your starting point and destination look identical. Please choose two different places.')
      }
      setSource({ text: origin.label, place: origin })
      setDestination({ text: dest.label, place: dest })
      startJourney({ name: name.trim(), origin, destination: dest })
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const handleSignedIn = async () => {
    const { found } = await loadSavedProfile()

    if (found) {
      navigate('/', { replace: true })
      return
    }

    setMode('plan')
    setNotice(
      'You’re signed in. There’s no saved commute yet — plan your journey below and save it anytime from your Commuter Profile.',
    )
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Atmosphere: soft fog glows and a faint survey grid */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -left-32 h-[520px] w-[520px] rounded-full bg-sky-500/15 blur-3xl" />
        <div className="absolute top-1/3 left-1/3 h-[420px] w-[620px] rounded-full bg-slate-400/10 blur-3xl" />
        <div className="absolute -right-24 -bottom-40 h-[480px] w-[480px] rounded-full bg-cyan-400/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgb(148 163 184) 1px, transparent 1px), linear-gradient(to bottom, rgb(148 163 184) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            maskImage: 'radial-gradient(ellipse at 30% 40%, black 20%, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(ellipse at 30% 40%, black 20%, transparent 75%)',
          }}
        />
      </div>

      <div className="relative mx-auto grid min-h-screen max-w-[1280px] items-center gap-10 px-5 py-10 grid-cols-1 sm:px-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16">
        {/* Story */}
        <section className="order-2 max-w-2xl min-w-0 lg:order-1">
          <DrishtiLogo />

          <span className="mt-10 inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-sky-400/10 px-3 py-1 text-[11px] font-medium tracking-wide text-sky-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-400" />
            Hyperlocal fog &amp; visibility intelligence
          </span>

          <h1 className="mt-5 text-3xl leading-[1.1] font-semibold tracking-tight sm:text-5xl">
            When the horizon fades,
            <br />
            <span className="bg-gradient-to-r from-sky-300 via-sky-400 to-cyan-300 bg-clip-text text-transparent">
              Drishti keeps watch.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
            Drishti reads the atmosphere along your exact corridor — dew-point spreads, fog trends and visibility,
            segment by segment — and distils it into one decisive answer: how safe the road is right now, and the
            wisest moment to set out.
          </p>

          <ul className="mt-9 grid gap-4 sm:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)]/60 p-4 backdrop-blur-sm">
                <Icon className="h-5 w-5 text-sky-400" />
                <p className="mt-3 text-sm font-semibold">{title}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{text}</p>
              </li>
            ))}
          </ul>

          <p className="mt-8 flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Private by design — your journey stays in this browser until you choose to save a profile.
          </p>
        </section>

        {/* Card */}
        <aside className="order-1 w-full max-w-md justify-self-center lg:order-2 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)]/90 p-6 shadow-2xl shadow-black/30 backdrop-blur-md lg:justify-self-end">
          {mode === 'plan' ? (
            <>
              <h2 className="text-lg font-semibold">Begin your journey</h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Tell us where you&rsquo;re headed and we&rsquo;ll read the road ahead.
              </p>

              {notice && (
                <div role="status" className="mt-4 flex gap-2 rounded-lg border border-sky-400/25 bg-sky-400/10 p-2.5 text-xs text-sky-300">
                  <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              <form onSubmit={analyze} className="mt-5 space-y-4" noValidate>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Your name
                  <div className="relative mt-1.5">
                    <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="given-name"
                      maxLength={80}
                      placeholder="e.g. Swastika"
                      className="block w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-inset)] py-2.5 pr-3 pl-9 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                    />
                  </div>
                </label>

                <PlaceInput
                  label="Starting point"
                  placeholder="Where does your commute begin?"
                  value={source}
                  onChange={setSource}
                  icon={CircleDot}
                  accent="text-emerald-400"
                />
                <div className="-mt-2">
                  <UseLocationButton onPlace={(place) => setSource({ text: place.label, place })} />
                </div>

                <PlaceInput
                  label="Destination"
                  placeholder="Where are you headed?"
                  value={destination}
                  onChange={setDestination}
                  icon={Flag}
                  accent="text-sky-400"
                />
                <div className="-mt-2">
                  <UseLocationButton
                    onPlace={(place) => setDestination({ text: place.label, place })}
                  />
                </div>

                {error && (
                  <div role="alert" className="flex gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
                    <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400 disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
                  {busy ? 'Locating your route…' : 'Analyze Route'}
                </button>
              </form>

              {isAuthConfigured && (
                authUser ? (
                  <p className="mt-5 border-t border-[var(--border-default)] pt-4 text-center text-[11px] text-[var(--text-secondary)]">
                    Signed in as <span className="text-[var(--text-primary)]">{authUser.email}</span>
                  </p>
                ) : (
                  <div className="mt-5 border-t border-[var(--border-default)] pt-4 text-center">
                    <p className="text-[11px] text-[var(--text-secondary)]">Already saved your commute?</p>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signin')
                        setError(null)
                      }}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      Sign in with email
                    </button>
                  </div>
                )
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setMode('plan')}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-sky-400"
              >
                <ArrowLeft className="h-3 w-3" />
                Plan a journey without signing in
              </button>
              <h2 className="mt-3 text-lg font-semibold">Welcome back</h2>
              <p className="mt-1 mb-5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Sign in with a one-time code to restore your saved commute on any device.
              </p>
              <EmailOtpForm autoFocus onVerified={handleSignedIn} />
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
