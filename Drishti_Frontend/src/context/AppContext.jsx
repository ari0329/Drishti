import { useCallback, useEffect, useMemo, useState } from 'react'
import { normalizeApiError, resolveApiBaseUrl } from '../api/client'
import { analyzeRoute, getDepartureWindow } from '../api/drishti'
import { DEFAULT_USER_PROFILE } from '../data/mockData'
import { classifyRiskLevel } from '../utils/risk'
import { AppContext } from './useApp'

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

  const [userProfile, setUserProfile] = useState(DEFAULT_USER_PROFILE)
  const [activeTrip, setActiveTrip] = useState(null)

  const [weatherTelemetry, setWeatherTelemetry] = useState(null)
  const [riskOverview, setRiskOverview] = useState(null)
  const [visibilityForecast, setVisibilityForecast] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [dataSource, setDataSource] = useState('unavailable')
  const [lastUpdated, setLastUpdated] = useState(null)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const applyBackendResults = useCallback((routeResult, departureResult) => {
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
        corridor: userProfile.corridor_name,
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
  }, [userProfile.corridor_name])

  const syncWithBackend = useCallback(
    async () => {
      const effectiveUrl = apiBaseUrl.trim()

      setIsRefreshing(true)
      setConnectionStatus('connecting')
      setApiError(null)

      try {
        const [routeResult, departureResult] = await Promise.allSettled([
          analyzeRoute(
            {
              origin: { lat: userProfile.origin.lat, lon: userProfile.origin.lon },
              destination: {
                lat: userProfile.destination.lat,
                lon: userProfile.destination.lon,
              },
              commute_mode: userProfile.commute_mode,
              waypoints: userProfile.route_waypoints.map(({ lat, lon }) => ({ lat, lon })),
            },
            { baseUrl: effectiveUrl }
          ),
          getDepartureWindow(
            {
              lat: userProfile.origin.lat,
              lon: userProfile.origin.lon,
              min_visibility_m: 500,
            },
            { baseUrl: effectiveUrl }
          ),
        ])

        return applyBackendResults(routeResult, departureResult)
      } catch (err) {
        setConnectionStatus('error')
        setApiError(err)
        setIsRefreshing(false)
        return { ok: false, error: err }
      }
    },
    [apiBaseUrl, applyBackendResults, userProfile]
  )

  useEffect(() => {
    const initialUrl = resolveApiBaseUrl()
    if (!initialUrl) return undefined

    let cancelled = false
    Promise.allSettled([
      analyzeRoute(
        {
          origin: {
            lat: DEFAULT_USER_PROFILE.origin.lat,
            lon: DEFAULT_USER_PROFILE.origin.lon,
          },
          destination: {
            lat: DEFAULT_USER_PROFILE.destination.lat,
            lon: DEFAULT_USER_PROFILE.destination.lon,
          },
          commute_mode: DEFAULT_USER_PROFILE.commute_mode,
          waypoints: DEFAULT_USER_PROFILE.route_waypoints.map(({ lat, lon }) => ({
            lat,
            lon,
          })),
        },
        { baseUrl: initialUrl }
      ),
      getDepartureWindow(
        {
          lat: DEFAULT_USER_PROFILE.origin.lat,
          lon: DEFAULT_USER_PROFILE.origin.lon,
          min_visibility_m: 500,
        },
        { baseUrl: initialUrl }
      ),
    ]).then(([routeResult, departureResult]) => {
      if (!cancelled) {
        applyBackendResults(routeResult, departureResult)
      }
    })

    return () => {
      cancelled = true
    }
  }, [applyBackendResults])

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
      connectionStatus,
      dataSource,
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
