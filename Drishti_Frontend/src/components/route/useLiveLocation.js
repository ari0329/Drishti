import { useCallback, useEffect, useRef, useState } from 'react'
import { locationErrorMessage } from '../../api/location'

const IDLE = { status: 'idle', position: null, error: null }
const WATCH_OPTIONS = { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }

/**
 * Watches the device's GPS position while a journey is running.
 * Position stays in this browser; it is not sent anywhere.
 */
export function useLiveLocation() {
  const [state, setState] = useState(IDLE)
  const watchRef = useRef(null)

  const clear = useCallback(() => {
    if (watchRef.current !== null) navigator.geolocation?.clearWatch(watchRef.current)
    watchRef.current = null
  }, [])

  const stop = useCallback(() => {
    clear()
    setState(IDLE)
  }, [clear])

  const start = useCallback(() => {
    clear()

    if (!window.isSecureContext) {
      setState({
        status: 'error',
        position: null,
        error: { message: 'Live location needs a secure page. Open Drishti on localhost or over HTTPS.' },
      })
      return
    }

    if (!navigator.geolocation) {
      setState({
        status: 'error',
        position: null,
        error: { message: 'This browser does not support location.' },
      })
      return
    }

    setState({ status: 'locating', position: null, error: null })

    watchRef.current = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) =>
        setState({
          status: 'active',
          position: {
            lat: coords.latitude,
            lon: coords.longitude,
            accuracy: coords.accuracy,
            heading: coords.heading,
            speed: coords.speed,
            timestamp,
          },
          error: null,
        }),
      (error) => {
        if (error.code === 1) clear()

        // A timeout between fixes is normal; keep the last known position.
        setState((prev) =>
          error.code === 3 && prev.position
            ? prev
            : {
                status: 'error',
                position: error.code === 1 ? null : prev.position,
                error: { message: locationErrorMessage(error) },
              },
        )
      },
      WATCH_OPTIONS,
    )
  }, [clear])

  // Release the GPS when leaving the page.
  useEffect(() => clear, [clear])

  return { ...state, start, stop }
}
