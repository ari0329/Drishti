import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { AlertTriangle, LoaderCircle, RefreshCw } from 'lucide-react'
import { describeStep } from '../../api/routing'
import { formatVisibilityMeters } from '../../utils/formatters'
import { cumulativeDistances, formatRouteDistance, metersPerPixel, niceMarkerInterval, pointAtDistance } from '../../utils/routeGeometry'
import { buildRiskRuns, segmentRiskTheme, worstRiskAlong } from '../../utils/routeRisk'
import NavigationPanel from './NavigationPanel'
import { useRoadRoute } from './useRoadRoute'

const NEUTRAL_ROUTE = '#38BDF8'
const UNSAMPLED_ROUTE = '#94A3B8'
const CASING = '#0B1220'
const MANEUVER_MIN_ZOOM = 14
const ROAD_LABEL_MIN_ZOOM = 12
const MAX_DISTANCE_MARKERS = 60

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const labelIcon = (className, text) => L.divIcon({ className: 'drishti-map-label-anchor', iconSize: [0, 0], iconAnchor: [0, 0], html: `<span class="${className}">${escapeHtml(text)}</span>` })
const pinIcon = (variant, letter) => L.divIcon({ className: 'drishti-map-label-anchor', iconSize: [0, 0], iconAnchor: [0, 0], html: `<span class="drishti-pin drishti-pin--${variant}">${letter}</span>` })
const validPoint = (p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon)

/** Groups consecutive OSRM steps on the same named road so each road is labelled once. */
function roadLabelGroups(steps) {
  const groups = []
  steps.forEach((step) => {
    const label = step.name || step.ref
    const last = groups[groups.length - 1]
    if (last && last.label === label) {
      last.points.push(...step.geometry.slice(1))
      last.distance += step.distance
    } else {
      groups.push({ label, points: [...step.geometry], distance: step.distance })
    }
  })
  return groups.filter((g) => g.label && g.points.length > 1)
}

