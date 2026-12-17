export default function VisibilityCard({
  title,
  value,
  unit,
  subtext,
  icon: Icon,
  tone = 'cyan',
  badge,
}) {
  const toneStyles = {
    cyan: {
      iconBox: 'border-sky-400/25 bg-sky-400/10 text-sky-400',
      border: 'border-slate-800/90 hover:border-slate-700',
    },
    low: {
      iconBox: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400',
      border: 'border-emerald-500/25 hover:border-emerald-500/40',
    },
    moderate: {
      iconBox: 'border-amber-500/25 bg-amber-500/10 text-amber-400',
      border: 'border-amber-500/25 hover:border-amber-500/40',
    },
    critical: {
      iconBox: 'border-red-500/30 bg-red-500/10 text-red-400',
      border: 'border-red-500/30 hover:border-red-500/50',
    },
  }

  const currentTone = toneStyles[tone] || toneStyles.cyan

  return (
    <article
      className={`rounded-xl border bg-[#111827] p-4 transition-colors ${currentTone.border}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium tracking-wide text-slate-400 uppercase">
          {title}
        </span>
        {Icon && (
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${currentTone.iconBox}`}
          >
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-mono text-2xl font-semibold tracking-tight text-slate-100">
          {value}
        </span>
        {unit && <span className="text-xs font-medium text-slate-400">{unit}</span>}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
        {subtext && <span className="text-xs text-slate-400">{subtext}</span>}
        {badge}
      </div>
    </article>
  )
}
