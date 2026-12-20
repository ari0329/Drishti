import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, LocateFixed } from 'lucide-react'
import { getCurrentPlace } from '../../api/location'

/** "Use my current location" for a place field. Reads the position once and hands it back as a place. */
export default function UseLocationButton({ onPlace, label = 'Use my current location' }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const locate = async () => {
    setBusy(true)
    setError(null)

    try {
      const place = await getCurrentPlace()
      if (mounted.current) onPlace(place)
    } catch (locateError) {
      if (mounted.current) setError(locateError.message)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={locate}
        disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 transition hover:border-sky-400 disabled:opacity-60"
      >
        {busy ? (
          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <LocateFixed className="h-3.5 w-3.5" />
        )}
        {busy ? 'Finding your location…' : label}
      </button>

      {error && (
        <p role="alert" className="mt-1 text-[10px] text-amber-400">
          {error}
        </p>
      )}
    </div>
  )
}
