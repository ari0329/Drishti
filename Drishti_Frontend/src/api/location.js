import { reverseGeocode } from './geocoding'

export const locationErrorMessage = (error) => {
  switch (error?.code) {
    case 1: return 'Location permission was denied. Allow location access in the browser and try again.'
    case 2: return 'Your location is unavailable right now. Check that location services are turned on.'
    default: return error?.message || 'Your location could not be read.'
  }
}

/**
 * The device's current position as a place ({ label, fullLabel, lat, lon }), named by reverse geocoding when possible.
 * Rejects with a user-readable message.
 */
export async function getCurrentPlace() {
  if (!window.isSecureContext) throw new Error('Location needs a secure page. Open Drishti on localhost or over HTTPS.')
  if (!navigator.geolocation) throw new Error('This browser does not support location.')
  const coords = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords: position }) => resolve(position),
      (error) => reject(new Error(locationErrorMessage(error), { cause: error })),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
    )
  })
  const name = await reverseGeocode(coords.latitude, coords.longitude)
  const label = name || 'My current location'
  return { label, fullLabel: label, lat: coords.latitude, lon: coords.longitude }
}