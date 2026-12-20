import { useRef, useState } from 'react'
import { ChevronDown, ChevronUp, MoveDiagonal2, Minus, Plus } from 'lucide-react'

const STEP_PX = 40

const ICON_BUTTON_CLASS =
  'rounded p-1 text-slate-300 hover:bg-slate-700/60 hover:text-white disabled:opacity-40'

/**
 * Floating panel whose width can be changed by dragging the corner grip, with the +/- buttons or the
 * arrow keys on the grip. Height follows the content's aspect ratio. It can also be collapsed to its title bar.
 */
export default function ResizablePanel({
  title,
  icon: Icon,
  defaultWidth,
  minWidth = 220,
  maxWidth = 640,
  children,
}) {
  // ---- Refs & state ----------------------------------------------------
  const rootRef = useRef(null)
  const dragRef = useRef(null)
  const [width, setWidth] = useState(defaultWidth)
  const [collapsed, setCollapsed] = useState(false)

  // ---- Resizing --------------------------------------------------------
  // Never grow wider than the map the panel sits on.
  const clamp = (value) => {
    const available = (rootRef.current?.parentElement?.clientWidth ?? Infinity) - 16

    return Math.round(
      Math.min(Math.max(value, minWidth), Math.max(minWidth, Math.min(maxWidth, available))),
    )
  }

  const resizeBy = (delta) => setWidth((current) => clamp(current + delta))

  const startDrag = (event) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { x: event.clientX, width }
  }

  const drag = (event) => {
    if (dragRef.current) {
      setWidth(clamp(dragRef.current.width + event.clientX - dragRef.current.x))
    }
  }

  const endDrag = () => {
    dragRef.current = null
  }

  const onGripKey = (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      resizeBy(STEP_PX / 2)
    }

    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      resizeBy(-STEP_PX / 2)
    }
  }

  // ---- Render ----------------------------------------------------------
  return (
    <div
      ref={rootRef}
      style={{ width: Math.min(width, maxWidth), maxWidth: '100%' }}
      className="pointer-events-auto relative overflow-hidden rounded-lg border border-slate-600/70 bg-[#0B1220]/95 shadow-xl"
    >
      {/* Title bar */}
      <div className="flex items-center gap-1.5 border-b border-slate-700 bg-[#0D1320] px-2 py-1">
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />}
        <h4 className="min-w-0 flex-1 truncate text-[11px] font-semibold text-slate-100">{title}</h4>

        <button
          type="button"
          onClick={() => resizeBy(-STEP_PX)}
          disabled={collapsed || width <= minWidth}
          aria-label={`Make ${title} smaller`}
          className={ICON_BUTTON_CLASS}
        >
          <Minus className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={() => resizeBy(STEP_PX)}
          disabled={collapsed || width >= maxWidth}
          aria-label={`Make ${title} larger`}
          className={ICON_BUTTON_CLASS}
        >
          <Plus className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? `Show ${title}` : `Hide ${title}`}
          aria-expanded={!collapsed}
          className={ICON_BUTTON_CLASS}
        >
          {collapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
        </button>
      </div>

      {/* Kept mounted while collapsed so a running camera or detection loop is not interrupted. */}
      <div hidden={collapsed}>{children}</div>

      {/* Resize grip */}
      {!collapsed && (
        <button
          type="button"
          onPointerDown={startDrag}
          onPointerMove={drag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onGripKey}
          aria-label={`Resize ${title}`}
          className="absolute right-0 bottom-0 z-10 flex h-6 w-6 cursor-nwse-resize touch-none items-end justify-end rounded-tl bg-slate-900/70 p-0.5 text-slate-300 hover:text-sky-300"
        >
          <MoveDiagonal2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
