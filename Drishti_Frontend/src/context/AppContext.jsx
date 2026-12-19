import { useCallback, useEffect, useMemo, useState } from 'react'
import { getAuthUser, isAuthConfigured, onAuthChange, signOut } from '../api/auth'
import { normalizeApiError, resolveApiBaseUrl } from '../api/client'
import { analyzeRoute, getDepartureWindow, getUserProfile } from '../api/drishti'
import { createJourneyProfile, loadStoredProfile, profileFromServer, storeProfile } from '../utils/profile'
import { classifyRiskLevel } from '../utils/risk'
import { AppContext } from './useApp'

// Request inputs for the dashboard analysis. With only a start and end point the
// waypoints are left out so the backend interpolates the corridor as before.
function buildRouteRequest(profile) {
  const waypoints = profile.route_waypoints || []
  return {
    corridor: profile.corridor_name,
    origin: { lat: profile.origin.lat, lon: profile.origin.lon },
    destination: { lat: profile.destination.lat, lon: profile.destination.lon },
    commute_mode: profile.commute_mode,
    waypoints: waypoints.length > 2 ? waypoints.map(({ lat, lon }) => ({ lat, lon })) : undefined,
  }
}

function fetchRouteData(request, baseUrl) {
  const { origin, destination, commute_mode, waypoints } = request
  return Promise.allSettled([
    analyzeRoute({ origin, destination, commute_mode, waypoints }, { baseUrl }),
    getDepartureWindow(
      { lat: request.origin.lat, lon: request.origin.lon, min_visibility_m: 500 },
      { baseUrl }
    ),
  ])
}

function mapRouteResponseToOverview(routeRes) {
  if (!routeRes || typeof routeRes !== 'object') return null
  const score =
    typeof routeRes.route_risk_score === 'number' ? Math.round(routeRes.route_risk_score) : null
  const theme = classifyRiskLevel(routeRes.classification ?? score ?? undefined)
  const advisoryText =
    typeof routeRes.advisory === 'string'
      ? routeRes.advisory
      : routeRes.advisory?.summary ||
        (routeRes.advisory
          ? `Keep speed at or below ${routeRes.advisory.max_speed_kmh ?? 'the advised'} km/h and use low-beam or fog lamps when visibility is reduced.`
          : null)

  return {
    route_risk_score: score,
    classification: theme.label,
    explanation:
      typeof routeRes.explanation === 'string'
        ? routeRes.explanation
        : score !== null
          ? `Live corridor analysis returned risk score ${score}/100 (${theme.label}) with dew-point spread ${
              routeRes.dew_point_spread_c ?? '—'
            } °C.`
          : null,
    suggested_action: advisoryText,
    advisory:
      typeof routeRes.advisory === 'object' && routeRes.advisory !== null ? routeRes.advisory : null,
  }
}

function getMostHazardousSegment(routeResponse) {
  const segments = Array.isArray(routeResponse?.segments) ? routeResponse.segments : []
  if (!segments.length) return null

  return [...segments].sort((a, b) => {
    const aVisibility = Number.isFinite(Number(a.visibility_m)) ? Number(a.visibility_m) : Infinity
    const bVisibility = Number.isFinite(Number(b.visibility_m)) ? Number(b.visibility_m) : Infinity
    return aVisibility - bVisibility
  })[0]
}

function formatOptimalDepartureWindow(window) {
  if (typeof window === 'string') return window
  if (window?.depart_after_ist) return `After ${window.depart_after_ist} IST`
  return 'No safe window identified'
}

