import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Car,
  CircleDot,
  Flag,
  LocateFixed,
  RefreshCw,
  Route,
  ShieldAlert,
  Thermometer,
  Wind,
} from 'lucide-react'
import { analyzeRoute } from '../api/drishti'
import { searchPlaces } from '../api/geocoding'
import DataSourceBadge from '../components/common/DataSourceBadge'
import NavigationRouteMap from '../components/route/NavigationRouteMap'
import { useLiveLocation } from '../components/route/useLiveLocation'
import PlaceInput from '../components/welcome/PlaceInput'
import UseLocationButton from '../components/welcome/UseLocationButton'
import { useApp } from '../context/useApp'
import { formatCommuteMode, formatVisibilityMeters } from '../utils/formatters'
import { classifyRiskLevel } from '../utils/risk'

// ---------------------------------------------------------------------------
// Constants & helpers
// ---------------------------------------------------------------------------

const NO_POINT = { lat: null, lon: null }
const LIVE_TEXT = 'My live location'

const toPoint = (place) => (place ? { lat: place.lat, lon: place.lon } : NO_POINT)

const fromProfilePoint = (point) => ({
  text: point?.label || '',
  place: point ? { ...point, label: point.label || '' } : null,
})

/** A chosen suggestion, or the best match for what was typed. */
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
// Presentational sections
// ---------------------------------------------------------------------------

