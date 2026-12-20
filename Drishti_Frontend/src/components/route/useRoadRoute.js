import { useEffect, useState } from 'react'
import { fetchRoadRoute } from '../../api/routing'

const DEBOUNCE_MS = 650

const validPoint = (p) =>
  Number.isFinite(p?.lat) &&
  Number.isFinite(p?.lon) &&
  Math.abs(p.lat) <= 90 &&
  Math.abs(p.lon) <= 180

export function useRoadRoute(origin, destination) {
  const [state, setState] = useState({ status: 'idle', route: null, error: null })
  const [attempt, setAttempt] = useState(0)
  const { lat: oLat, lon: oLon } = origin || {}
  const { lat: dLat, lon: dLon } = destination || {}

  useEffect(() => {
    const from = { lat: oLat, lon: oLon }
    const to = { lat: dLat, lon: dLon }
    const controller = new AbortController()

    const timer = setTimeout(async () => {
      if (!validPoint(from) || !validPoint(to)) {
        setState({ status: 'idle', route: null, error: null })
        return
      }

      if (from.lat === to.lat && from.lon === to.lon) {
        setState({
          status: 'error',
          route: null,
          error: { message: 'Start and destination are the same point.' },
        })
        return
      }

      // Drop the previous route so a stale road line is never shown for new coordinates.
      setState({ status: 'loading', route: null, error: null })

      try {
        const route = await fetchRoadRoute({
          origin: from,
          destination: to,
          signal: controller.signal,
        })
        if (!controller.signal.aborted) setState({ status: 'ready', route, error: null })
      } catch (error) {
        if (!controller.signal.aborted) setState({ status: 'error', route: null, error })
      }
    }, DEBOUNCE_MS)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [oLat, oLon, dLat, dLon, attempt])

  return { ...state, retry: () => setAttempt((n) => n + 1) }
}
