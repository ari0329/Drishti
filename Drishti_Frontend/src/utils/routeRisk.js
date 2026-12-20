import { classifyRiskLevel } from './risk'
import { haversineMeters, nearestVertex } from './routeGeometry'

/**
 * Road vertices further than this from every backend checkpoint are drawn as
 * "not sampled" instead of borrowing a distant checkpoint's risk.
 */
export const MAX_CHECKPOINT_REACH_M = 2000

const hasCoords = (s) => Number.isFinite(Number(s?.lat)) && Number.isFinite(Number(s?.lon))

/** Theme for a backend segment, using only fields the backend returned. */
export function segmentRiskTheme(segment) {
  const value = segment?.risk || segment?.color
  if (value) return classifyRiskLevel(value)
  if (Number.isFinite(Number(segment?.segment_score))) return classifyRiskLevel(Number(segment.segment_score))
  return null
}

/**
 * Splits the road geometry into runs, each tagged with the nearest backend
 * checkpoint (or null when no checkpoint is within MAX_CHECKPOINT_REACH_M).
 * Consecutive runs share their boundary vertex so the line stays continuous.
 */
export function buildRiskRuns(geometry, segments) {
  const checkpoints = (segments || []).filter(hasCoords).map((s) => ({
    segment: s,
    point: [Number(s.lat), Number(s.lon)],
    theme: segmentRiskTheme(s),
  }))

  if (!geometry?.length) return { runs: [], vertexCheckpoint: [], checkpointOffsets: [] }

  const vertexCheckpoint = geometry.map((vertex) => nearestCheckpoint(vertex, checkpoints))

  const runs = []
  let current = null
  geometry.forEach((vertex, i) => {
    const cp = vertexCheckpoint[i]
    if (!current || current.checkpoint !== cp) {
      if (current) current.points.push(vertex)
      current = { checkpoint: cp, points: [vertex] }
      runs.push(current)
    } else {
      current.points.push(vertex)
    }
  })

  // How far each checkpoint sits from the road, so tooltips can be honest about it.
  const checkpointOffsets = checkpoints.map((cp) => ({
    ...cp,
    offset: nearestVertex(geometry, cp.point).distance,
  }))

  return { runs: runs.filter((r) => r.points.length > 1), checkpoints, checkpointOffsets }
}

/** Nearest checkpoint with a usable risk value within reach, else null. */
export function nearestCheckpoint(vertex, checkpoints) {
  let best = null
  let bestDistance = Infinity
  for (const cp of checkpoints) {
    const d = haversineMeters(vertex, cp.point)
    if (d < bestDistance) {
      bestDistance = d
      best = cp
    }
  }
  return best && bestDistance <= MAX_CHECKPOINT_REACH_M && best.theme ? best : null
}

const SEVERITY = { LOW: 1, MODERATE: 2, CRITICAL: 3 }

/** Worst backend risk touching a stretch of road, or null when none of it is sampled. */
export function worstRiskAlong(points, checkpoints) {
  let worst = null
  for (const vertex of points || []) {
    const cp = nearestCheckpoint(vertex, checkpoints)
    if (cp && (!worst || SEVERITY[cp.theme.label] > SEVERITY[worst.label])) worst = cp.theme
  }
  return worst
}
