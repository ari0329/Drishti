import { useEffect, useId, useRef, useState } from 'react'
import { Loader2, MapPin } from 'lucide-react'
import { searchPlaces } from '../../api/geocoding'

const SEARCH_DELAY_MS = 450

/**
 * Location field with live suggestions. `value` is { text, place } where `place`
 * is { label, lat, lon } once a suggestion has been chosen (or resolved on submit).
 */
export default function PlaceInput({
  label,
  placeholder,
  value,
  onChange,
  icon: Icon = MapPin,
  accent = 'text-sky-400',
}) {
  // ---- State & refs ----------------------------------------------------
  const listId = useId()
  const [suggestions, setSuggestions] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [highlighted, setHighlighted] = useState(-1)
  const timer = useRef(null)
  const controller = useRef(null)

  useEffect(
    () => () => {
      clearTimeout(timer.current)
      controller.current?.abort()
    },
    [],
  )

  // ---- Search ----------------------------------------------------------
  const runSearch = (text) => {
    controller.current?.abort()
    const abort = new AbortController()
    controller.current = abort

    setLoading(true)
    setSearchError(null)

    searchPlaces(text, { signal: abort.signal })
      .then((places) => {
        setSuggestions(places)
        setHighlighted(places.length ? 0 : -1)
        setOpen(true)
      })
      .catch((error) => {
        if (!abort.signal.aborted) {
          setSuggestions([])
          setSearchError(error.message)
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false)
      })
  }

  const handleType = (event) => {
    const text = event.target.value
    onChange({ text, place: null })

    clearTimeout(timer.current)
    controller.current?.abort()
    setLoading(false)

    if (text.trim().length < 3) {
      setSuggestions([])
      setOpen(false)
      return
    }

    timer.current = setTimeout(() => runSearch(text), SEARCH_DELAY_MS)
  }

  const choose = (place) => {
    onChange({ text: place.label, place })
    setOpen(false)
    setSuggestions([])
  }

  // ---- Keyboard & selection --------------------------------------------
  const handleKeyDown = (event) => {
    if (!open || !suggestions.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlighted((index) => (index + 1) % suggestions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlighted((index) => (index - 1 + suggestions.length) % suggestions.length)
    } else if (event.key === 'Enter' && highlighted >= 0) {
      event.preventDefault()
      choose(suggestions[highlighted])
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  const place = value.place

  // ---- Render ----------------------------------------------------------
  return (
    <div className="relative">
      <label className="block text-xs font-medium text-[var(--text-secondary)]">
        {label}
        <div className="relative mt-1.5">
          <Icon
            className={`pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 ${accent}`}
          />
          <input
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            autoComplete="off"
            value={value.text}
            onChange={handleType}
            onKeyDown={handleKeyDown}
            onFocus={() => suggestions.length && setOpen(true)}
            onBlur={() => setOpen(false)}
            placeholder={placeholder}
            className="block w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-inset)] py-2.5 pr-9 pl-9 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
          />
          {loading && (
            <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-slate-500" />
          )}
        </div>
      </label>

      {place ? (
        <p className="mt-1 font-mono text-[10px] text-emerald-400/90">
          ✓ {place.lat.toFixed(4)}° N, {place.lon.toFixed(4)}° E
        </p>
      ) : searchError ? (
        <p className="mt-1 text-[10px] text-amber-400">{searchError}</p>
      ) : null}

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-[var(--border-default)] bg-[var(--bg-card)] py-1 shadow-xl shadow-black/30"
        >
          {suggestions.length === 0 ? (
            <li className="px-3 py-2 text-xs text-[var(--text-secondary)]">No matching places found</li>
          ) : (
            suggestions.map((suggestion, index) => (
              <li
                key={`${suggestion.lat},${suggestion.lon},${index}`}
                role="option"
                aria-selected={index === highlighted}
                onMouseDown={(event) => {
                  event.preventDefault()
                  choose(suggestion)
                }}
                onMouseEnter={() => setHighlighted(index)}
                className={`cursor-pointer px-3 py-2 ${index === highlighted ? 'bg-sky-400/10' : ''}`}
              >
                <p className="truncate text-xs font-medium text-[var(--text-primary)]">{suggestion.label}</p>
                <p className="truncate text-[10px] text-[var(--text-secondary)]">{suggestion.fullLabel}</p>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
