export const RISK_THEMES = {
  LOW: {
    label: 'LOW',
    colorTag: 'GREEN',
    hex: '#10B981',
    text: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-400',
  },
  MODERATE: {
    label: 'MODERATE',
    colorTag: 'AMBER',
    hex: '#F59E0B',
    text: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    dot: 'bg-amber-400',
  },
  CRITICAL: {
    label: 'CRITICAL',
    colorTag: 'RED',
    hex: '#EF4444',
    text: 'text-red-400',
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
    dot: 'bg-red-400',
  },
}

export function classifyRiskLevel(input) {
  if (typeof input === 'string') {
    const normalized = input.trim().toUpperCase()
    if (normalized === 'LOW' || normalized === 'GREEN') return RISK_THEMES.LOW
    if (normalized === 'MODERATE' || normalized === 'AMBER' || normalized === 'MEDIUM') {
      return RISK_THEMES.MODERATE
    }
    if (normalized === 'CRITICAL' || normalized === 'HIGH' || normalized === 'RED') {
      return RISK_THEMES.CRITICAL
    }
  }

  const score = Number(input)
  if (!Number.isNaN(score)) {
    if (score >= 70) return RISK_THEMES.CRITICAL
    if (score >= 35) return RISK_THEMES.MODERATE
    return RISK_THEMES.LOW
  }

  return RISK_THEMES.MODERATE
}

export function getTripStatusMeta(status) {
  switch (status) {
    case 'IN_TRANSIT':
      return {
        label: 'IN TRANSIT',
        text: 'text-sky-300',
        bg: 'bg-sky-500/10',
        border: 'border-sky-500/30',
        dot: 'bg-sky-400',
      }
    case 'SCHEDULED':
      return {
        label: 'SCHEDULED',
        text: 'text-amber-300',
        bg: 'bg-amber-500/10',
        border: 'border-amber-500/30',
        dot: 'bg-amber-400',
      }
    case 'COMPLETED':
      return {
        label: 'COMPLETED',
        text: 'text-emerald-300',
        bg: 'bg-emerald-500/10',
        border: 'border-emerald-500/30',
        dot: 'bg-emerald-400',
      }
    case 'ESCALATED':
      return {
        label: 'ESCALATED',
        text: 'text-red-300',
        bg: 'bg-red-500/15',
        border: 'border-red-500/40',
        dot: 'bg-red-400',
      }
    default:
      return {
        label: status || 'UNKNOWN',
        text: 'text-slate-300',
        bg: 'bg-slate-700/30',
        border: 'border-slate-600/40',
        dot: 'bg-slate-400',
      }
  }
}
