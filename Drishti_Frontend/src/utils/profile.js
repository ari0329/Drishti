/**
 * The commuter's journey/profile as used across the app.
 *
 * Guests keep it only in this browser (localStorage). Signed-in users who save
 * their profile also have it on the server. It never contains the internal
 * profile ID: the backend derives that from the sign-in token.
 */

const PROFILE_STORAGE_KEY = 'drishti_commuter_profile'

const toPoint = (point) => {
  if (!point) return null
  const lat = Number(point.lat)
  const lon = Number(point.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  return { lat, lon, label: String(point.label || '').trim() }
}

export function isUsableProfile(profile) {
  return Boolean(profile && toPoint(profile.origin) && toPoint(profile.destination))
}

function normalizeProfile(profile) {
  const origin = toPoint(profile.origin)
  const destination = toPoint(profile.destination)
  const waypoints = (Array.isArray(profile.route_waypoints) ? profile.route_waypoints : []).map(toPoint).filter(Boolean)
  return {
    name: String(profile.name || '').trim(),
    email: profile.email || '',
    mobile: profile.mobile || '',
    emergency_contact: profile.emergency_contact || '',
    commute_mode: profile.commute_mode || 'four_wheeler',
    corridor_name: profile.corridor_name || '',
    origin,
    destination,
    route_waypoints: waypoints.length >= 2 ? waypoints : [origin, destination],
  }
}

export function loadStoredProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return isUsableProfile(parsed) ? normalizeProfile(parsed) : null
  } catch {
    return null
  }
}

export function storeProfile(profile) {
  try {
    if (profile) localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile))
    else localStorage.removeItem(PROFILE_STORAGE_KEY)
  } catch {
    // Storage unavailable: the journey lasts for this page only.
  }
}

const samePoint = (a, b) => a && b && a.lat === b.lat && a.lon === b.lon

/** Profile from the Welcome form, keeping any details the user already saved. */
export function createJourneyProfile({ name, origin, destination }, existing) {
  const from = toPoint(origin)
  const to = toPoint(destination)
  const sameRoute = existing && samePoint(existing.origin, from) && samePoint(existing.destination, to)
  return normalizeProfile({
    ...(existing || {}),
    name,
    origin: from,
    destination: to,
    corridor_name: sameRoute && existing.corridor_name ? existing.corridor_name : `${from.label} → ${to.label}`,
    route_waypoints: sameRoute ? existing.route_waypoints : [from, to],
  })
}

/**
 * Profile returned by GET /users/profile. Older records only stored waypoints,
 * so the start and end fall back to the first and last waypoint.
 */
export function profileFromServer(user, existing) {
  if (!user) return null
  const waypoints = Array.isArray(user.route_waypoints) ? user.route_waypoints : []
  const merged = {
    ...(existing || {}),
    ...Object.fromEntries(Object.entries(user).filter(([, value]) => value !== null && value !== undefined && value !== '')),
    origin: user.origin || waypoints[0] || existing?.origin,
    destination: user.destination || waypoints[waypoints.length - 1] || existing?.destination,
  }
  return isUsableProfile(merged) ? normalizeProfile(merged) : null
}

/** Body for POST /users/profile. */
export function toProfilePayload(profile) {
  return {
    name: profile.name,
    mobile: profile.mobile,
    emergency_contact: profile.emergency_contact,
    commute_mode: profile.commute_mode,
    corridor_name: profile.corridor_name,
    origin: profile.origin,
    destination: profile.destination,
    route_waypoints: profile.route_waypoints,
  }
}
