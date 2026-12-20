import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  AlertTriangle,
  Camera,
  LoaderCircle,
  LocateFixed,
  Maximize,
  Minimize,
  Navigation,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
} from 'lucide-react'
import { describeStep } from '../../api/routing'
import { formatVisibilityMeters } from '../../utils/formatters'
import {
  cumulativeDistances,
  formatRouteDistance,
  haversineMeters,
  metersPerPixel,
  niceMarkerInterval,
  pointAtDistance,
  snapToRoute,
} from '../../utils/routeGeometry'
import { buildRiskRuns, segmentRiskTheme, worstRiskAlong } from '../../utils/routeRisk'
import CameraDetector from './CameraDetector'
import LaneGuidanceView from './LaneGuidanceView'
import NavigationPanel from './NavigationPanel'
import ResizablePanel from './ResizablePanel'
import { useRoadRoute } from './useRoadRoute'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const NEUTRAL_ROUTE = '#38BDF8'
const UNSAMPLED_ROUTE = '#94A3B8'
const CASING = '#0B1220'
const MANEUVER_MIN_ZOOM = 14
const ROAD_LABEL_MIN_ZOOM = 12
const MAX_DISTANCE_MARKERS = 60
const DRIVE_TICK_MS = 100
const DRIVE_ZOOM = 16
const JOURNEY_ZOOM = 17
const OFF_ROUTE_M = 150
const ARRIVAL_M = 25
const PREVIEW_SPEEDS = [
  { label: '1×', metersPerSecond: 15 },
  { label: '4×', metersPerSecond: 60 },
  { label: '10×', metersPerSecond: 150 },
]
const IDLE_DRIVE = { route: null, distance: 0, playing: false }
const NO_LOCATION = { status: 'idle', position: null, error: null }

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const escapeHtml = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )

const labelIcon = (className, text) =>
  L.divIcon({
    className: 'drishti-map-label-anchor',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<span class="${className}">${escapeHtml(text)}</span>`,
  })

const pinIcon = (variant, letter) =>
  L.divIcon({
    className: 'drishti-map-label-anchor',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<span class="drishti-pin drishti-pin--${variant}">${letter}</span>`,
  })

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

/**
 * `loc` is the live-location state owned by the page. `liveStart` is true only when the starting point is "my live
 * location"; Start journey is offered (and the route follows the user) only then. `journeyOn` is the page's journey flag.
 */