function PageHeader({ result }) {
  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-400/10 text-sky-400">
            <Route className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-100">Route Safety Check</h2>
              {result && <DataSourceBadge isDemo={false} label="CURRENT CONDITIONS" />}
            </div>
            <p className="mt-1 text-sm text-slate-400">
              See visibility and fog risk across your commute before you leave.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

function MapLegend({ showNotSampled }) {
  return (
    <div className="flex gap-3 text-[11px] text-slate-400">
      <span>
        ● <i className="text-emerald-400 not-italic">LOW</i>
      </span>
      <span>
        ● <i className="text-amber-400 not-italic">MODERATE</i>
      </span>
      <span>
        ● <i className="text-red-400 not-italic">CRITICAL</i>
      </span>
      {showNotSampled && (
        <span>
          ┄ <i className="text-slate-400 not-italic">NOT SAMPLED</i>
        </span>
      )}
    </div>
  )
}

function SummaryCards({ result, riskTheme }) {
  return (
    <section className="grid gap-4 md:grid-cols-3">
      <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldAlert className="h-4 w-4 text-sky-400" />
          ROUTE RISK SCORE
        </div>
        <div className={`mt-3 font-mono text-4xl font-bold ${riskTheme.text}`}>
          {result.route_risk_score}
          <span className="text-base text-slate-500">/100</span>
        </div>
        <div
          className={`mt-2 inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${riskTheme.bg} ${riskTheme.border} ${riskTheme.text}`}
        >
          {riskTheme.label} RISK
        </div>
      </div>

      <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Wind className="h-4 w-4 text-sky-400" />
          FOG TREND
        </div>
        <div className="mt-3 text-2xl font-semibold capitalize text-slate-100">
          {result.fog_trend || 'Unknown'}
        </div>
        <p className="mt-2 text-xs text-slate-400">Computed from segment dew-point spreads.</p>
      </div>

      <div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Car className="h-4 w-4 text-sky-400" />
          ANALYZED VEHICLE
        </div>
        <div className="mt-3 text-2xl font-semibold text-slate-100">
          {formatCommuteMode(result.commute_mode)}
        </div>
        <p className="mt-2 text-xs text-slate-400">Vehicle-specific safety protocol applied.</p>
      </div>
    </section>
  )
}

function AdvisoryPanel({ advisory }) {
  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-sky-400" />
        <h3 className="text-sm font-semibold text-slate-100">Backend driving advisory</h3>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg bg-[#0D1320] p-3">
          <span className="text-[11px] text-slate-400">Maximum speed</span>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-100">
            ≤ {advisory?.max_speed_kmh ?? '—'} km/h
          </p>
        </div>

        <div className="rounded-lg bg-[#0D1320] p-3">
          <span className="text-[11px] text-slate-400">Stopping distance</span>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-100">
            {advisory?.recommended_stopping_distance_m ?? '—'} m
          </p>
        </div>

        <div className="rounded-lg bg-[#0D1320] p-3">
          <span className="text-[11px] text-slate-400">Lighting</span>
          <p className="mt-1 text-sm font-semibold text-slate-100">
            {advisory?.use_low_beam_or_fog_lamps ? 'Use low-beam / fog lamps' : 'Normal lighting'}
          </p>
        </div>

        <div className="rounded-lg bg-[#0D1320] p-3">
          <span className="text-[11px] text-slate-400">Two-wheeler exposure</span>
          <p className="mt-1 text-sm font-semibold text-slate-100">
            {advisory?.two_wheeler_exposure_warning ? 'High exposure warning' : 'No specific warning'}
          </p>
        </div>
      </div>
    </section>
  )
}

function SegmentRow({ segment }) {
  const theme = classifyRiskLevel(segment.risk || segment.color || segment.segment_score)

  return (
    <tr className="border-b border-slate-800/70 text-slate-300">
      <td className="px-3 py-3 font-mono">{Number(segment.index) + 1}</td>
      <td className="px-3 py-3 font-mono text-slate-400">
        {Number(segment.lat).toFixed(4)}, {Number(segment.lon).toFixed(4)}
      </td>
      <td className="px-3 py-3 font-mono">{formatVisibilityMeters(segment.visibility_m)}</td>
      <td className="px-3 py-3">
        <Thermometer className="mr-1 inline h-3.5 w-3.5 text-sky-400" />
        {segment.temp_c ?? '—'}°C / {segment.dew_point_c ?? '—'}°C
      </td>
      <td className="px-3 py-3 font-mono">{segment.dew_point_spread_c ?? '—'}°C</td>
      <td className="px-3 py-3">
        <span
          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${theme.bg} ${theme.border} ${theme.text}`}
        >
          {segment.risk || 'UNKNOWN'}
        </span>
      </td>
      <td className="px-3 py-3">
        {segment.rapid_condensation_risk ? (
          <span className="text-red-300">Yes</span>
        ) : (
          <span className="text-slate-400">No</span>
        )}
      </td>
    </tr>
  )
}

function SegmentTelemetry({ segments }) {
  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Live segment telemetry</h3>
          <p className="mt-1 text-xs text-slate-400">
            Each row is returned directly by the route-analysis Lambda.
          </p>
        </div>
        <DataSourceBadge isDemo={false} label="LIVE SEGMENTS" />
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-slate-800 text-[11px] tracking-wide text-slate-400 uppercase">
            <tr>
              <th className="px-3 py-3">Segment</th>
              <th className="px-3 py-3">Coordinates</th>
              <th className="px-3 py-3">Visibility</th>
              <th className="px-3 py-3">Temp / Dew Point</th>
              <th className="px-3 py-3">ΔT</th>
              <th className="px-3 py-3">Risk</th>
              <th className="px-3 py-3">Condensation</th>
            </tr>
          </thead>
          <tbody>
            {segments.map((segment) => (
              <SegmentRow key={`${segment.index}-${segment.lat}-${segment.lon}`} segment={segment} />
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

export default function RouteAnalysis() {
  // ---- Context & form state --------------------------------------------
  const { apiBaseUrl, hasConfiguredApi, userProfile } = useApp()
  const [commuteMode, setCommuteMode] = useState(userProfile.commute_mode)
  const [startField, setStartField] = useState(() => fromProfilePoint(userProfile.origin))
  const [destinationField, setDestinationField] = useState(() =>
    fromProfilePoint(userProfile.destination),
  )

  // The start is either a named place or the user's live location. The live start stays fixed at the first GPS fix
  // (the map re-routes it when the user leaves the road), so the route is not rebuilt on every GPS update.
  const [liveStart, setLiveStart] = useState(false)
  const [liveAnchor, setLiveAnchor] = useState(null)
  const [journeyOn, setJourneyOn] = useState(false)
  const live = useLiveLocation()

  // ---- Request state ---------------------------------------------------
  const [panelHost, setPanelHost] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [isLoading, setIsLoading] = useState(false)

  // ---- Derived values --------------------------------------------------
  if (liveStart && live.position && !liveAnchor) {
    setLiveAnchor({ lat: live.position.lat, lon: live.position.lon })
  }

  const origin = useMemo(
    () => toPoint(liveStart ? liveAnchor : startField.place),
    [liveStart, liveAnchor, startField.place],
  )
  const destination = useMemo(() => toPoint(destinationField.place), [destinationField.place])
  const destinationLabel = destinationField.place?.label || ''

  // What the starting-point box shows: the live position as it moves, or the chosen place. While live, the box is empty
  // with "My live location" as its placeholder, so typing a place name starts a clean search.
  const startValue = liveStart
    ? {
        text: '',
        place: live.position
          ? { lat: live.position.lat, lon: live.position.lon, label: LIVE_TEXT }
          : null,
      }
    : startField

  const segments = useMemo(
    () => (Array.isArray(result?.segments) ? result.segments : []),
    [result],
  )
  const riskTheme = classifyRiskLevel(result?.route_risk_score)

  // ---- Handlers --------------------------------------------------------
  const useLiveStart = () => {
    setLiveStart(true)
    setLiveAnchor(null)
    setJourneyOn(false)
    live.start()
  }

  const changeStart = (next) => {
    if (liveStart) {
      live.stop()
      setLiveStart(false)
      setLiveAnchor(null)
      setJourneyOn(false)
    }

    setStartField(next)
  }

  const submit = async (event) => {
    event.preventDefault()

    if (!hasConfiguredApi) {
      setError({ message: 'The live backend is not configured. Set VITE_API_BASE_URL and reload.' })
      return
    }

    setError(null)
    setIsLoading(true)

    try {
      if (liveStart && !live.position) {
        throw new Error('Waiting for your live location. Allow location access, then try again.')
      }

      const [from, to] = await Promise.all([
        liveStart ? Promise.resolve(live.position) : resolvePlace(startField, 'starting point'),
        resolvePlace(destinationField, 'destination'),
      ])

      if (from.lat === to.lat && from.lon === to.lon) {
        throw new Error(
          'Your starting point and destination look identical. Please choose two different places.',
        )
      }

      if (!liveStart) setStartField({ text: from.label, place: from })
      setDestinationField({ text: to.label, place: to })

      const start = { lat: from.lat, lon: from.lon }
      const end = { lat: to.lat, lon: to.lon }

      // Saved in-between stops only belong to the saved journey, so use them only while both ends are unchanged.
      const saved = userProfile.route_waypoints
      const sameJourney =
        !liveStart &&
        saved[0].lat === start.lat &&
        saved[0].lon === start.lon &&
        saved[saved.length - 1].lat === end.lat &&
        saved[saved.length - 1].lon === end.lon
      const intermediatePoints = sameJourney
        ? saved.slice(1, -1).map(({ lat, lon }) => ({ lat, lon }))
        : []

      const response = await analyzeRoute(
        {
          origin: start,
          destination: end,
          commute_mode: commuteMode,
          waypoints: [start, ...intermediatePoints, end],
        },
        { baseUrl: apiBaseUrl },
      )

      setResult(response)
    } catch (requestError) {
      setError(requestError)
      setResult(null)
    } finally {
      setIsLoading(false)
    }
  }

  // ---- Render ----------------------------------------------------------
  return (
    <div className="space-y-6">
      <PageHeader result={result} />

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Route conditions map */}
        <section className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#111827] xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Route conditions map</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                {segments.length
                  ? `${segments.length} points checked along your route · road sections coloured by nearest checkpoint`
                  : 'Road route preview from your starting point to your destination'}
              </p>
            </div>
            <MapLegend showNotSampled={segments.length > 0} />
          </div>

          <NavigationRouteMap
            panelHost={panelHost}
            segments={segments}
            origin={origin}
            destination={destination}
            destinationLabel={destinationLabel}
            loc={live}
            liveStart={liveStart}
            journeyOn={journeyOn}
            onStartJourney={() => setJourneyOn(true)}
            onStopJourney={() => setJourneyOn(false)}
          />
        </section>

        {/* Turn-by-turn directions (rendered into this host by the map) */}
        <div className="space-y-6 xl:col-span-4">
          <section className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#111827]">
            <div className="border-b border-slate-800 px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-100">Road suggestions</h3>
              <p className="mt-0.5 text-xs text-slate-400">Turn-by-turn directions for your route</p>
            </div>
            <div ref={setPanelHost} />
          </section>
        </div>
      </div>

      {/* Journey form */}
      <form
        onSubmit={submit}
        className="mx-auto w-full max-w-3xl space-y-5 rounded-xl border border-slate-800/90 bg-[#111827] p-5 "
      >
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Your journey</h3>
          <p className="mt-1 text-xs text-slate-400">
            Type a place name for your start and destination, or use your live location as the start.
          </p>
        </div>

        <PlaceInput
          label="Starting point"
          placeholder={
            liveStart
              ? 'My live location — type a place to change'
              : 'Type a place, or use your live location'
          }
          value={startValue}
          onChange={changeStart}
          icon={CircleDot}
          accent="text-emerald-400"
        />

        <div className="-mt-3 space-y-1">
          <button
            type="button"
            onClick={useLiveStart}
            disabled={liveStart}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition ${liveStart ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-slate-700 text-sky-300 hover:border-sky-400'}`}
          >
            <LocateFixed className="h-3.5 w-3.5" />
            {liveStart
              ? live.position
                ? 'Using your live location'
                : 'Finding your location…'
              : 'Use my live location'}
          </button>
          {liveStart && live.error && (
            <p role="alert" className="text-[10px] text-amber-400">
              {live.error.message}
            </p>
          )}
        </div>

        <PlaceInput
          label="Destination"
          placeholder="Where are you headed?"
          value={destinationField}
          onChange={setDestinationField}
          icon={Flag}
          accent="text-sky-400"
        />

        <div className="-mt-3">
          <UseLocationButton onPlace={(place) => setDestinationField({ text: place.label, place })} />
        </div>

        <label className="block text-xs font-medium text-slate-300">
          How are you travelling?
          <select
            value={commuteMode}
            onChange={(event) => setCommuteMode(event.target.value)}
            className="mt-1.5 block w-full rounded-md border border-slate-700 bg-[#0D1320] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-sky-400"
          >
            <option value="two_wheeler">Two-Wheeler</option>
            <option value="four_wheeler">Four-Wheeler</option>
            <option value="heavy_vehicle">Heavy / Transit Vehicle</option>
          </select>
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
          disabled={isLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          {isLoading
            ? 'Checking conditions…'
            : hasConfiguredApi
              ? 'Check Route Safety'
              : 'Set Up Live Data'}
        </button>
      </form>

      {/* Results */}
      {result && (
        <>
          <SummaryCards result={result} riskTheme={riskTheme} />
          <AdvisoryPanel advisory={result.advisory} />
          <SegmentTelemetry segments={segments} />
        </>
      )}
    </div>
  )
}
