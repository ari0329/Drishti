const IST_TIMEZONE = 'Asia/Kolkata'

export function formatIstDate(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatIstTime(dateInput = new Date(), withSeconds = true) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput)
  if (Number.isNaN(date.getTime())) return '—'
  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    hour12: false,
  }).format(date)} IST`
}

export function formatIstDateTime(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput)
  if (Number.isNaN(date.getTime())) return '—'
  return `${formatIstDate(date)} · ${formatIstTime(date, false)}`
}

export function formatVisibilityMeters(meters) {
  if (typeof meters !== 'number' || Number.isNaN(meters)) return '—'
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km (${Math.round(meters)} m)`
  }
  return `${Math.round(meters)} m`
}

export function formatCommuteMode(mode) {
  switch (mode) {
    case 'two_wheeler':
      return 'Two-Wheeler'
    case 'four_wheeler':
      return 'Four-Wheeler'
    case 'heavy_vehicle':
      return 'Heavy / Transit'
    default:
      return mode ? String(mode).replace(/_/g, ' ') : 'Unspecified'
  }
}

export function formatCoordinates(lat, lon) {
  if (typeof lat !== 'number' || typeof lon !== 'number') return '—'
  return `${lat.toFixed(4)}° N, ${lon.toFixed(4)}° E`
}