export default function NavigationRouteMap({ segments, origin, destination, panelHost = null}) {
  const elementRef = useRef(null)
  const mapRef = useRef(null)
  const maneuverMarkersRef = useRef(new Map())
  const [selectedStep, setSelectedStep] = useState(null)
  const { status, route, error, retry } = useRoadRoute(origin, destination)

  const geometry = route?.geometry
  const cumulative = useMemo(() => (geometry ? cumulativeDistances(geometry) : []), [geometry])
  const riskModel = useMemo(() => buildRiskRuns(geometry, segments), [geometry, segments])
  const stepRisks = useMemo(() => (route?.steps || []).map((step) => (segments.length ? worstRiskAlong(step.geometry, riskModel.checkpoints) : null)), [route, segments, riskModel])

  // One-time map setup (reuses the existing OpenStreetMap tile layer, which already renders street names).
  useEffect(() => {
    if (!elementRef.current || mapRef.current) return undefined
    const map = L.map(elementRef.current, { zoomControl: false })
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors · Routing &copy; OSRM',
      maxZoom: 19,
    }).addTo(map)
    mapRef.current = map
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(elementRef.current)
    return () => { observer.disconnect(); map.remove(); mapRef.current = null }
  }, [])

  // Route line, risk overlay, checkpoints, start/destination pins and maneuver points.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !validPoint(origin) || !validPoint(destination)) return undefined
    const group = L.layerGroup().addTo(map)
    const maneuvers = L.layerGroup()
    maneuverMarkersRef.current = new Map()
    const hasAnalysis = segments.length > 0
    let bounds

    if (geometry) {
      L.polyline(geometry, { color: CASING, weight: 10, opacity: 0.55, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(group)
      if (hasAnalysis) {
        riskModel.runs.forEach((run) => {
          const theme = run.checkpoint?.theme
          const line = L.polyline(run.points, theme
            ? { color: theme.hex, weight: 6, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }
            : { color: UNSAMPLED_ROUTE, weight: 5, opacity: 0.9, dashArray: '2 9', lineCap: 'round' })
          const seg = run.checkpoint?.segment
          line.bindTooltip(theme
            ? `${theme.label} fog risk · nearest checkpoint ${Number(seg.index) + 1} · ${formatVisibilityMeters(seg.visibility_m)}`
            : 'No Drishti checkpoint within 2 km of this stretch', { sticky: true })
          line.addTo(group)
        })
      } else {
        L.polyline(geometry, { color: NEUTRAL_ROUTE, weight: 6, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }).bindTooltip('Road route · run a safety check to overlay fog risk', { sticky: true }).addTo(group)
      }
      bounds = L.latLngBounds(geometry)

      route.steps.forEach((step, i) => {
        if (!step.location || step.type === 'depart' || step.type === 'arrive') return
        const marker = L.circleMarker(step.location, { radius: 5, color: CASING, weight: 2, fillColor: '#F8FAFC', fillOpacity: 1 })
          .bindTooltip(`${describeStep(step)} · then ${formatRouteDistance(step.distance)}`, { direction: 'top', offset: [0, -6] })
          .on('click', () => setSelectedStep(i))
        marker.addTo(maneuvers)
        maneuverMarkersRef.current.set(i, marker)
      })
    } else {
      // Fallback: original straight corridor view when road routing is unavailable.
      const points = hasAnalysis ? segments.map((s) => [Number(s.lat), Number(s.lon)]) : [[origin.lat, origin.lon], [destination.lat, destination.lon]]
      if (points.every(([a, b]) => Number.isFinite(a) && Number.isFinite(b))) {
        L.polyline(points, { color: hasAnalysis ? NEUTRAL_ROUTE : '#475569', weight: 4, dashArray: hasAnalysis ? undefined : '7 7' }).bindTooltip('Straight-line corridor (not a road route)', { sticky: true }).addTo(group)
        bounds = L.latLngBounds(points)
      }
    }

    // Backend checkpoints keep their existing risk colours and readings.
    const offsets = new Map(riskModel.checkpointOffsets.map((cp) => [cp.segment, cp.offset]))
    segments.forEach((item) => {
      const lat = Number(item.lat)
      const lon = Number(item.lon)
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return
      const color = segmentRiskTheme(item)?.hex || NEUTRAL_ROUTE
      const offset = offsets.get(item)
      const offRoad = geometry && Number.isFinite(offset) && offset > 150 ? ` · ${formatRouteDistance(offset)} from road` : ''
      L.circleMarker([lat, lon], { radius: 7, color: '#0B1220', weight: 2, fillColor: color, fillOpacity: 0.95 })
        .bindTooltip(`Checkpoint ${Number(item.index) + 1}: ${item.risk || 'UNKNOWN'} · ${formatVisibilityMeters(item.visibility_m)}${offRoad}`)
        .addTo(group)
      bounds = bounds ? bounds.extend([lat, lon]) : L.latLngBounds([[lat, lon]])
    })

    const start = geometry ? geometry[0] : [origin.lat, origin.lon]
    const end = geometry ? geometry[geometry.length - 1] : [destination.lat, destination.lon]
    L.marker(start, { icon: pinIcon('start', 'A'), keyboard: false, zIndexOffset: 1000 }).bindTooltip('Starting point', { direction: 'top', offset: [0, -16] }).addTo(group)
    L.marker(end, { icon: pinIcon('end', 'B'), keyboard: false, zIndexOffset: 1000 }).bindTooltip('Destination', { direction: 'top', offset: [0, -16] }).addTo(group)

    const syncManeuvers = () => {
      if (map.getZoom() >= MANEUVER_MIN_ZOOM) maneuvers.addTo(map)
      else maneuvers.remove()
    }
    map.on('zoomend', syncManeuvers)
    if (bounds?.isValid()) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 })
    syncManeuvers()

    return () => {
      map.off('zoomend', syncManeuvers)
      group.remove()
      maneuvers.remove()
    }
  }, [destination, origin, segments, geometry, route, riskModel])

  // Zoom-aware distance markers and road-name labels, both derived from the actual route geometry.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !geometry || !route) return undefined
    const group = L.layerGroup().addTo(map)
    const total = cumulative[cumulative.length - 1]
    const labelGroups = roadLabelGroups(route.steps)

    const render = () => {
      group.clearLayers()
      const zoom = map.getZoom()
      const lat = map.getCenter().lat
      let interval = niceMarkerInterval(lat, zoom)
      while (total / interval > MAX_DISTANCE_MARKERS) interval *= 2
      for (let d = interval; d < total - interval * 0.35; d += interval) {
        const point = pointAtDistance(geometry, cumulative, d)
        if (point) L.marker(point, { icon: labelIcon('drishti-distance-label', formatRouteDistance(d)), interactive: false, keyboard: false }).addTo(group)
      }

      if (zoom < ROAD_LABEL_MIN_ZOOM) return
      const mpp = metersPerPixel(lat, zoom)
      labelGroups.forEach((g) => {
        if (g.distance / mpp < 140) return // too short on screen to label legibly
        const local = cumulativeDistances(g.points)
        const mid = pointAtDistance(g.points, local, local[local.length - 1] / 2)
        if (mid) L.marker(mid, { icon: labelIcon('drishti-road-label', g.label), interactive: false, keyboard: false, zIndexOffset: 500 }).addTo(group)
      })
    }

    render()
    map.on('zoomend', render)
    return () => { map.off('zoomend', render); group.remove() }
  }, [geometry, cumulative, route])

  // Selecting a step in the panel focuses it on the map.
  useEffect(() => {
    const map = mapRef.current
    const step = route?.steps?.[selectedStep]
    if (!map || !step?.location) return
    map.flyTo(step.location, Math.max(map.getZoom(), 16), { duration: 0.6 })
    const marker = maneuverMarkersRef.current.get(selectedStep)
    if (marker) map.once('moveend', () => marker.openTooltip())
  }, [selectedStep, route])

  return <div>
    <div className="relative">
      <div ref={elementRef} className="h-[320px] w-full bg-[#0D1320] sm:h-[380px] lg:h-[420px]" aria-label="Route corridor map" />
      {status === 'loading' && <div className="pointer-events-none absolute top-3 left-3 z-[500] inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#0D1320]/90 px-2.5 py-1.5 text-[11px] text-slate-200 shadow"><LoaderCircle className="h-3.5 w-3.5 animate-spin text-sky-400" />Finding road route…</div>}
      {status === 'error' && <div role="status" className="absolute top-3 right-3 left-3 z-[500] flex flex-wrap items-center gap-2 rounded-md border border-amber-500/30 bg-[#0D1320]/95 px-3 py-2 text-[11px] text-amber-100 shadow sm:right-auto sm:max-w-md"><AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" /><span className="flex-1">{error?.message || 'Road routing failed.'} Showing the straight-line corridor instead.</span>{error?.code && <button type="button" onClick={retry} className="inline-flex items-center gap-1 rounded border border-slate-600 px-1.5 py-0.5 text-slate-200 hover:border-sky-400"><RefreshCw className="h-3 w-3" />Retry</button>}</div>}
    </div>
    {panelHost ? createPortal(<NavigationPanel status={status} route={route} stepRisks={stepRisks} hasAnalysis={segments.length > 0} selectedStep={selectedStep} onSelectStep={setSelectedStep} />, panelHost) : <NavigationPanel status={status} route={route} stepRisks={stepRisks} hasAnalysis={segments.length > 0} selectedStep={selectedStep} onSelectStep={setSelectedStep} />}
  </div>
}
