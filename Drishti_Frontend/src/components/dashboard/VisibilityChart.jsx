import { Clock, TrendingUp } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import DataSourceBadge from '../common/DataSourceBadge'

function CustomVisibilityTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null
  const item = payload[0].payload
  const vis = Number(item.visibility_m ?? 0)
  const isSafe = vis >= 500

  return (
    <div className="rounded-lg border border-slate-700 bg-[#0D1320] px-3 py-2.5 text-xs shadow-xl">
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-1.5">
        <span className="font-mono font-semibold text-slate-100">{label} IST</span>
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
            isSafe
              ? 'bg-emerald-500/15 text-emerald-300'
              : 'bg-red-500/15 text-red-300'
          }`}
        >
          {isSafe ? 'ABOVE 500m' : 'BELOW 500m'}
        </span>
      </div>
      <div className="mt-2 space-y-1 font-mono">
        <div className="flex justify-between gap-4">
          <span className="text-slate-400">Visibility:</span>
          <span className="font-semibold text-sky-300">{vis} m</span>
        </div>
        {typeof item.temp_c === 'number' && (
          <div className="flex justify-between gap-4">
            <span className="text-slate-400">Temp / Dew Pt:</span>
            <span className="text-slate-200">
              {item.temp_c}°C / {item.dew_point_c ?? '—'}°C
            </span>
          </div>
        )}
        {typeof item.spread_c === 'number' && (
          <div className="flex justify-between gap-4">
            <span className="text-slate-400">Spread (ΔT):</span>
            <span className={item.spread_c <= 2 ? 'text-red-300' : 'text-emerald-300'}>
              {item.spread_c} °C
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default function VisibilityChart({ forecast }) {
  const threshold = Number(forecast.safety_threshold_m ?? 500)

  return (
    <section
      aria-labelledby="visibility-chart-heading"
      className="flex h-full flex-col justify-between rounded-xl border border-slate-800/90 bg-[#111827] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-sky-400" />
            <h2
              id="visibility-chart-heading"
              className="text-sm font-semibold tracking-wide text-slate-200 uppercase"
            >
              Morning Visibility Dissipation Curve (IST)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Forecast window {forecast.window_range_ist} · Safe departure threshold at{' '}
            <span className="font-mono text-emerald-300">{threshold} m</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300">
            <Clock className="h-3.5 w-3.5" />
            <span>Optimal: {forecast.optimal_departure_window}</span>
          </div>
          <DataSourceBadge isDemo={false} label="LIVE FORECAST" />
        </div>
      </div>

      <div className="mt-5 h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={forecast.hourly}
            margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
          >
            <defs>
              <linearGradient id="visibilityGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="time_ist"
              stroke="#64748B"
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              tickFormatter={(val) => `${val}`}
              axisLine={{ stroke: '#1E293B' }}
              tickLine={false}
            />
            <YAxis
              stroke="#64748B"
              tick={{ fill: '#94A3B8', fontSize: 11 }}
              tickFormatter={(val) => `${val}m`}
              axisLine={false}
              tickLine={false}
              width={52}
            />
            <Tooltip content={<CustomVisibilityTooltip />} />
            <ReferenceLine
              y={threshold}
              stroke="#10B981"
              strokeDasharray="5 5"
              strokeWidth={1.5}
              label={{
                value: `Safe Threshold (${threshold}m)`,
                position: 'insideTopRight',
                fill: '#10B981',
                fontSize: 11,
              }}
            />
            <Area
              type="monotone"
              dataKey="visibility_m"
              stroke="#38BDF8"
              strokeWidth={2.5}
              fill="url(#visibilityGradient)"
              activeDot={{ r: 5, fill: '#38BDF8', stroke: '#090D16', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}
