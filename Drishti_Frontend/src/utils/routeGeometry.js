// Pure geometry helpers for road-route visualisation. Coordinates are [lat, lon].

const EARTH_RADIUS_M = 6371008.8
const toRad = (deg) => (deg * Math.PI) / 180

export function haversineMeters([lat1, lon1], [lat2, lon2]) {
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)))
}

/** Cumulative along-line distance (metres) for every vertex. */
export function cumulativeDistances(points) {
  const out = new Array(points.length)
  let total = 0
  for (let i = 0; i < points.length; i += 1) {
    if (i > 0) total += haversineMeters(points[i - 1], points[i])
    out[i] = total
  }
  return out
}

/** Point located `distance` metres along the line (linear interpolation between vertices). */
export function pointAtDistance(points, cumulative, distance) {
  if (!points.length) return null
  if (distance <= 0) return points[0]
  const last = cumulative[cumulative.length - 1]
  if (distance >= last) return points[points.length - 1]
  let lo = 0
  let hi = cumulative.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (cumulative[mid] < distance) lo = mid
    else hi = mid
  }
  const span = cumulative[hi] - cumulative[lo] || 1
  const t = (distance - cumulative[lo]) / span
  return [points[lo][0] + t * (points[hi][0] - points[lo][0]), points[lo][1] + t * (points[hi][1] - points[lo][1])]
}

/**
 * Projects `point` onto the route line. Returns how far along the route (metres) the closest spot is,
 * how far `point` is from the road (`offset`, metres) and that closest spot. Used to place a live GPS fix on the route.
 */
export function snapToRoute(points, cumulative, point) {
  if (points.length < 2 || cumulative.length !== points.length) return null
  const metersPerDegree = (Math.PI / 180) * EARTH_RADIUS_M
  const cosLat = Math.cos(toRad(point[0]))
  const toLocal = ([lat, lon]) => [(lon - point[1]) * cosLat * metersPerDegree, (lat - point[0]) * metersPerDegree]
  let best = null
  let [ax, ay] = toLocal(points[0])
  for (let i = 0; i < points.length - 1; i += 1) {
    const [bx, by] = toLocal(points[i + 1])
    const dx = bx - ax
    const dy = by - ay
    const lengthSq = dx * dx + dy * dy
    const t = lengthSq > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / lengthSq)) : 0
    const offset = Math.hypot(ax + t * dx, ay + t * dy)
    if (!best || offset < best.offset) {
      best = {
        offset,
        distance: cumulative[i] + t * (cumulative[i + 1] - cumulative[i]),
        point: [points[i][0] + t * (points[i + 1][0] - points[i][0]), points[i][1] + t * (points[i + 1][1] - points[i][1])],
      }
    }
    ax = bx
    ay = by
  }
  return best
}

/** Index and distance of the route vertex closest to `point`. */
export function nearestVertex(points, point) {
  let bestIndex = -1
  let bestDistance = Infinity
  for (let i = 0; i < points.length; i += 1) {
    const d = haversineMeters(points[i], point)
    if (d < bestDistance) {
      bestDistance = d
      bestIndex = i
    }
  }
  return { index: bestIndex, distance: bestDistance }
}

/** Ground resolution (metres per screen pixel) for Web Mercator at a zoom level. */
export function metersPerPixel(lat, zoom) {
  return (156543.03392 * Math.cos(toRad(lat))) / 2 ** zoom
}

const MARKER_STEPS_M = [50, 100, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000]

/** Smallest "nice" interval that keeps distance markers at least `minPixels` apart. */
export function niceMarkerInterval(lat, zoom, minPixels = 90) {
  const minMeters = metersPerPixel(lat, zoom) * minPixels
  return MARKER_STEPS_M.find((step) => step >= minMeters) ?? MARKER_STEPS_M[MARKER_STEPS_M.length - 1]
}

export function formatRouteDistance(meters) {
  if (!Number.isFinite(meters)) return '—'
  if (meters < 1000) return `${Math.round(meters)} m`
  const km = meters / 1000
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, '') : Math.round(km)} km`
}

export function formatRouteDuration(seconds) {
  if (!Number.isFinite(seconds)) return '—'
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} h ${rest} min` : `${hours} h`
}
