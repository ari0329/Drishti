import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlarmClockCheck,
  Bell,
  CheckCircle2,
  Contrast,
  Eye,
  Globe,
  Languages,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
  Type,
  Vibrate,
  Volume2,
  Wind,
} from 'lucide-react'
import { useSettings } from '../context/useSettings'

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी (Hindi)' },
  { value: 'bn', label: 'বাংলা (Bengali)' },
  { value: 'mr', label: 'मराठी (Marathi)' },
  { value: 'ta', label: 'தமிழ் (Tamil)' },
  { value: 'te', label: 'తెలుగు (Telugu)' },
  { value: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
  { value: 'gu', label: 'ગુજરાતી (Gujarati)' },
  { value: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)' },
]

function SectionCard({ icon: Icon, title, description, children }) {
  return (
    <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-400/10 text-sky-400">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{description}</p>
        </div>
      </div>
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  )
}

function SettingRow({ label, hint, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium text-[var(--text-primary)]">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
        checked
          ? 'border-sky-400/40 bg-sky-500'
          : 'border-[var(--border-default)] bg-[var(--bg-inset)]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  )
}

function SegmentedControl({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-lg border border-[var(--border-default)] bg-[var(--bg-inset)] p-1">
      {options.map((option) => {
        const Icon = option.icon
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              active
                ? 'bg-sky-500 text-slate-950'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            <span>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export default function Settings() {
  const { settings, updateSettings, updateNestedSetting, resetSettings, sendTestAlert } =
    useSettings()

  const [testFeedback, setTestFeedback] = useState(null)
  const [justSaved, setJustSaved] = useState(false)
  const savedTimeoutRef = useRef(null)
  const testTimeoutRef = useRef(null)

  useEffect(
    () => () => {
      window.clearTimeout(savedTimeoutRef.current)
      window.clearTimeout(testTimeoutRef.current)
    },
    []
  )

  const vibrationSupported = useMemo(
    () => typeof navigator !== 'undefined' && 'vibrate' in navigator,
    []
  )

  const flashSaved = () => {
    setJustSaved(true)
    window.clearTimeout(savedTimeoutRef.current)
    savedTimeoutRef.current = window.setTimeout(() => setJustSaved(false), 1500)
  }

  const setAlertStyle = (key, value) => {
    updateNestedSetting('alertStyles', { [key]: value })
    flashSaved()
  }

  const handleTestAlert = () => {
    const outcome = sendTestAlert()
    const firedVia = []
    if (outcome.visual) firedVia.push('a visual banner (below)')
    if (outcome.sound) firedVia.push('a sound chime')
    if (settings.alertStyles.vibration) {
      firedVia.push(outcome.vibration ? 'a vibration pulse' : 'vibration (unsupported on this device/browser)')
    }
    setTestFeedback(
      firedVia.length
        ? `Test alert sent via ${firedVia.join(', ')}.`
        : 'No alert style is enabled — turn on at least one below to be notified of fog risk.'
    )
    window.clearTimeout(testTimeoutRef.current)
    testTimeoutRef.current = window.setTimeout(() => setTestFeedback(null), 6000)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">Preferences</h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Tune how Drishti looks, alerts you, and plans your commute. Everything here is saved
              on this device and applies automatically — no account needed.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {justSaved && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Saved
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                resetSettings()
                flashSaved()
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-default)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--hover-surface)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to defaults
            </button>
          </div>
        </div>
      </section>

      <SectionCard
        icon={Sun}
        title="Appearance & accessibility"
        description="Choose how Drishti displays on this device."
      >
        <SettingRow label="Theme" hint="System follows your device's light/dark setting.">
          <SegmentedControl
            value={settings.theme}
            onChange={(value) => {
              updateSettings({ theme: value })
              flashSaved()
            }}
            options={[
              { value: 'light', label: 'Light', icon: Sun },
              { value: 'dark', label: 'Dark', icon: Moon },
              { value: 'system', label: 'System', icon: Monitor },
            ]}
          />
        </SettingRow>

        <SettingRow label="Text size" hint="Scales text across the whole app for readability.">
          <SegmentedControl
            value={settings.textSize}
            onChange={(value) => {
              updateSettings({ textSize: value })
              flashSaved()
            }}
            options={[
              { value: 'normal', label: 'Normal', icon: Type },
              { value: 'large', label: 'Large', icon: Type },
              { value: 'xlarge', label: 'X-Large', icon: Type },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="High-contrast mode"
          hint="Boosts contrast for better visibility in bright sunlight or low vision."
        >
          <Toggle
            label="High-contrast mode"
            checked={settings.highContrast}
            onChange={(value) => {
              updateSettings({ highContrast: value })
              flashSaved()
            }}
          />
        </SettingRow>

        <SettingRow
          label="Reduced motion"
          hint="Minimizes animations and transitions throughout the app."
        >
          <Toggle
            label="Reduced motion"
            checked={settings.reducedMotion}
            onChange={(value) => {
              updateSettings({ reducedMotion: value })
              flashSaved()
            }}
          />
        </SettingRow>
      </SectionCard>

      <SectionCard
        icon={Bell}
        title="Alert style"
        description="Choose how fog-risk and safety alerts should reach you."
      >
        <div className="divide-y divide-[var(--border-default)] rounded-lg border border-[var(--border-default)] bg-[var(--bg-inset)]">
          <div className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <Eye className="h-4 w-4 shrink-0 text-sky-400" />
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">Visual</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Show banners and badges on screen.
                </p>
              </div>
            </div>
            <Toggle
              label="Visual alerts"
              checked={settings.alertStyles.visual}
              onChange={(value) => setAlertStyle('visual', value)}
            />
          </div>

          <div className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <Volume2 className="h-4 w-4 shrink-0 text-sky-400" />
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">Sound</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Play a chime when a safety alert is triggered.
                </p>
              </div>
            </div>
            <Toggle
              label="Sound alerts"
              checked={settings.alertStyles.sound}
              onChange={(value) => setAlertStyle('sound', value)}
            />
          </div>

          <div className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <Vibrate className="h-4 w-4 shrink-0 text-sky-400" />
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">Vibration</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {vibrationSupported
                    ? 'Pulse the device when a safety alert is triggered.'
                    : 'Not supported on this device or browser.'}
                </p>
              </div>
            </div>
            <Toggle
              label="Vibration alerts"
              checked={settings.alertStyles.vibration}
              onChange={(value) => setAlertStyle('vibration', value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={handleTestAlert}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            <Bell className="h-3.5 w-3.5" />
            Send test alert
          </button>
        </div>

        {testFeedback && (
          <div
            role="status"
            className="rounded-lg border border-sky-400/30 bg-sky-400/10 px-3.5 py-2.5 text-xs text-sky-200"
          >
            {testFeedback}
          </div>
        )}
      </SectionCard>

      <SectionCard
        icon={Languages}
        title="Language"
        description="Set your preferred language for app text and alerts."
      >
        <SettingRow label="Interface language">
          <div className="relative">
            <Globe className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <select
              value={settings.language}
              onChange={(event) => {
                updateSettings({ language: event.target.value })
                flashSaved()
              }}
              className="w-56 appearance-none rounded-lg border border-[var(--border-default)] bg-[var(--bg-inset)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] outline-none focus:border-sky-400"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </SettingRow>
      </SectionCard>

      <SectionCard
        icon={Wind}
        title="Safety threshold"
        description="Set the visibility distance below which Drishti should treat your route as high-risk."
      >
        <div>
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-[var(--text-primary)]">
              Alert when visibility drops below
            </span>
            <span className="font-mono text-sky-300">
              {settings.safetyVisibilityThresholdM} m
            </span>
          </div>
          <input
            type="range"
            min={100}
            max={1000}
            step={50}
            value={settings.safetyVisibilityThresholdM}
            onChange={(event) => {
              updateSettings({ safetyVisibilityThresholdM: Number(event.target.value) })
              flashSaved()
            }}
            className="mt-3 w-full accent-sky-500"
          />
          <div className="mt-1 flex justify-between text-[11px] text-[var(--text-secondary)]">
            <span>100 m (very strict)</span>
            <span>1000 m (relaxed)</span>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        icon={AlarmClockCheck}
        title="Morning reminders"
        description="Get a nudge before your usual departure window on foggy mornings."
      >
        <SettingRow label="Morning reminder" hint="Enable a daily pre-departure safety check.">
          <Toggle
            label="Morning reminder"
            checked={settings.morningReminder.enabled}
            onChange={(value) => {
              updateNestedSetting('morningReminder', { enabled: value })
              flashSaved()
            }}
          />
        </SettingRow>

        <SettingRow label="Reminder time">
          <input
            type="time"
            value={settings.morningReminder.time}
            disabled={!settings.morningReminder.enabled}
            onChange={(event) => {
              updateNestedSetting('morningReminder', { time: event.target.value })
              flashSaved()
            }}
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-sky-400 disabled:opacity-50"
          />
        </SettingRow>

        <div className="border-t border-[var(--border-default)] pt-4">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Preferred departure-time range
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Drishti prioritizes safety guidance for departures within this window.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="text-xs text-[var(--text-secondary)]">
              Earliest
              <input
                type="time"
                value={settings.departureWindow.start}
                onChange={(event) => {
                  updateNestedSetting('departureWindow', { start: event.target.value })
                  flashSaved()
                }}
                className="mt-1.5 block w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-sky-400"
              />
            </label>
            <label className="text-xs text-[var(--text-secondary)]">
              Latest
              <input
                type="time"
                value={settings.departureWindow.end}
                onChange={(event) => {
                  updateNestedSetting('departureWindow', { end: event.target.value })
                  flashSaved()
                }}
                className="mt-1.5 block w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-sky-400"
              />
            </label>
          </div>
        </div>
      </SectionCard>

      <div className="flex items-center justify-center gap-2 pb-2 text-center">
        <Contrast className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
        <p className="text-[11px] text-[var(--text-secondary)]">
          Preferences are stored only in this browser on this device.
        </p>
      </div>
    </div>
  )
}
