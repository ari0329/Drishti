import { useState } from 'react'
import { AlertTriangle, ArrowRight, Loader2, Mail, ShieldCheck } from 'lucide-react'
import { requestEmailCode, verifyEmailCode } from '../../api/auth'

const inputClass =
  'block w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20'

/**
 * Two-step passwordless sign-in: email -> one-time code.
 * Calls `onVerified()` once the user is signed in; errors it throws are shown inline.
 */
export default function EmailOtpForm({
  onVerified,
  sendLabel = 'Email me a sign-in code',
  verifyLabel = 'Verify & continue',
  autoFocus = false,
}) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)

  const sendCode = async (event) => {
    event?.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)

    try {
      const next = await requestEmailCode(email)
      setPending(next)
      setCode('')
      setInfo(`We've sent a one-time code to ${next.email}.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const verify = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)

    try {
      const result = await verifyEmailCode(pending, code)

      if (!result.done) {
        setPending(result)
        setCode('')
        setInfo(`One more step: we've sent a fresh code to ${result.email}.`)
        return
      }

      await onVerified?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const errorBox = error && (
    <div
      role="alert"
      className="flex gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300"
    >
      <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>{error}</span>
    </div>
  )

  if (!pending) {
    return (
      <form onSubmit={sendCode} className="space-y-3.5" noValidate>
        <label className="block text-xs font-medium text-[var(--text-secondary)]">
          Email address
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="email"
              autoComplete="email"
              autoFocus={autoFocus}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={`${inputClass} pl-9`}
            />
          </div>
        </label>
        {errorBox}
        <button
          type="submit"
          disabled={busy || !email.trim()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {busy ? 'Sending code…' : sendLabel}
        </button>
        <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
          No password needed. We'll email you a one-time code; new emails get an account automatically.
        </p>
      </form>
    )
  }

  return (
    <form onSubmit={verify} className="space-y-3.5" noValidate>
      {info && (
        <div
          role="status"
          className="flex gap-2 rounded-lg border border-sky-400/25 bg-sky-400/10 p-2.5 text-xs text-sky-300"
        >
          <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0" />
          <span>{info}</span>
        </div>
      )}
      <label className="block text-xs font-medium text-[var(--text-secondary)]">
        One-time code
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={8}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          placeholder="Enter the code"
          className={`${inputClass} mt-1.5 text-center font-mono text-base tracking-[0.35em]`}
        />
      </label>
      {errorBox}
      <button
        type="submit"
        disabled={busy || code.length < 6}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
        {busy ? 'Verifying…' : verifyLabel}
      </button>
      <div className="flex items-center justify-between text-[11px]">
        <button
          type="button"
          onClick={() => {
            setPending(null)
            setError(null)
            setInfo(null)
          }}
          className="text-[var(--text-secondary)] hover:text-sky-400"
        >
          Use a different email
        </button>
        <button
          type="button"
          onClick={sendCode}
          disabled={busy}
          className="font-medium text-sky-400 hover:text-sky-300 disabled:opacity-60"
        >
          Resend code
        </button>
      </div>
    </form>
  )
}
