import { useCallback, useEffect, useMemo, useState } from 'react'
import { SettingsContext } from './useSettings'

const STORAGE_KEY = 'drishti_settings_v1'

const DEFAULT_SETTINGS = {
  theme: 'system',
  reducedMotion: false,
  textSize: 'normal',
  highContrast: false,
  alertStyles: { visual: true, sound: false, vibration: false },
  language: 'en',
  safetyVisibilityThresholdM: 500,
  morningReminder: { enabled: true, time: '05:30' },
  departureWindow: { start: '05:00', end: '09:00' },
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw)
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      alertStyles: { ...DEFAULT_SETTINGS.alertStyles, ...parsed.alertStyles },
      morningReminder: { ...DEFAULT_SETTINGS.morningReminder, ...parsed.morningReminder },
      departureWindow: { ...DEFAULT_SETTINGS.departureWindow, ...parsed.departureWindow },
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

function getSystemPrefersLight() {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: light)').matches
    : false
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings)
  const [systemPrefersLight, setSystemPrefersLight] = useState(getSystemPrefersLight)

  useEffect(() => {
    if (!window.matchMedia) return undefined
    const mql = window.matchMedia('(prefers-color-scheme: light)')
    const handler = (event) => setSystemPrefersLight(event.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // Storage can fail in private browsing or when quota is exceeded; preference just won't persist.
    }
  }, [settings])

  const resolvedTheme = useMemo(() => {
    if (settings.theme === 'system') return systemPrefersLight ? 'light' : 'dark'
    return settings.theme
  }, [settings.theme, systemPrefersLight])

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-theme', resolvedTheme)
    root.style.colorScheme = resolvedTheme
  }, [resolvedTheme])

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', settings.reducedMotion)
  }, [settings.reducedMotion])

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', settings.highContrast)
  }, [settings.highContrast])

  useEffect(() => {
    document.documentElement.setAttribute('data-text-size', settings.textSize)
  }, [settings.textSize])

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  const updateNestedSetting = useCallback((key, patch) => {
    setSettings((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }))
  }, [])

  const resetSettings = useCallback(() => setSettings(DEFAULT_SETTINGS), [])

  const sendTestAlert = useCallback(() => {
    const { sound, vibration } = settings.alertStyles
    const outcome = { visual: settings.alertStyles.visual, sound: false, vibration: false }

    if (sound) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext
        const ctx = new AudioCtx()
        const oscillator = ctx.createOscillator()
        const gain = ctx.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.value = 880
        gain.gain.setValueAtTime(0.0001, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6)
        oscillator.connect(gain)
        gain.connect(ctx.destination)
        oscillator.start()
        oscillator.stop(ctx.currentTime + 0.6)
        outcome.sound = true
      } catch {
        outcome.sound = false
      }
    }

    if (vibration && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      outcome.vibration = navigator.vibrate([120, 60, 120])
    }

    return outcome
  }, [settings.alertStyles])

  const value = useMemo(
    () => ({
      settings,
      resolvedTheme,
      updateSettings,
      updateNestedSetting,
      resetSettings,
      sendTestAlert,
    }),
    [settings, resolvedTheme, updateSettings, updateNestedSetting, resetSettings, sendTestAlert]
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}