export function AppProvider({ children }) {
  const [apiBaseUrl] = useState(() => resolveApiBaseUrl())
  const [connectionStatus, setConnectionStatus] = useState(() =>
    resolveApiBaseUrl() ? 'connecting' : 'error'
  )
  const [apiError, setApiError] = useState(() =>
    resolveApiBaseUrl() ? null : normalizeApiError({ isConfigMissing: true })
  )

  // The commuter's own journey: null until they complete the Welcome page.
  const [userProfile, setUserProfile] = useState(() => loadStoredProfile())
  const [authUser, setAuthUser] = useState(() => getAuthUser())
  const [activeTrip, setActiveTrip] = useState(null)

  const [weatherTelemetry, setWeatherTelemetry] = useState(null)
  const [riskOverview, setRiskOverview] = useState(null)
  const [visibilityForecast, setVisibilityForecast] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [dataSource, setDataSource] = useState('unavailable')
  const [lastUpdated, setLastUpdated] = useState(null)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const applyBackendResults = useCallback((routeResult, departureResult, corridorName) => {
    const routeOk = routeResult.status === 'fulfilled'
    const depOk = departureResult.status === 'fulfilled'

    if (!routeOk && !depOk) {
      const primaryError = routeResult.reason || departureResult.reason
      setConnectionStatus('error')
      setApiError(primaryError)
      setIsRefreshing(false)
      return { ok: false, error: primaryError }
    }

    setConnectionStatus('connected')
    setDataSource(routeOk && depOk ? 'live' : 'partial')

    if (routeOk && routeResult.value) {
      const r = routeResult.value
      const criticalSegment = getMostHazardousSegment(r)
      setRiskOverview(mapRouteResponseToOverview(r))
      setWeatherTelemetry({
        corridor: corridorName,
        dew_point_spread_c:
          criticalSegment?.dew_point_spread_c ?? null,
        fog_trend: r.fog_trend || 'unknown',
        visibility_m: criticalSegment?.visibility_m ?? null,
        temperature_c: criticalSegment?.temp_c ?? null,
        dew_point_c: criticalSegment?.dew_point_c ?? null,
        relative_humidity_pct: null,
        wind_kmh: null,
        station_source: 'Most hazardous segment from live route analysis',
      })
    }

    if (depOk && departureResult.value) {
      const d = departureResult.value
      const hourlyList = Array.isArray(d.forecast_timeline_ist)
        ? d.forecast_timeline_ist
        : Array.isArray(d.hourly)
          ? d.hourly
          : Array.isArray(d.forecast)
            ? d.forecast
            : null

      if (hourlyList && hourlyList.length > 0) {
        setVisibilityForecast({
          window_range_ist: d.window_range_ist || '05:00 – 11:00 IST',
          safety_threshold_m: d.min_visibility_m || 500,
          optimal_departure_window: formatOptimalDepartureWindow(d.optimal_departure_window),
          hourly: hourlyList.map((slot) => ({
            time_ist: slot.local_time_ist || slot.time_ist || slot.time || slot.hour || '—',
            visibility_m: Number.isFinite(Number(slot.visibility_m ?? slot.visibility))
              ? Number(slot.visibility_m ?? slot.visibility)
              : null,
            temp_c: slot.temp_c ?? slot.temperature_c,
            dew_point_c: slot.dew_point_c,
            spread_c: slot.spread_c ?? slot.dew_point_spread_c,
          })),
        })
      } else if (d.optimal_departure_window) {
        setVisibilityForecast((prev) => ({
          ...(prev || { window_range_ist: '05:00 – 11:00 IST', safety_threshold_m: 500, hourly: [] }),
          optimal_departure_window: formatOptimalDepartureWindow(d.optimal_departure_window),
        }))
      }
    }

    // These data sets have no read endpoint in the current backend contract.
    // Never present fabricated records as live AWS telemetry.
    setActiveTrip(null)
    setAlerts([])

    setLastUpdated(new Date())
    setIsRefreshing(false)
    return { ok: true }
  }, [])

  const syncWithBackend = useCallback(
    async () => {
      const effectiveUrl = apiBaseUrl.trim()
      if (!userProfile) return { ok: false }

      setIsRefreshing(true)
      setConnectionStatus('connecting')
      setApiError(null)

      try {
        const request = buildRouteRequest(userProfile)
        const [routeResult, departureResult] = await fetchRouteData(request, effectiveUrl)
        return applyBackendResults(routeResult, departureResult, request.corridor)
      } catch (err) {
        setConnectionStatus('error')
        setApiError(err)
        setIsRefreshing(false)
        return { ok: false, error: err }
      }
    },
    [apiBaseUrl, applyBackendResults, userProfile]
  )

  // Keep the journey in this browser so returning visitors skip the Welcome page.
  useEffect(() => {
    storeProfile(userProfile)
  }, [userProfile])

  useEffect(() => onAuthChange(setAuthUser), [])

  // Analyse the commuter's own route whenever its inputs change (first load,
  // a new journey from the Welcome page, or an edited route in the profile).
  const routeRequestKey = useMemo(
    () => (userProfile ? JSON.stringify(buildRouteRequest(userProfile)) : null),
    [userProfile]
  )

  useEffect(() => {
    if (!routeRequestKey || !apiBaseUrl) return undefined
    const request = JSON.parse(routeRequestKey)
    let cancelled = false
    fetchRouteData(request, apiBaseUrl).then(([routeResult, departureResult]) => {
      if (!cancelled) {
        applyBackendResults(routeResult, departureResult, request.corridor)
      }
    })
    return () => {
      cancelled = true
    }
  }, [apiBaseUrl, applyBackendResults, routeRequestKey])

  const resetRouteData = useCallback(() => {
    setWeatherTelemetry(null)
    setRiskOverview(null)
    setVisibilityForecast(null)
    setDataSource('unavailable')
    setActiveTrip(null)
    if (apiBaseUrl) {
      setConnectionStatus('connecting')
      setApiError(null)
    }
  }, [apiBaseUrl])

  /** Start (or change) the journey from the Welcome page. */
  const startJourney = useCallback(
    ({ name, origin, destination }) => {
      resetRouteData()
      setUserProfile((current) => createJourneyProfile({ name, origin, destination }, current))
    },
    [resetRouteData]
  )

  /**
   * After sign-in: load the saved profile, if there is one, into the app.
   * Returns { found: boolean }.
   */
  const loadSavedProfile = useCallback(async () => {
    try {
      const response = await getUserProfile({ baseUrl: apiBaseUrl })
      const saved = profileFromServer(response?.user, null)
      if (!saved) return { found: false }
      resetRouteData()
      setUserProfile(saved)
      return { found: true }
    } catch (error) {
      if (error?.status === 404) return { found: false }
      throw error
    }
  }, [apiBaseUrl, resetRouteData])

  /** Sign out and forget the journey kept in this browser. */
  const signOutUser = useCallback(async () => {
    await signOut()
    resetRouteData()
    setUserProfile(null)
  }, [resetRouteData])

  const value = useMemo(
    () => ({
      apiBaseUrl,
      hasConfiguredApi: Boolean(apiBaseUrl),
      connectionStatus,
      apiError,
      isRefreshing,
      refreshDashboard: () => syncWithBackend(),
      userProfile,
      setUserProfile,
      startJourney,
      authUser,
      isAuthConfigured: isAuthConfigured(),
      loadSavedProfile,
      signOutUser,
      activeTrip,
      setActiveTrip,
      weatherTelemetry,
      riskOverview,
      visibilityForecast,
      alerts,
      dataSource,
      lastUpdated,
    }),
    [
      activeTrip,
      alerts,
      apiBaseUrl,
      apiError,
      authUser,
      connectionStatus,
      dataSource,
      loadSavedProfile,
      signOutUser,
      startJourney,
      isRefreshing,
      lastUpdated,
      riskOverview,
      syncWithBackend,
      userProfile,
      visibilityForecast,
      weatherTelemetry,
    ]
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
