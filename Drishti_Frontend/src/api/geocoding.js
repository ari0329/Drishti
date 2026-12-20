/**
 * Place-name search -> coordinates, using OpenStreetMap Nominatim by default
 * (the same OSM ecosystem as the OSRM road routing already used by the app).
 *
 * Nominatim's public server allows about one request per second, so callers
 * should debounce. Point VITE_GEOCODER_URL at your own instance for heavy use.
 */

const GEOCODER_URL = (import.meta.env.VITE_GEOCODER_URL || 'https://nominatim.openstreetmap.org').trim().replace(/\/+$/, '')
const COUNTRY_CODES = (import.meta.env.VITE_GEOCODER_COUNTRY ?? 'in').trim()
const GEOCODER_TIMEOUT_MS = 8000

function shortLabel(displayName = '') {
  return displayName.split(',').map((part) => part.trim()).filter(Boolean).slice(0, 2).join(', ')
}

/** Returns up to `limit` places as { label, fullLabel, lat, lon }. */
export async function searchPlaces(query, { signal, limit = 5 } = {}) {
  const text = String(query || '').trim()
  if (text.length < 3) return []

  const params = new URLSearchParams({ q: text, format: 'jsonv2', limit: String(limit), 'accept-language': 'en' })
  if (COUNTRY_CODES) params.set('countrycodes', COUNTRY_CODES)

  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), GEOCODER_TIMEOUT_MS)
  const onAbort = () => timeout.abort()
  signal?.addEventListener('abort', onAbort)

  try {
    const response = await fetch(`${GEOCODER_URL}/search?${params}`, {
      signal: timeout.signal,
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`Location search responded with HTTP ${response.status}.`)
    const results = await response.json()
    return (Array.isArray(results) ? results : [])
      .map((place) => ({
        label: shortLabel(place.display_name),
        fullLabel: place.display_name || '',
        lat: Number(place.lat),
        lon: Number(place.lon),
      }))
      .filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lon))
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error('Location search is unavailable right now. Please try again shortly.', { cause: error })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

/** Short place name for coordinates, or '' when none can be found. Best effort: never throws. */
export async function reverseGeocode(lat, lon, { signal } = {}) {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    format: 'jsonv2',
    zoom: '16',
    'accept-language': 'en',
  })
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), GEOCODER_TIMEOUT_MS)
  const onAbort = () => timeout.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    const response = await fetch(`${GEOCODER_URL}/reverse?${params}`, {
      signal: timeout.signal,
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) return ''
    const place = await response.json()
    return shortLabel(place?.display_name)
  } catch {
    return ''
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}
