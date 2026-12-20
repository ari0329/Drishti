import { ArrowDown, Flag } from 'lucide-react'
import { describeStep, stepRoadLabel } from '../../api/routing'
import { formatRouteDistance } from '../../utils/routeGeometry'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ARROW_COLOR = '#FACC15'

// Fog density drawn over the scene, driven by the backend risk of the road being driven.
const FOG_LEVEL = { LOW: 0.12, MODERATE: 0.38, CRITICAL: 0.62 }

// Arrow shapes in the 400x190 scene. `head` is [x, y, rotation] for a triangle whose base sits on the shaft end.
const ARROWS = {
  straight: { d: 'M200 180 L200 134', head: [200, 134, 0] },
  slightLeft: { d: 'M206 180 L206 156 L184 138', head: [184, 138, -40] },
  slightRight: { d: 'M194 180 L194 156 L216 138', head: [216, 138, 40] },
  left: { d: 'M210 180 L210 150 Q210 128 186 128', head: [186, 128, -90] },
  right: { d: 'M190 180 L190 150 Q190 128 214 128', head: [214, 128, 90] },
  uturn: { d: 'M222 180 L222 140 Q222 116 200 116 Q178 116 178 140 L178 150', head: [178, 150, 180] },
}

// Buildings along the horizon: [x, width, height].
const BUILDINGS = [
  [0, 26, 22],
  [24, 18, 30],
  [44, 30, 18],
  [76, 20, 26],
  [98, 28, 16],
  [290, 24, 20],
  [312, 20, 32],
  [334, 30, 18],
  [366, 34, 26],
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function arrowFor(step) {
  const m = step.modifier

  if (m === 'uturn') return ARROWS.uturn
  if (m === 'slight left') return ARROWS.slightLeft
  if (m === 'slight right') return ARROWS.slightRight
  if (m === 'left' || m === 'sharp left') return ARROWS.left
  if (m === 'right' || m === 'sharp right') return ARROWS.right
  if (step.type.includes('roundabout') || step.type.includes('rotary')) return ARROWS.slightRight

  return ARROWS.straight
}

// ---------------------------------------------------------------------------
// Components
// ---------------------------------------------------------------------------

function Board({ label, sub, tone }) {
  return (
    <div
      className={`min-w-0 flex-1 rounded-md border-2 border-white/85 px-2 py-1 text-center shadow-lg ${tone}`}
    >
      <p className="truncate text-[11px] leading-tight font-semibold text-white">
        {label}
        {sub && <span className="ml-1 font-mono text-white/85">{sub}</span>}
      </p>
      <ArrowDown className="mx-auto h-3 w-3 text-white" aria-hidden="true" />
    </div>
  )
}

/**
 * Perspective "lane guidance" scene for the next maneuver: signboards, lane arrow and a distance countdown.
 * Signboards show only what the router returned (signposted destinations or the road name) plus the real
 * remaining route distance.
 */
export default function LaneGuidanceView({
  step,
  distanceToManeuver,
  remaining,
  destinationLabel,
  riskTheme,
  children,
}) {
  const isArrival = step.type === 'arrive'
  const arrow = arrowFor(step)
  const signed = step.destinations
    ? step.destinations
        .split(/[:,;]/)
        .map((part) => part.trim())
        .filter(Boolean)
    : []
  const road = stepRoadLabel(step)

  const boards =
    signed.length >= 2
      ? [
          { label: signed[0], tone: 'bg-emerald-800/95' },
          { label: signed[1], tone: 'bg-blue-800/90' },
        ]
      : [
          { label: signed[0] || road || 'Continue ahead', tone: 'bg-emerald-800/95' },
          {
            label: destinationLabel || 'Destination',
            sub: formatRouteDistance(remaining),
            tone: 'bg-blue-800/90',
          },
        ]

  const fog = FOG_LEVEL[riskTheme?.label] ?? 0

  return (
    <div
      className="w-full overflow-hidden bg-[#0B1220]"
      role="group"
      aria-label="Lane guidance for the next maneuver"
    >
      <div className="relative aspect-[400/190] w-full">
        <svg
          viewBox="0 0 400 190"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="lgSky" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#2563EB" />
              <stop offset="1" stopColor="#BFDBFE" />
            </linearGradient>
            <linearGradient id="lgRoad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#334155" />
              <stop offset="1" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="lgFog" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#E2E8F0" stopOpacity={fog * 0.35} />
              <stop offset="0.52" stopColor="#E2E8F0" stopOpacity={fog} />
              <stop offset="1" stopColor="#E2E8F0" stopOpacity={fog * 0.2} />
            </linearGradient>
          </defs>

          {/* Sky, clouds and horizon */}
          <rect width="400" height="190" fill="url(#lgSky)" />
          <ellipse cx="90" cy="58" rx="46" ry="9" fill="#fff" opacity="0.55" />
          <ellipse cx="300" cy="40" rx="52" ry="10" fill="#fff" opacity="0.5" />
          <rect y="100" width="400" height="90" fill="#475569" />

          {BUILDINGS.map(([x, w, h]) => (
            <rect
              key={x}
              x={x}
              y={100 - h}
              width={w}
              height={h}
              fill="#B79F72"
              stroke="#8C7648"
              strokeWidth="0.6"
            />
          ))}

          {/* Road and lane edges */}
          <polygon points="20,190 175,100 225,100 380,190" fill="url(#lgRoad)" />
          <line x1="20" y1="190" x2="175" y2="100" stroke="#0B1220" strokeWidth="5" />
          <line
            x1="20"
            y1="190"
            x2="175"
            y2="100"
            stroke="#F8FAFC"
            strokeWidth="5"
            strokeDasharray="9 9"
          />
          <line x1="380" y1="190" x2="225" y2="100" stroke="#0B1220" strokeWidth="5" />
          <line
            x1="380"
            y1="190"
            x2="225"
            y2="100"
            stroke="#F8FAFC"
            strokeWidth="5"
            strokeDasharray="9 9"
          />

          {/* Maneuver arrow, or the finish marker on arrival */}
          {isArrival ? (
            <g>
              <line x1="200" y1="176" x2="200" y2="118" stroke="#F8FAFC" strokeWidth="4" />
              <polygon points="200,118 234,131 200,144" fill="#F43F5E" />
            </g>
          ) : (
            <g>
              <path
                d={arrow.d}
                fill="none"
                stroke={ARROW_COLOR}
                strokeWidth="15"
                strokeLinejoin="round"
              />
              <polygon
                points="-17,0 17,0 0,-26"
                fill={ARROW_COLOR}
                transform={`translate(${arrow.head[0]} ${arrow.head[1]}) rotate(${arrow.head[2]})`}
              />
            </g>
          )}

          {/* Fog overlay */}
          <rect width="400" height="190" fill="url(#lgFog)" />
        </svg>

        {/* Signboards */}
        <div className="absolute inset-x-2 top-2 flex gap-2">
          {boards.map((board, i) => (
            <Board key={i} {...board} />
          ))}
        </div>

        {/* Distance countdown */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-md bg-slate-900/85 px-3 py-0.5 font-mono text-sm font-bold text-white shadow">
          {isArrival && (
            <Flag className="mr-1 inline h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
          )}
          {formatRouteDistance(distanceToManeuver)}
        </div>

        {fog > 0 && (
          <span className="absolute right-2 bottom-2 rounded border border-slate-500/60 bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-100">
            Fog {riskTheme.label}
          </span>
        )}
      </div>

      {/* Instruction bar */}
      <div className="flex items-center gap-2 border-t border-slate-700 bg-[#0D1320] px-2.5 py-1.5">
        <p className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-100">
          {describeStep(step)}
        </p>
        {children}
      </div>
    </div>
  )
}
