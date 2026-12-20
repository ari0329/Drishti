import {
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  Merge,
  Navigation,
  RotateCw,
  Split,
} from 'lucide-react'
import { describeStep, stepRoadLabel } from '../../api/routing'
import { formatRouteDistance, formatRouteDuration } from '../../utils/routeGeometry'

// ---------------------------------------------------------------------------
// Small components
// ---------------------------------------------------------------------------

function StepIcon({ step, className }) {
  const m = step.modifier

  if (step.type === 'depart') return <Navigation className={className} />
  if (step.type === 'arrive') return <Flag className={className} />
  if (step.type.includes('roundabout') || step.type.includes('rotary') || m === 'uturn') {
    return <RotateCw className={className} />
  }
  if (step.type === 'merge') return <Merge className={className} />
  if (step.type === 'fork') return <Split className={className} />
  if (m === 'slight left') return <ArrowUpLeft className={className} />
  if (m === 'slight right') return <ArrowUpRight className={className} />
  if (m === 'left' || m === 'sharp left') return <CornerUpLeft className={className} />
  if (m === 'right' || m === 'sharp right') return <CornerUpRight className={className} />

  return <ArrowUp className={className} />
}

function RiskChip({ theme }) {
  if (!theme) return null

  return (
    <span
      className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${theme.bg} ${theme.border} ${theme.text}`}
    >
      {theme.label}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Main panel
// ---------------------------------------------------------------------------

export default function NavigationPanel({
  status,
  route,
  stepRisks,
  hasAnalysis,
  selectedStep,
  onSelectStep,
}) {
  if (status !== 'ready' || !route) {
    const message =
      status === 'loading'
        ? 'Loading turn-by-turn directions…'
        : status === 'error'
          ? 'Turn-by-turn directions are unavailable for this route.'
          : 'Enter valid coordinates to see turn-by-turn directions.'

    return <div className="px-5 py-4 text-xs text-slate-400">{message}</div>
  }

  // Distance from the start to each maneuver = sum of the preceding steps' lengths.
  const rows = route.steps.reduce((acc, step, i) => {
    const prev = acc[acc.length - 1]
    acc.push({ step, i, at: prev ? prev.at + prev.step.distance : 0 })
    return acc
  }, [])
  const next = rows.find(({ step }) => step.type !== 'depart') || null

  return (
    <div>
      {/* Route summary */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-3 text-xs">
        <span className="text-slate-400">
          Road distance{' '}
          <b className="font-mono font-semibold text-slate-100">{formatRouteDistance(route.distance)}</b>
        </span>
        <span className="text-slate-400">
          Drive time{' '}
          <b className="font-mono font-semibold text-slate-100">{formatRouteDuration(route.duration)}</b>{' '}
          <span className="text-slate-500">(router estimate, clear conditions)</span>
        </span>
        {!hasAnalysis && (
          <span className="text-slate-500">Run a safety check to add fog risk per road section.</span>
        )}
      </div>

      {/* First maneuver highlight */}
      {next && (
        <button
          type="button"
          onClick={() => onSelectStep(next.i)}
          className="mx-5 mb-3 flex w-[calc(100%-2.5rem)] items-center gap-3 rounded-lg border border-sky-400/25 bg-sky-400/10 px-3 py-2.5 text-left transition hover:border-sky-400/50"
        >
          <StepIcon step={next.step} className="h-6 w-6 shrink-0 text-sky-300" />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold tracking-wide text-sky-300 uppercase">
              First maneuver · in {formatRouteDistance(next.at)}
            </p>
            <p className="truncate text-sm font-semibold text-slate-100">{describeStep(next.step)}</p>
          </div>
          <RiskChip theme={stepRisks[next.i]} />
        </button>
      )}

      {/* Step list */}
      <ol
        className="max-h-64 overflow-y-auto xl:max-h-[300px] border-t border-slate-800/70"
        aria-label="Turn-by-turn directions"
      >
        {rows.map(({ step, i, at }) => {
          const road = stepRoadLabel(step)

          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => onSelectStep(i)}
                aria-current={selectedStep === i ? 'step' : undefined}
                className={`flex w-full items-start gap-3 border-b border-slate-800/60 px-5 py-2.5 text-left text-xs transition hover:bg-[#0D1320] ${selectedStep === i ? 'bg-[#0D1320]' : ''}`}
              >
                <StepIcon step={step} className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                <div className="min-w-0 flex-1">
                  <p className="text-slate-100">{describeStep(step)}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {road ? (
                      <span className="text-slate-400">{road}</span>
                    ) : (
                      <span className="italic">Road name not available</span>
                    )}
                    {step.type !== 'arrive' && <> · for {formatRouteDistance(step.distance)}</>}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-slate-500">
                  {formatRouteDistance(at)}
                </span>
                <RiskChip theme={stepRisks[i]} />
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
