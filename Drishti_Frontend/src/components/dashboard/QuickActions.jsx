import { ArrowRight, Clock, Navigation, Route, UserCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

const QUICK_ACTIONS = [
  {
    to: '/route-analyzer',
    title: 'Analyze a Route',
    description: 'Run waypoint-level optical visibility & segment risk scoring.',
    icon: Route,
    accent: 'text-sky-400 bg-sky-400/10 border-sky-400/25',
  },
  {
    to: '/departure-planner',
    title: 'Check Departure Window',
    description: 'Inspect IST morning fog dissipation and safe departure slot.',
    icon: Clock,
    accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
  },
  {
    to: '/trip-monitoring',
    title: 'Start / Monitor Trip',
    description: 'Track active commute lifecycle transitions and SNS SOS dispatch.',
    icon: Navigation,
    accent: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
  },
  {
    to: '/profile',
    title: 'Manage Commuter Profile',
    description: 'Configure vehicle mode, E.164 emergency contact, and corridor.',
    icon: UserCheck,
    accent: 'text-slate-300 bg-slate-700/30 border-slate-600/40',
  },
]

export default function QuickActions() {
  return (
    <section aria-labelledby="quick-actions-heading" className="space-y-3">
      <h2
        id="quick-actions-heading"
        className="text-sm font-semibold tracking-wide text-slate-200 uppercase"
      >
        Operational Quick Actions
      </h2>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon
          return (
            <Link
              key={action.to}
              to={action.to}
              className="group flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#111827] p-4 transition hover:border-sky-400/40 hover:bg-[#151E30]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border ${action.accent}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-400" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-100">
                  {action.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {action.description}
                </p>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
