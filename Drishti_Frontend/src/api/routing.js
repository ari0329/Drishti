
const OSRM_BASE_URL = (import.meta.env.VITE_OSRM_URL || 'https://router.project-osrm.org').trim().replace(/\/+$/, '')
const OSRM_PROFILE = (import.meta.env.VITE_OSRM_PROFILE || 'driving').trim()
const ROUTING_TIMEOUT_MS = 12000

export class RoutingError extends Error {
  constructor(message, code) {
    super(message)
    this.name = 'RoutingError'
    this.code = code
  }
}

const toLatLngs = (coordinates = []) => coordinates.map(([lon, lat]) => [lat, lon])

function normaliseStep(step, index) {
  const maneuver = step.maneuver || {}
  const [lon, lat] = Array.isArray(maneuver.location) ? maneuver.location : [null, null]
  return {
    index,
    name: (step.name || '').trim(),
    ref: (step.ref || '').trim(),
    // Signposted destinations, present only where OpenStreetMap carries them.
    destinations: (step.destinations || '').trim(),
    distance: Number(step.distance) || 0,
    duration: Number(step.duration) || 0,
    type: maneuver.type || 'continue',
    modifier: maneuver.modifier || '',
    exit: maneuver.exit ?? null,
    location: Number.isFinite(lat) && Number.isFinite(lon) ? [lat, lon] : null,
    geometry: toLatLngs(step.geometry?.coordinates),
  }
}


export async function fetchRoadRoute({ origin, destination, signal }) {
  const coords = `${origin.lon},${origin.lat};${destination.lon},${destination.lat}`
  const url = `${OSRM_BASE_URL}/route/v1/${OSRM_PROFILE}/${coords}?overview=full&geometries=geojson&steps=true`

  const timeoutController = new AbortController()
  const timer = setTimeout(() => timeoutController.abort(), ROUTING_TIMEOUT_MS)
  const onAbort = () => timeoutController.abort()
  signal?.addEventListener('abort', onAbort)

  let payload
  try {
    const response = await fetch(url, { signal: timeoutController.signal, headers: { Accept: 'application/json' } })
    payload = await response.json().catch(() => null)
    if (!response.ok && !payload?.code) {
      throw new RoutingError(`Routing service responded with HTTP ${response.status}.`, `HTTP_${response.status}`)
    }
  } catch (error) {
    if (signal?.aborted) throw error
    if (error instanceof RoutingError) throw error
    if (timeoutController.signal.aborted) throw new RoutingError('Routing service timed out.', 'TIMEOUT')
    throw new RoutingError('Routing service is unreachable.', 'NETWORK_ERROR')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }

  if (payload?.code !== 'Ok' || !payload.routes?.length) {
    const reason = payload?.code === 'NoRoute' ? 'No drivable road route was found between these points.'
      : payload?.code === 'NoSegment' ? 'One of the points is too far from a mapped road.'
      : payload?.message || 'Routing service returned no route.'
    throw new RoutingError(reason, payload?.code || 'NO_ROUTE')
  }

  const route = payload.routes[0]
  const steps = (route.legs || []).flatMap((leg) => leg.steps || []).map(normaliseStep)
  const geometry = toLatLngs(route.geometry?.coordinates)
  if (geometry.length < 2) throw new RoutingError('Routing service returned an empty geometry.', 'EMPTY_GEOMETRY')

  return {
    geometry,
    distance: Number(route.distance) || 0,
    duration: Number(route.duration) || 0,
    steps,
    provider: OSRM_BASE_URL,
  }
}

const ORDINAL = (n) => {
  const rem100 = n % 100
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`
}

/** Road label from OSRM data only. Returns '' when the road is unnamed in OSM. */
export function stepRoadLabel(step) {
  if (step.name && step.ref && !step.name.includes(step.ref)) return `${step.name} (${step.ref})`
  return step.name || step.ref || ''
}

/** Human-readable instruction built from OSRM maneuver type/modifier (no invented data). */
export function describeStep(step) {
  const road = stepRoadLabel(step)
  const onto = road ? ` onto ${road}` : ''
  const on = road ? ` on ${road}` : ''
  const dir = step.modifier || ''
  switch (step.type) {
    case 'depart': return `Start${on}`
    case 'arrive': return 'Arrive at destination'
    case 'turn':
    case 'end of road':
      return dir === 'uturn' ? `Make a U-turn${onto}` : `Turn ${dir || 'ahead'}${onto}`
    case 'new name': return `Continue${onto}`
    case 'continue':
      if (dir === 'uturn') return `Make a U-turn${onto}`
      return dir && dir !== 'straight' ? `Keep ${dir}${onto}` : `Continue straight${onto}`
    case 'merge': return `Merge${dir ? ` ${dir}` : ''}${onto}`
    case 'on ramp': return `Take the ramp${dir ? ` on the ${dir}` : ''}${onto}`
    case 'off ramp': return `Take the exit${dir ? ` on the ${dir}` : ''}${onto}`
    case 'fork': return `Keep ${dir || 'ahead'} at the fork${onto}`
    case 'exit roundabout':
    case 'exit rotary':
      return `Exit the roundabout${onto}`
    case 'roundabout':
    case 'rotary':
      return step.exit ? `At the roundabout, take the ${ORDINAL(step.exit)} exit${onto}` : `Go through the roundabout${onto}`
    case 'roundabout turn': return `At the roundabout, turn ${dir}${onto}`
    case 'notification': return `Continue${on}`
    default: return `${dir ? `Head ${dir}` : 'Continue'}${onto}`
  }
}
