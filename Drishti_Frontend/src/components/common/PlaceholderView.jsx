import { ArrowLeft, Construction } from 'lucide-react'
import { Link } from 'react-router-dom'

/**
 * Shared clean placeholder view for upcoming Feature 2-5 modules.
 */
export default function PlaceholderView({
  title,
  featureLabel,
  endpoint,
  description,
  capabilities = [],
  icon: Icon = Construction,
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="rounded-xl border border-slate-800/90 bg-[#111827] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-400/10 text-sky-400">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold tracking-wider text-sky-400 uppercase">
                {featureLabel}
              </span>
              <h2 className="text-xl font-semibold text-slate-100">{title}</h2>
            </div>
          </div>

          {endpoint && (
            <code className="rounded-md border border-slate-700 bg-[#090D16] px-2.5 py-1 font-mono text-xs text-sky-300">
              {endpoint}
            </code>
          )}
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-300">{description}</p>

        {capabilities.length > 0 && (
          <div className="mt-5 rounded-lg border border-slate-800 bg-[#0D1320] p-4">
            <div className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
              Planned Capabilities
            </div>
            <ul className="mt-2.5 space-y-2 text-xs text-slate-400">
              {capabilities.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4">
          <span className="text-xs text-slate-500">
            Navigation shell and API service helper are wired and ready.
          </span>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#1E293B] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </section>
    </div>
  )
}
