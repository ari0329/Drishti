import {
  AlertTriangle,
  Droplets,
  Eye,
  Thermometer,
  TrendingDown,
  TrendingUp,
  Wind,
} from 'lucide-react'
import DataSourceBadge from '../common/DataSourceBadge'
import VisibilityCard from './VisibilityCard'

export default function WeatherOverview({ telemetry }) {
  const hasNumber = (value) => Number.isFinite(Number(value))
  const displayNumber = (value, digits = 1) =>
    hasNumber(value) ? Number(value).toFixed(digits) : '—'
  const spread =
    typeof telemetry.dew_point_spread_c === 'number'
      ? telemetry.dew_point_spread_c
      : hasNumber(telemetry.temperature_c) && hasNumber(telemetry.dew_point_c)
        ? Number((telemetry.temperature_c - telemetry.dew_point_c).toFixed(1))
        : null

  const condensationRisk = spread !== null && spread <= 2.0
  const visibilityMeters = hasNumber(telemetry.visibility_m) ? Number(telemetry.visibility_m) : null
  const visibilityTone =
    visibilityMeters === null ? 'cyan' : visibilityMeters < 200 ? 'critical' : visibilityMeters < 500 ? 'moderate' : 'low'

  const isThickening = String(telemetry.fog_trend || '').toUpperCase().includes('THICK')

  return (
    <section aria-labelledby="weather-overview-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="weather-overview-heading"
            className="text-sm font-semibold tracking-wide text-slate-200 uppercase"
          >
            Hyperlocal Visibility & Micro-Climate Telemetry
          </h2>
          <p className="text-xs text-slate-400">{telemetry.corridor}</p>
        </div>
        <DataSourceBadge isDemo={false} label="LIVE ROUTE TELEMETRY" />
      </div>

      {condensationRisk && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs"
        >
          <div className="flex items-start gap-2.5 sm:items-center">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400 sm:mt-0" />
            <div>
              <span className="font-semibold text-red-300">
                Rapid Condensation Warning (ΔT = {displayNumber(spread)} °C):
              </span>{' '}
              <span className="text-slate-200">
                Temperature–dew point spread is ≤ 2.0 °C. Radiation fog droplets are actively
                condensing and optical visibility may deteriorate rapidly.
              </span>
            </div>
          </div>
          <span className="rounded border border-red-500/30 bg-red-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-red-300">
            ΔT ≤ 2°C THRESHOLD
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <VisibilityCard
          title="Horizontal Visibility"
          value={visibilityMeters ?? '—'}
          unit="m"
          icon={Eye}
          tone={visibilityTone}
          subtext={
            visibilityMeters === null
              ? 'Unavailable'
              : visibilityMeters < 200
              ? 'Severe optical attenuation'
              : visibilityMeters < 500
                ? 'Below 500 m safe floor'
                : 'Above 500 m threshold'
          }
          badge={
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                visibilityTone === 'critical'
                  ? 'bg-red-500/15 text-red-300'
                  : visibilityTone === 'moderate'
                    ? 'bg-amber-500/15 text-amber-300'
                    : 'bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {visibilityTone.toUpperCase()}
            </span>
          }
        />

        <VisibilityCard
          title="Ambient Temp (T)"
          value={displayNumber(telemetry.temperature_c)}
          unit="°C"
          icon={Thermometer}
          tone="cyan"
          subtext={hasNumber(telemetry.wind_kmh) ? `Wind ${telemetry.wind_kmh} km/h` : 'Unavailable'}
        />

        <VisibilityCard
          title="Dew Point (Td)"
          value={displayNumber(telemetry.dew_point_c)}
          unit="°C"
          icon={Droplets}
          tone={condensationRisk ? 'critical' : 'cyan'}
          subtext={`Spread ΔT: ${displayNumber(spread)} °C`}
          badge={
            condensationRisk ? (
              <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-300">
                CONDENSING
              </span>
            ) : null
          }
        />

        <VisibilityCard
          title="Relative Humidity"
          value={hasNumber(telemetry.relative_humidity_pct) ? telemetry.relative_humidity_pct : '—'}
          unit="%"
          icon={Wind}
          tone={hasNumber(telemetry.relative_humidity_pct) && telemetry.relative_humidity_pct >= 90 ? 'moderate' : 'cyan'}
          subtext={
            !hasNumber(telemetry.relative_humidity_pct)
              ? 'Unavailable'
              : telemetry.relative_humidity_pct >= 90
              ? 'Near-saturation air mass'
              : 'Moderate moisture load'
          }
        />

        <VisibilityCard
          title="Fog Trend"
          value={isThickening ? 'Thickening' : 'Dissipating'}
          icon={isThickening ? TrendingDown : TrendingUp}
          tone={isThickening ? 'critical' : 'low'}
          subtext={
            isThickening
              ? 'Pre-dawn radiative cooling'
              : 'Solar heating dispersion'
          }
          badge={
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                isThickening
                  ? 'bg-red-500/15 text-red-300'
                  : 'bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {String(telemetry.fog_trend || 'UNKNOWN').toUpperCase()}
            </span>
          }
        />
      </div>
    </section>
  )
}
