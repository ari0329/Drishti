import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { AlertTriangle, Car, RefreshCw, Route, ShieldAlert, Thermometer, Wind } from 'lucide-react'
import { analyzeRoute } from '../api/drishti'
import DataSourceBadge from '../components/common/DataSourceBadge'
import { useApp } from '../context/useApp'
import { formatCommuteMode, formatVisibilityMeters } from '../utils/formatters'
import { classifyRiskLevel } from '../utils/risk'

const RISK_COLORS = { GREEN: '#10B981', AMBER: '#F59E0B', RED: '#EF4444' }
const asNumber = (value) => (Number.isFinite(Number(value)) ? Number(value) : null)

function RouteMap({ segments, origin, destination }) {
  const elementRef = useRef(null)
  const mapRef = useRef(null)

  useEffect(() => {
    if (!elementRef.current || mapRef.current) return undefined
    const map = L.map(elementRef.current, { zoomControl: false })
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)
    mapRef.current = map
    return () => { map.remove(); mapRef.current = null }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return undefined
    const points = segments.length ? segments.map((item) => [item.lat, item.lon]) : [[origin.lat, origin.lon], [destination.lat, destination.lon]]
    if (points.some(([lat, lon]) => !Number.isFinite(lat) || !Number.isFinite(lon))) return undefined
    const layers = []
    layers.push(L.polyline(points, { color: segments.length ? '#38BDF8' : '#475569', weight: 4, dashArray: segments.length ? undefined : '7 7' }).addTo(map))
    if (segments.length) {
      segments.forEach((item) => {
        const color = RISK_COLORS[String(item.color).toUpperCase()] || '#38BDF8'
        layers.push(L.circleMarker([item.lat, item.lon], { radius: 7, color, weight: 2, fillColor: color, fillOpacity: 0.9 }).bindTooltip(`Segment ${item.index + 1}: ${item.risk} · ${formatVisibilityMeters(item.visibility_m)}`).addTo(map))
      })
    } else {
      ;[[origin, '#10B981', 'Origin'], [destination, '#38BDF8', 'Destination']].forEach(([point, color, label]) => layers.push(L.circleMarker([point.lat, point.lon], { radius: 7, color, weight: 2, fillColor: color, fillOpacity: 0.9 }).bindTooltip(label).addTo(map)))
    }
    map.fitBounds(L.latLngBounds(points), { padding: [34, 34], maxZoom: 14 })
    return () => layers.forEach((layer) => layer.remove())
  }, [destination, origin, segments])
  return <div ref={elementRef} className="h-[360px] w-full bg-[#0D1320]" aria-label="Route corridor map" />
}

