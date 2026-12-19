import { apiGet, apiPost } from './client'

/**
 * POST /analyze-route
 * Computes hyperlocal route risk score (0-100), segment risk colors,
 * dew point spread, fog trend, and commuter advisory.
 */
export function analyzeRoute(payload, options) {
  return apiPost('/analyze-route', payload, options)
}

/**
 * GET /departure-window
 * Returns IST forecast window (default 05:00-11:00) and optimal_departure_window.
 */
export function getDepartureWindow(
  { lat, lon, min_visibility_m = 500 } = {},
  options
) {
  return apiGet('/departure-window', {
    ...options,
    params: { lat, lon, min_visibility_m },
  })
}

/**
 * GET /users/profile (signed-in users only)
 * Returns { user } for the signed-in commuter, or a 404 error when nothing is saved yet.
 */
export function getUserProfile(options) {
  return apiGet('/users/profile', options)
}

/**
 * POST /users/profile (signed-in users only)
 * Creates or updates the signed-in commuter's profile. The profile ID comes from
 * the sign-in token on the server, so it is never sent or shown here.
 */
export function saveUserProfile(payload, options) {
  return apiPost('/users/profile', payload, options)
}

/**
 * POST /trip/lifecycle
 * Transitions active trip state: SCHEDULED -> IN_TRANSIT -> COMPLETED | ESCALATED.
 */
export function updateTripLifecycle(payload, options) {
  return apiPost('/trip/lifecycle', payload, options)
}

/**
 * POST /trip/sos
 * Triggers emergency SNS fan-out and direct SMS to emergency_contact.
 */
export function triggerTripSos(payload, options) {
  return apiPost('/trip/sos', payload, options)
}

/**
 * POST /alerts/cron
 * Manually triggers the proactive pre-dawn morning visibility scan.
 */
export function runAlertsCron(options) {
  return apiPost('/alerts/cron', {}, options)
}