export default function NavigationRouteMap({
  segments,
  origin,
  destination,
  destinationLabel = '',
  panelHost = null,
  loc = NO_LOCATION,
  liveStart = false,
  journeyOn = false,
  onStartJourney,
  onStopJourney,
}) {
  // ---- Refs & state ----------------------------------------------------
  const elementRef = useRef(null)
  const mapRef = useRef(null)
  const maneuverMarkersRef = useRef(new Map())
  const vehicleMarkerRef = useRef(null)
  const stageRef = useRef(null)
  const youRef = useRef(null)
  const needsZoomRef = useRef(true)
  const [selectedStep, setSelectedStep] = useState(null)
  const [drive, setDrive] = useState(IDLE_DRIVE)
  const [speedIndex, setSpeedIndex] = useState(1)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [fakeFullscreen, setFakeFullscreen] = useState(false)
  const [follow, setFollow] = useState(true)
  const [reroute, setReroute] = useState(null)

  // ---- Route & derived data -------------------------------------------
  // When the start is "my live location", re-routing from the current position replaces only the routing start,
  // and only while the form's start is unchanged.
  const originKey = `${origin?.lat},${origin?.lon}`
  const routeStart = reroute?.key === originKey ? reroute.point : origin
  const { status, route, error, retry } = useRoadRoute(routeStart, destination)
  // A preview belongs to one route; a new route silently starts from the beginning.
  const live = route && drive.route === route ? drive : IDLE_DRIVE
  const previewSpeed = PREVIEW_SPEEDS[speedIndex].metersPerSecond

  const geometry = route?.geometry
  const cumulative = useMemo(() => (geometry ? cumulativeDistances(geometry) : []), [geometry])
  const riskModel = useMemo(() => buildRiskRuns(geometry, segments), [geometry, segments])
  const stepRisks = useMemo(
    () =>
      (route?.steps || []).map((step) =>
        segments.length ? worstRiskAlong(step.geometry, riskModel.checkpoints) : null,
      ),
    [route, segments, riskModel],
  )

  // Distance along the route at which each step begins (a step's maneuver happens where the previous step ends).
  const stepStarts = useMemo(
    () =>
      (route?.steps || []).reduce((acc, step, i) => {
        acc.push(i === 0 ? 0 : acc[i - 1] + route.steps[i - 1].distance)
        return acc
      }, []),
    [route],
  )

  // ---- Map setup -------------------------------------------------------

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

    // Dragging the map by hand pauses "follow my location" until Recenter is pressed.
    map.on('dragstart', () => setFollow(false))

    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(elementRef.current)
    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
    }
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
      L.polyline(geometry, {
        color: CASING,
        weight: 10,
        opacity: 0.55,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(group)

      if (hasAnalysis) {
        riskModel.runs.forEach((run) => {
          const theme = run.checkpoint?.theme
          const line = L.polyline(
            run.points,
            theme
              ? { color: theme.hex, weight: 6, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }
              : { color: UNSAMPLED_ROUTE, weight: 5, opacity: 0.9, dashArray: '2 9', lineCap: 'round' },
          )
          const seg = run.checkpoint?.segment

          line.bindTooltip(
            theme
              ? `${theme.label} fog risk · nearest checkpoint ${Number(seg.index) + 1} · ${formatVisibilityMeters(seg.visibility_m)}`
              : 'No Drishti checkpoint within 2 km of this stretch',
            { sticky: true },
          )
          line.addTo(group)
        })
      } else {
        L.polyline(geometry, {
          color: NEUTRAL_ROUTE,
          weight: 6,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round',
        })
          .bindTooltip('Road route · run a safety check to overlay fog risk', { sticky: true })
          .addTo(group)
      }

      bounds = L.latLngBounds(geometry)

      route.steps.forEach((step, i) => {
        if (!step.location || step.type === 'depart' || step.type === 'arrive') return

        const marker = L.circleMarker(step.location, {
          radius: 5,
          color: CASING,
          weight: 2,
          fillColor: '#F8FAFC',
          fillOpacity: 1,
        })
          .bindTooltip(`${describeStep(step)} · then ${formatRouteDistance(step.distance)}`, {
            direction: 'top',
            offset: [0, -6],
          })
          .on('click', () => setSelectedStep(i))

        marker.addTo(maneuvers)
        maneuverMarkersRef.current.set(i, marker)
      })
    } else {
      // Fallback: original straight corridor view when road routing is unavailable.
      const points = hasAnalysis
        ? segments.map((s) => [Number(s.lat), Number(s.lon)])
        : [
            [origin.lat, origin.lon],
            [destination.lat, destination.lon],
          ]

      if (points.every(([a, b]) => Number.isFinite(a) && Number.isFinite(b))) {
        L.polyline(points, {
          color: hasAnalysis ? NEUTRAL_ROUTE : '#475569',
          weight: 4,
          dashArray: hasAnalysis ? undefined : '7 7',
        })
          .bindTooltip('Straight-line corridor (not a road route)', { sticky: true })
          .addTo(group)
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
      const offRoad =
        geometry && Number.isFinite(offset) && offset > 150
          ? ` · ${formatRouteDistance(offset)} from road`
          : ''

      L.circleMarker([lat, lon], {
        radius: 7,
        color: '#0B1220',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      })
        .bindTooltip(
          `Checkpoint ${Number(item.index) + 1}: ${item.risk || 'UNKNOWN'} · ${formatVisibilityMeters(item.visibility_m)}${offRoad}`,
        )
        .addTo(group)

      bounds = bounds ? bounds.extend([lat, lon]) : L.latLngBounds([[lat, lon]])
    })

    const start = geometry ? geometry[0] : [origin.lat, origin.lon]
    const end = geometry ? geometry[geometry.length - 1] : [destination.lat, destination.lon]

    L.marker(start, { icon: pinIcon('start', 'A'), keyboard: false, zIndexOffset: 1000 })
      .bindTooltip('Starting point', { direction: 'top', offset: [0, -16] })
      .addTo(group)
    L.marker(end, { icon: pinIcon('end', 'B'), keyboard: false, zIndexOffset: 1000 })
      .bindTooltip('Destination', { direction: 'top', offset: [0, -16] })
      .addTo(group)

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
        if (point) {
          L.marker(point, {
            icon: labelIcon('drishti-distance-label', formatRouteDistance(d)),
            interactive: false,
            keyboard: false,
          }).addTo(group)
        }
      }

      if (zoom < ROAD_LABEL_MIN_ZOOM) return

      const mpp = metersPerPixel(lat, zoom)
      labelGroups.forEach((g) => {
        if (g.distance / mpp < 140) return // too short on screen to label legibly

        const local = cumulativeDistances(g.points)
        const mid = pointAtDistance(g.points, local, local[local.length - 1] / 2)
        if (mid) {
          L.marker(mid, {
            icon: labelIcon('drishti-road-label', g.label),
            interactive: false,
            keyboard: false,
            zIndexOffset: 500,
          }).addTo(group)
        }
      })
    }

    render()
    map.on('zoomend', render)

    return () => {
      map.off('zoomend', render)
      group.remove()
    }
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

  // Drive preview: advances a position along the real road geometry so the guidance view counts down like live navigation.
  useEffect(() => {
    if (!live.playing || !route) return undefined

    const timer = setInterval(() => {
      setDrive((prev) => {
        if (prev.route !== route) return prev

        const distance = Math.min(route.distance, prev.distance + previewSpeed * (DRIVE_TICK_MS / 1000))
        return { ...prev, distance, playing: distance < route.distance }
      })
    }, DRIVE_TICK_MS)

    return () => clearInterval(timer)
  }, [live.playing, previewSpeed, route])

  // Vehicle marker that follows the preview position.
  useEffect(() => {
    const map = mapRef.current
    const active = Boolean(map && geometry && route && (live.playing || live.distance > 0))

    if (!active) {
      vehicleMarkerRef.current?.remove()
      vehicleMarkerRef.current = null
      return
    }
    const scale = cumulative[cumulative.length - 1] / (route.distance || 1)
    const point = pointAtDistance(geometry, cumulative, live.distance * scale)
    if (!point) return

    if (!vehicleMarkerRef.current) {
      vehicleMarkerRef.current = L.circleMarker(point, {
        radius: 8,
        color: '#F8FAFC',
        weight: 3,
        fillColor: '#38BDF8',
        fillOpacity: 1,
      }).addTo(map)
    } else {
      vehicleMarkerRef.current.setLatLng(point)
    }

    map.panTo(point, { animate: false })
  }, [live.playing, live.distance, geometry, cumulative, route])

  // ---- Live journey ----------------------------------------------------
  // Live journey: where the GPS fix sits on the road, and how far along / off the route it is.
  const routeScale = cumulative.length && route?.distance ? cumulative[cumulative.length - 1] / route.distance : 1
  const snap = useMemo(
    () =>
      loc.position && geometry
        ? snapToRoute(geometry, cumulative, [loc.position.lat, loc.position.lon])
        : null,
    [loc.position, geometry, cumulative],
  )
  const journeyStarted = liveStart && journeyOn
  const journeyDistance = snap ? snap.distance / routeScale : 0
  const offRoute = Boolean(snap && snap.offset > Math.max(OFF_ROUTE_M, loc.position?.accuracy || 0))
  const arrived = Boolean(
    journeyStarted && snap && !offRoute && route && route.distance - journeyDistance < ARRIVAL_M,
  )

  // As the user moves off the road route, route again from where they are. The new start becomes the reference point,
  // so a user who stays off the road network does not trigger endless re-routing.
  const routeAnchor = reroute?.key === originKey ? reroute.point : origin
  if (
    liveStart &&
    offRoute &&
    loc.position &&
    Number.isFinite(routeAnchor?.lat) &&
    haversineMeters([routeAnchor.lat, routeAnchor.lon], [loc.position.lat, loc.position.lon]) > OFF_ROUTE_M
  ) {
    setReroute({ key: originKey, point: { lat: loc.position.lat, lon: loc.position.lon } })
  }

  // Blue "you are here" dot with its GPS accuracy circle.
  useEffect(() => {
    const map = mapRef.current
    const p = loc.position
    if (!map || !p) {
      youRef.current?.group.remove()
      youRef.current = null
      return
    }

    const here = [p.lat, p.lon]

    if (!youRef.current) {
      const halo = L.circle(here, {
        radius: p.accuracy || 0,
        color: '#2563EB',
        weight: 1,
        fillColor: '#2563EB',
        fillOpacity: 0.12,
        interactive: false,
      })
      const dot = L.circleMarker(here, {
        radius: 9,
        color: '#F8FAFC',
        weight: 3,
        fillColor: '#2563EB',
        fillOpacity: 1,
      }).bindTooltip('You are here')

      youRef.current = { halo, dot, group: L.layerGroup([halo, dot]).addTo(map) }
    } else {
      youRef.current.halo.setLatLng(here)
      youRef.current.halo.setRadius(p.accuracy || 0)
      youRef.current.dot.setLatLng(here)
    }

    youRef.current.dot.bringToFront()
  }, [loc.position])

  // Keep the map on the driver while following.
  useEffect(() => {
    const map = mapRef.current
    const p = loc.position
    if (!map || !p || !follow || !journeyStarted) return

    const here = [p.lat, p.lon]

    if (needsZoomRef.current) {
      needsZoomRef.current = false
      map.setView(here, Math.max(map.getZoom(), JOURNEY_ZOOM), { animate: false })
    } else {
      map.panTo(here, { animate: true, duration: 0.5 })
    }
  }, [loc.position, follow, journeyStarted])

  // ---- Journey & preview controls -------------------------------------
  const startJourney = () => {
    setDrive(IDLE_DRIVE)
    setFollow(true)
    needsZoomRef.current = true
    onStartJourney()
  }

  const stopJourney = () => {
    onStopJourney()

    if (mapRef.current && route?.geometry?.length) {
      mapRef.current.fitBounds(L.latLngBounds(route.geometry), { padding: [40, 40], maxZoom: 15 })
    }
  }

  const recenter = () => {
    if (!loc.position) return

    setFollow(true)
    mapRef.current?.setView(
      [loc.position.lat, loc.position.lon],
      Math.max(mapRef.current.getZoom(), JOURNEY_ZOOM),
      { animate: true },
    )
  }

  // ---- Full screen -----------------------------------------------------
  // Full screen for the map and its panels. Browsers without the Fullscreen API get a full-window layout instead.
  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === stageRef.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    if (!fakeFullscreen) return undefined

    const onKey = (event) => {
      if (event.key === 'Escape') setFakeFullscreen(false)
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fakeFullscreen])

  const toggleFullscreen = async () => {
    const stage = stageRef.current
    if (!stage) return

    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }

    if (fakeFullscreen) {
      setFakeFullscreen(false)
      return
    }

    if (stage.requestFullscreen) {
      try {
        await stage.requestFullscreen()
        return
      } catch {
        /* fall back to the full-window layout */
      }
    }

    setFakeFullscreen(true)
  }

  const expanded = isFullscreen || fakeFullscreen

  const togglePreview = () => {
    if (!route) return
    if (journeyStarted) onStopJourney()

    const startingFresh = !live.playing && (live.distance <= 0 || live.distance >= route.distance)

    if (startingFresh && mapRef.current && geometry) {
      mapRef.current.setView(geometry[0], Math.max(mapRef.current.getZoom(), DRIVE_ZOOM), {
        animate: false,
      })
    }

    setDrive((prev) => {
      const current = prev.route === route ? prev : { route, distance: 0, playing: false }

      if (current.playing) return { ...current, playing: false }

      return {
        ...current,
        distance: current.distance >= route.distance ? 0 : current.distance,
        playing: true,
      }
    })
  }

  const resetPreview = () => {
    setDrive(IDLE_DRIVE)

    if (mapRef.current && route?.geometry?.length) {
      mapRef.current.fitBounds(L.latLngBounds(route.geometry), { padding: [40, 40], maxZoom: 15 })
    }
  }

  // ---- Guidance --------------------------------------------------------

  // Next maneuver shown in the guidance view: the upcoming one on a live journey or preview, otherwise the selected (or first) one.
  const steps = route?.steps || []
  const journeyTracking = journeyStarted && Boolean(snap)
  const previewActive = live.playing || live.distance > 0
  const previewing = journeyTracking || previewActive
  const progress = journeyTracking ? journeyDistance : live.distance
  const currentIndex = previewing
    ? Math.max(0, stepStarts.filter((start) => start <= progress).length - 1)
    : 0
  const targetIndex =
    steps.length > 1
      ? Math.min(previewing ? currentIndex + 1 : selectedStep ?? 1, steps.length - 1)
      : 0
  const fromDistance = previewing ? progress : stepStarts[Math.max(0, targetIndex - 1)] ?? 0
  const guidance =
    steps.length > 1 && status === 'ready'
      ? {
          step: steps[targetIndex],
          distanceToManeuver: Math.max(0, (stepStarts[targetIndex] ?? 0) - fromDistance),
          remaining: Math.max(0, route.distance - fromDistance),
          riskTheme: stepRisks[previewing ? currentIndex : Math.max(0, targetIndex - 1)] ?? null,
        }
      : null

  // ---- Render ----------------------------------------------------------

  const navigationPanel = (
    <NavigationPanel
      status={status}
      route={route}
      stepRisks={stepRisks}
      hasAnalysis={segments.length > 0}
      selectedStep={selectedStep}
      onSelectStep={setSelectedStep}
    />
  )

  return (
    <div>
      <div
        ref={stageRef}
        className={`flex flex-col bg-[#0D1320] ${fakeFullscreen ? 'fixed inset-0 z-[2000]' : 'relative'}`}
      >
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-3 py-2">
          {liveStart &&
            (journeyStarted ? (
              <button
                type="button"
                onClick={stopJourney}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/50 bg-red-950/90 px-3 py-1.5 text-xs font-semibold text-red-100 hover:border-red-400"
              >
                <Square className="h-3.5 w-3.5" />
                Stop journey
              </button>
            ) : (
              <button
                type="button"
                onClick={startJourney}
                disabled={status !== 'ready' || !loc.position}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
              >
                <Navigation className="h-3.5 w-3.5" />
                Start journey
              </button>
            ))}

          {journeyStarted && !follow && loc.position && (
            <button
              type="button"
              onClick={recenter}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/60 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:border-sky-300"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              Recenter
            </button>
          )}

          <span className="min-w-0 flex-1 truncate text-[11px] text-slate-400">
            {!liveStart
              ? 'Choose “Use my live location” as the starting point to start a live journey.'
              : journeyStarted
                ? 'Following your live location. It stays in this browser.'
                : loc.position
                  ? 'Ready. Start journey follows you along this route.'
                  : 'Waiting for your location…'}
          </span>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-100 hover:border-sky-400"
          >
            {expanded ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
            {expanded ? 'Exit full screen' : 'Full screen'}
          </button>
        </div>

        {/* Map canvas with overlays */}
        <div className={`relative ${expanded ? 'min-h-0 flex-1' : 'h-[320px] sm:h-[380px] lg:h-[420px]'}`}>
          <div ref={elementRef} className="h-full w-full bg-[#0D1320]" aria-label="Route corridor map" />

          {/* Top overlay: lane guidance + road camera */}
          <div className="pointer-events-none absolute top-3 right-14 left-3 z-[500] flex flex-wrap items-start gap-2">
            {guidance && (
              <ResizablePanel
                title="Lane guidance"
                icon={Navigation}
                defaultWidth={250}
                minWidth={200}
                maxWidth={560}
              >
                <LaneGuidanceView {...guidance} destinationLabel={destinationLabel}>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={togglePreview}
                      aria-label={live.playing ? 'Pause drive preview' : 'Start drive preview'}
                      className="inline-flex items-center gap-1 rounded border border-sky-400/50 bg-sky-400/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 hover:border-sky-300"
                    >
                      {live.playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      {live.playing ? 'Pause' : 'Preview'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSpeedIndex((i) => (i + 1) % PREVIEW_SPEEDS.length)}
                      aria-label="Change preview speed"
                      className="rounded border border-slate-600 px-1.5 py-0.5 font-mono text-[10px] text-slate-200 hover:border-sky-400"
                    >
                      {PREVIEW_SPEEDS[speedIndex].label}
                    </button>

                    {previewActive && (
                      <button
                        type="button"
                        onClick={resetPreview}
                        aria-label="Reset drive preview"
                        className="rounded border border-slate-600 p-1 text-slate-200 hover:border-sky-400"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </LaneGuidanceView>
              </ResizablePanel>
            )}

            <ResizablePanel
              title="Road camera"
              icon={Camera}
              defaultWidth={220}
              minWidth={180}
              maxWidth={640}
            >
              <CameraDetector />
            </ResizablePanel>
          </div>

          {/* Bottom overlay: routing / location status messages */}
          <div className="pointer-events-none absolute right-14 bottom-9 left-3 z-[500] flex flex-col items-start gap-2">
            {status === 'loading' && (
              <div className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#0D1320]/90 px-2.5 py-1.5 text-[11px] text-slate-200 shadow">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin text-sky-400" />
                Finding road route…
              </div>
            )}

            {status === 'error' && (
              <div
                role="status"
                className="pointer-events-auto flex max-w-md flex-wrap items-center gap-2 rounded-md border border-amber-500/30 bg-[#0D1320]/95 px-3 py-2 text-[11px] text-amber-100 shadow"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="flex-1">
                  {error?.message || 'Road routing failed.'} Showing the straight-line corridor instead.
                </span>
                {error?.code && (
                  <button
                    type="button"
                    onClick={retry}
                    className="inline-flex items-center gap-1 rounded border border-slate-600 px-1.5 py-0.5 text-slate-200 hover:border-sky-400"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                )}
              </div>
            )}

            {liveStart && loc.status === 'locating' && (
              <div
                role="status"
                className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#0D1320]/90 px-2.5 py-1.5 text-[11px] text-slate-200 shadow"
              >
                <LoaderCircle className="h-3.5 w-3.5 animate-spin text-sky-400" />
                Finding your location…
              </div>
            )}

            {liveStart && loc.position && !arrived && (
              <div
                role="status"
                className="inline-flex items-center gap-2 rounded-md border border-sky-500/40 bg-[#0D1320]/90 px-2.5 py-1.5 text-[11px] text-slate-100 shadow"
              >
                <span className="h-2 w-2 animate-pulse rounded-full bg-sky-400" />
                Live location · ±{Math.round(loc.position.accuracy)} m
                {Number.isFinite(loc.position.speed) && loc.position.speed !== null
                  ? ` · ${Math.round(loc.position.speed * 3.6)} km/h`
                  : ''}
                {snap && !offRoute
                  ? ` · ${formatRouteDistance(Math.max(0, route.distance - journeyDistance))} to go`
                  : ''}
              </div>
            )}

            {arrived && (
              <div
                role="status"
                className="inline-flex items-center gap-2 rounded-md border border-emerald-500/50 bg-emerald-950/90 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-100 shadow"
              >
                You have arrived at your destination.
              </div>
            )}

            {liveStart && offRoute && (
              <div
                role="status"
                className="inline-flex items-center gap-2 rounded-md border border-amber-500/40 bg-[#0D1320]/95 px-3 py-2 text-[11px] text-amber-100 shadow"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                You are {formatRouteDistance(snap.offset)} off the route — updating it from your position.
              </div>
            )}

            {liveStart && loc.status === 'error' && loc.error && (
              <div
                role="alert"
                className="pointer-events-auto flex max-w-md items-center gap-2 rounded-md border border-red-500/40 bg-[#0D1320]/95 px-3 py-2 text-[11px] text-red-200 shadow"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
                <span>{loc.error.message}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {panelHost ? createPortal(navigationPanel, panelHost) : navigationPanel}
    </div>
  )
}