export default function RouteAnalysis() {
  const { apiBaseUrl, hasConfiguredApi, userProfile } = useApp()
  const [form, setForm] = useState(() => ({ originLat: String(userProfile.origin.lat), originLon: String(userProfile.origin.lon), destinationLat: String(userProfile.destination.lat), destinationLon: String(userProfile.destination.lon), commuteMode: userProfile.commute_mode }))
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const origin = useMemo(() => ({ lat: asNumber(form.originLat), lon: asNumber(form.originLon) }), [form.originLat, form.originLon])
  const destination = useMemo(() => ({ lat: asNumber(form.destinationLat), lon: asNumber(form.destinationLon) }), [form.destinationLat, form.destinationLon])
  const segments = Array.isArray(result?.segments) ? result.segments : []
  const riskTheme = classifyRiskLevel(result?.route_risk_score)
  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    if (!hasConfiguredApi) { setError({ message: 'The live backend is not configured. Set VITE_API_BASE_URL and reload.' }); return }
    if ([origin.lat, origin.lon, destination.lat, destination.lon].some((value) => value === null)) { setError({ message: 'Enter valid numeric latitude and longitude values for both locations.' }); return }
    setError(null); setIsLoading(true)
    try {
      const savedIntermediatePoints = userProfile.route_waypoints.slice(1, -1).map(({ lat, lon }) => ({ lat, lon }))
      const response = await analyzeRoute({ origin, destination, commute_mode: form.commuteMode, waypoints: [origin, ...savedIntermediatePoints, destination] }, { baseUrl: apiBaseUrl })
      setResult(response)
    } catch (requestError) { setError(requestError); setResult(null) } finally { setIsLoading(false) }
  }

  return <div className="space-y-6">
    <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div className="flex gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-400/10 text-sky-400"><Route className="h-5 w-5" /></div><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold text-slate-100">Route Safety Check</h2>{result && <DataSourceBadge isDemo={false} label="CURRENT CONDITIONS" />}</div><p className="mt-1 text-sm text-slate-400">See visibility and fog risk across your commute before you leave.</p></div></div></div></section>
    <div className="grid gap-6 xl:grid-cols-12">
      <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-800/90 bg-[#111827] p-5 xl:col-span-4"><div><h3 className="text-sm font-semibold text-slate-100">Your journey</h3><p className="mt-1 text-xs text-slate-400">Enter your start and destination to check conditions along the way.</p></div>{[['Starting point', 'originLat', 'originLon'], ['Destination', 'destinationLat', 'destinationLon']].map(([label, lat, lon]) => <fieldset key={label} className="rounded-lg border border-slate-800 bg-[#0D1320] p-3.5"><legend className="px-1 text-xs font-medium text-slate-300">{label}</legend><div className="grid grid-cols-2 gap-2.5"><label className="text-[11px] text-slate-400">Latitude<input value={form[lat]} onChange={update(lat)} inputMode="decimal" className="mt-1 block w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-2 font-mono text-xs text-slate-100 outline-none focus:border-sky-400" /></label><label className="text-[11px] text-slate-400">Longitude<input value={form[lon]} onChange={update(lon)} inputMode="decimal" className="mt-1 block w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-2 font-mono text-xs text-slate-100 outline-none focus:border-sky-400" /></label></div></fieldset>)}<label className="block text-xs font-medium text-slate-300">How are you travelling?<select value={form.commuteMode} onChange={update('commuteMode')} className="mt-1.5 block w-full rounded-md border border-slate-700 bg-[#0D1320] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-sky-400"><option value="two_wheeler">Two-Wheeler</option><option value="four_wheeler">Four-Wheeler</option><option value="heavy_vehicle">Heavy / Transit Vehicle</option></select></label>{error && <div role="alert" className="flex gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"><AlertTriangle className="h-4 w-4 shrink-0 text-red-400" /><span>{error.message}</span></div>}<button type="submit" disabled={isLoading} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"><RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />{isLoading ? 'Checking conditions…' : hasConfiguredApi ? 'Check Route Safety' : 'Set Up Live Data'}</button></form>
      <section className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#111827] xl:col-span-8"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4"><div><h3 className="text-sm font-semibold text-slate-100">Route conditions map</h3><p className="mt-0.5 text-xs text-slate-400">{segments.length ? `${segments.length} points checked along your route` : 'Preview of your starting point and destination'}</p></div><div className="flex gap-3 text-[11px] text-slate-400"><span>● <i className="text-emerald-400 not-italic">LOW</i></span><span>● <i className="text-amber-400 not-italic">MODERATE</i></span><span>● <i className="text-red-400 not-italic">CRITICAL</i></span></div></div><RouteMap segments={segments} origin={origin} destination={destination} /></section>
    </div>
    {result && <><section className="grid gap-4 md:grid-cols-3"><div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5"><div className="flex items-center gap-2 text-xs text-slate-400"><ShieldAlert className="h-4 w-4 text-sky-400" />ROUTE RISK SCORE</div><div className={`mt-3 font-mono text-4xl font-bold ${riskTheme.text}`}>{result.route_risk_score}<span className="text-base text-slate-500">/100</span></div><div className={`mt-2 inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${riskTheme.bg} ${riskTheme.border} ${riskTheme.text}`}>{riskTheme.label} RISK</div></div><div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5"><div className="flex items-center gap-2 text-xs text-slate-400"><Wind className="h-4 w-4 text-sky-400" />FOG TREND</div><div className="mt-3 text-2xl font-semibold capitalize text-slate-100">{result.fog_trend || 'Unknown'}</div><p className="mt-2 text-xs text-slate-400">Computed from segment dew-point spreads.</p></div><div className="rounded-xl border border-slate-800/90 bg-[#111827] p-5"><div className="flex items-center gap-2 text-xs text-slate-400"><Car className="h-4 w-4 text-sky-400" />ANALYZED VEHICLE</div><div className="mt-3 text-2xl font-semibold text-slate-100">{formatCommuteMode(result.commute_mode)}</div><p className="mt-2 text-xs text-slate-400">Vehicle-specific safety protocol applied.</p></div></section>
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5"><div className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-sky-400" /><h3 className="text-sm font-semibold text-slate-100">Backend driving advisory</h3></div><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><div className="rounded-lg bg-[#0D1320] p-3"><span className="text-[11px] text-slate-400">Maximum speed</span><p className="mt-1 font-mono text-lg font-semibold text-slate-100">≤ {result.advisory?.max_speed_kmh ?? '—'} km/h</p></div><div className="rounded-lg bg-[#0D1320] p-3"><span className="text-[11px] text-slate-400">Stopping distance</span><p className="mt-1 font-mono text-lg font-semibold text-slate-100">{result.advisory?.recommended_stopping_distance_m ?? '—'} m</p></div><div className="rounded-lg bg-[#0D1320] p-3"><span className="text-[11px] text-slate-400">Lighting</span><p className="mt-1 text-sm font-semibold text-slate-100">{result.advisory?.use_low_beam_or_fog_lamps ? 'Use low-beam / fog lamps' : 'Normal lighting'}</p></div><div className="rounded-lg bg-[#0D1320] p-3"><span className="text-[11px] text-slate-400">Two-wheeler exposure</span><p className="mt-1 text-sm font-semibold text-slate-100">{result.advisory?.two_wheeler_exposure_warning ? 'High exposure warning' : 'No specific warning'}</p></div></div></section>
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-5"><div className="flex items-center justify-between"><div><h3 className="text-sm font-semibold text-slate-100">Live segment telemetry</h3><p className="mt-1 text-xs text-slate-400">Each row is returned directly by the route-analysis Lambda.</p></div><DataSourceBadge isDemo={false} label="LIVE SEGMENTS" /></div><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="border-b border-slate-800 text-[11px] tracking-wide text-slate-400 uppercase"><tr><th className="px-3 py-3">Segment</th><th className="px-3 py-3">Coordinates</th><th className="px-3 py-3">Visibility</th><th className="px-3 py-3">Temp / Dew Point</th><th className="px-3 py-3">ΔT</th><th className="px-3 py-3">Risk</th><th className="px-3 py-3">Condensation</th></tr></thead><tbody>{segments.map((segment) => { const theme = classifyRiskLevel(segment.risk || segment.color || segment.segment_score); return <tr key={`${segment.index}-${segment.lat}-${segment.lon}`} className="border-b border-slate-800/70 text-slate-300"><td className="px-3 py-3 font-mono">{Number(segment.index) + 1}</td><td className="px-3 py-3 font-mono text-slate-400">{Number(segment.lat).toFixed(4)}, {Number(segment.lon).toFixed(4)}</td><td className="px-3 py-3 font-mono">{formatVisibilityMeters(segment.visibility_m)}</td><td className="px-3 py-3"><Thermometer className="mr-1 inline h-3.5 w-3.5 text-sky-400" />{segment.temp_c ?? '—'}°C / {segment.dew_point_c ?? '—'}°C</td><td className="px-3 py-3 font-mono">{segment.dew_point_spread_c ?? '—'}°C</td><td className="px-3 py-3"><span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${theme.bg} ${theme.border} ${theme.text}`}>{segment.risk || 'UNKNOWN'}</span></td><td className="px-3 py-3">{segment.rapid_condensation_risk ? <span className="text-red-300">Yes</span> : <span className="text-slate-400">No</span>}</td></tr>})}</tbody></table></div></section></>}
  </div>
}
