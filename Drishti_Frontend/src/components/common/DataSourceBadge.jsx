import { FlaskConical, Radio } from 'lucide-react'

/**
 * Explicitly distinguishes simulated demo telemetry from live AWS backend responses.
 */
export default function DataSourceBadge({ isDemo = false, label, className = '' }) {
  if (isDemo) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium tracking-wide text-amber-300 ${className}`}
      >
        <FlaskConical className="h-3 w-3 shrink-0" />
        <span>{label || 'DEMO DATA'}</span>
      </span>
    )
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 text-[11px] font-medium tracking-wide text-sky-300 ${className}`}
    >
      <Radio className="h-3 w-3 shrink-0" />
      <span>{label || 'LIVE TELEMETRY'}</span>
    </span>
  )
}
