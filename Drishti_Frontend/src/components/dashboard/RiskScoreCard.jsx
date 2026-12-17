import { Gauge, Lightbulb, ShieldAlert } from 'lucide-react'
import { classifyRiskLevel } from '../../utils/risk'
import DataSourceBadge from '../common/DataSourceBadge'

export default function RiskScoreCard({ riskOverview }) {
  const score = Math.max(0, Math.min(100, Number(riskOverview.route_risk_score ?? 0)))
  const theme = classifyRiskLevel(riskOverview.classification || score)

  // SVG semicircular gauge geometry
  const radius = 58
  const circumference = Math.PI * radius
  const dashOffset = circumference * (1 - score / 100)

  return (
    <section
      aria-labelledby="risk-score-heading"
      className="flex h-full flex-col justify-between rounded-xl border border-slate-800/90 bg-[#111827] p-5"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-sky-400" />
            <h2
              id="risk-score-heading"
              className="text-sm font-semibold tracking-wide text-slate-200 uppercase"
            >
              Commuter Safety Index
            </h2>
          </div>
          <DataSourceBadge isDemo={false} label="LIVE ROUTE RISK" />
        </div>

        {/* Radial Risk Gauge */}
        <div className="mt-5 flex flex-col items-center">
          <div className="relative flex h-36 w-52 items-end justify-center">
            <svg viewBox="0 0 140 85" className="h-full w-full overflow-visible">
              {/* Background track */}
              <path
                d="M 12 74 A 58 58 0 0 1 128 74"
                fill="none"
                stroke="#1E293B"
                strokeWidth="12"
                strokeLinecap="round"
              />
              {/* Active risk arc */}
              <path
                d="M 12 74 A 58 58 0 0 1 128 74"
                fill="none"
                stroke={theme.hex}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute bottom-2 text-center">
              <div className="font-mono text-4xl font-bold tracking-tight text-slate-100">
                {score}
              </div>
              <div className="text-[11px] font-medium text-slate-400">
                RISK SCORE / 100
              </div>
            </div>
          </div>

          <div
            className={`mt-2 inline-flex items-center gap-2 rounded-md border px-3 py-1 text-xs font-semibold tracking-wider ${theme.bg} ${theme.border} ${theme.text}`}
          >
            <span className={`h-2 w-2 rounded-full ${theme.dot}`} />
            <span>{theme.label} RISK</span>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-300">
          {riskOverview.explanation}
        </p>
      </div>

      {/* Commuter Protocol & Suggested Action */}
      <div className="mt-5 space-y-3 rounded-lg border border-slate-800 bg-[#0D1320] p-3.5">
        <div className="flex items-start gap-2">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <div>
            <div className="text-[11px] font-semibold tracking-wide text-sky-300 uppercase">
              Recommended Commuter Action
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {riskOverview.suggested_action}
            </p>
          </div>
        </div>

        {riskOverview.advisory && (
          <div className="grid grid-cols-2 gap-2 border-t border-slate-800 pt-2.5 text-[11px]">
            <div className="rounded bg-[#111827] px-2.5 py-1.5">
              <span className="flex items-center gap-1 text-slate-400">
                <Gauge className="h-3 w-3 text-sky-400" />
                Speed Ceiling
              </span>
              <span className="mt-0.5 block font-mono font-semibold text-slate-100">
                ≤ {riskOverview.advisory.speed_ceiling_kmh ?? 25} km/h
              </span>
            </div>
            <div className="rounded bg-[#111827] px-2.5 py-1.5">
              <span className="text-slate-400">Stopping Buffer</span>
              <span className="mt-0.5 block font-semibold text-slate-100">
                {riskOverview.advisory.stopping_buffer || '3–4x Normal'}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
