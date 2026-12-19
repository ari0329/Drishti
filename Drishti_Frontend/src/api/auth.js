/**
 * Passwordless email sign-in against Amazon Cognito (choice-based auth, EMAIL_OTP).
 *
 * Talks to the public Cognito Identity Provider API directly, so no SDK is needed.
 * One flow covers both new and returning users:
 *   requestEmailCode(email) -> the user receives a code by email
 *   verifyEmailCode(pending, code) -> signed in; tokens kept in localStorage
 *
 * The Cognito user ID (`sub`) is the internal profile ID. It is never shown in the UI.
 */

const REGION = (import.meta.env.VITE_COGNITO_REGION || '').trim()
const CLIENT_ID = (import.meta.env.VITE_COGNITO_CLIENT_ID || '').trim()
const STORAGE_KEY = 'drishti_auth_session'
const AUTH_EVENT = 'drishti:auth-changed'
const EXPIRY_MARGIN_MS = 60_000

export function isAuthConfigured() {
  return Boolean(REGION && CLIENT_ID)
}

export class AuthError extends Error {
  constructor(message, code) {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

const FRIENDLY_ERRORS = {
  CodeMismatchException: 'That code is not correct. Please check your email and try again.',
  ExpiredCodeException: 'That code has expired. Request a new one to continue.',
  LimitExceededException: 'Too many attempts. Please wait a few minutes and try again.',
  TooManyRequestsException: 'Too many attempts. Please wait a few minutes and try again.',
  TooManyFailedAttemptsException: 'Too many incorrect codes. Request a new code to continue.',
  NotAuthorizedException: 'This sign-in session has expired. Request a new code to continue.',
  InvalidParameterException: 'Please enter a valid email address.',
  CodeDeliveryFailureException: 'We could not send the code to that email address.',
}

async function cognito(action, payload) {
  if (!isAuthConfigured()) {
    throw new AuthError('Sign-in is not configured. Set VITE_COGNITO_REGION and VITE_COGNITO_CLIENT_ID.', 'AUTH_NOT_CONFIGURED')
  }
  let response
  try {
    response = await fetch(`https://cognito-idp.${REGION}.amazonaws.com/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-amz-json-1.1',
        'X-Amz-Target': `AWSCognitoIdentityProviderService.${action}`,
      },
      body: JSON.stringify({ ClientId: CLIENT_ID, ...payload }),
    })
  } catch {
    throw new AuthError('Unable to reach the sign-in service. Check your connection and try again.', 'NETWORK_ERROR')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const code = String(data.__type || '').split('#').pop() || `HTTP_${response.status}`
    throw new AuthError(FRIENDLY_ERRORS[code] || data.message || 'Sign-in failed. Please try again.', code)
  }
  return data
}

function decodeJwt(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(
      atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '='))
        .split('')
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join('')
    )
    return JSON.parse(json)
  } catch {
    return {}
  }
}

function readSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeSession(session) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage unavailable (private mode): the session lasts for this page only.
  }
  window.dispatchEvent(new Event(AUTH_EVENT))
}

function storeTokens(result, previousRefreshToken) {
  const claims = decodeJwt(result.IdToken)
  const session = {
    idToken: result.IdToken,
    refreshToken: result.RefreshToken || previousRefreshToken,
    expiresAt: Date.now() + (Number(result.ExpiresIn) || 3600) * 1000,
    email: claims.email || null,
  }
  writeSession(session)
  return session
}

/** The signed-in user's public details, or null. Never includes the internal ID. */
export function getAuthUser() {
  const session = readSession()
  return session?.refreshToken ? { email: session.email } : null
}

export function onAuthChange(listener) {
  const handler = () => listener(getAuthUser())
  window.addEventListener(AUTH_EVENT, handler)
  window.addEventListener('storage', handler)
  return () => {
    window.removeEventListener(AUTH_EVENT, handler)
    window.removeEventListener('storage', handler)
  }
}

let refreshInFlight = null

/** A valid ID token for API calls, refreshed when close to expiry. Null when signed out. */
export async function getValidIdToken() {
  const session = readSession()
  if (!session?.refreshToken) return null
  if (session.idToken && session.expiresAt - EXPIRY_MARGIN_MS > Date.now()) return session.idToken

  if (!refreshInFlight) {
    refreshInFlight = cognito('InitiateAuth', {
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      AuthParameters: { REFRESH_TOKEN: session.refreshToken },
    })
      .then((data) => storeTokens(data.AuthenticationResult, session.refreshToken).idToken)
      .catch((error) => {
        // Refresh token expired or revoked: the user must sign in again.
        if (error.code !== 'NETWORK_ERROR') writeSession(null)
        return null
      })
      .finally(() => {
        refreshInFlight = null
      })
  }
  return refreshInFlight
}

/**
 * Send a one-time code to the email address. New addresses are registered
 * (sign-up confirmation code); existing ones get a sign-in code.
 */
export async function requestEmailCode(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AuthError('Please enter a valid email address.', 'INVALID_EMAIL')
  }

  try {
    await cognito('SignUp', {
      Username: email,
      UserAttributes: [{ Name: 'email', Value: email }],
    })
    return { step: 'CONFIRM_SIGN_UP', email }
  } catch (error) {
    if (error.code !== 'UsernameExistsException') throw error
  }

  try {
    const data = await cognito('InitiateAuth', {
      AuthFlow: 'USER_AUTH',
      AuthParameters: { USERNAME: email, PREFERRED_CHALLENGE: 'EMAIL_OTP' },
    })
    if (data.ChallengeName !== 'EMAIL_OTP') {
      throw new AuthError('Email sign-in is not available for this account.', data.ChallengeName || 'UNSUPPORTED')
    }
    return { step: 'EMAIL_OTP', email, session: data.Session }
  } catch (error) {
    // Registered earlier but never confirmed the code: send a fresh one.
    if (error.code === 'UserNotConfirmedException') {
      await cognito('ResendConfirmationCode', { Username: email })
      return { step: 'CONFIRM_SIGN_UP', email }
    }
    throw error
  }
}

/** Verify the emailed code and sign in. Returns the next pending step, or { done: true }. */
export async function verifyEmailCode(pending, rawCode) {
  const code = String(rawCode || '').replace(/\s/g, '')
  if (!/^\d{6,8}$/.test(code)) throw new AuthError('Enter the code from your email.', 'INVALID_CODE')

  let result
  if (pending.step === 'CONFIRM_SIGN_UP') {
    const confirmed = await cognito('ConfirmSignUp', { Username: pending.email, ConfirmationCode: code })
    // The confirmation session signs the new user in without a second code.
    const data = await cognito('InitiateAuth', {
      AuthFlow: 'USER_AUTH',
      AuthParameters: { USERNAME: pending.email },
      Session: confirmed.Session,
    })
    if (!data.AuthenticationResult) {
      return requestEmailCode(pending.email)
    }
    result = data.AuthenticationResult
  } else {
    const data = await cognito('RespondToAuthChallenge', {
      ChallengeName: 'EMAIL_OTP',
      Session: pending.session,
      ChallengeResponses: { USERNAME: pending.email, EMAIL_OTP_CODE: code },
    })
    if (!data.AuthenticationResult) {
      throw new AuthError('Sign-in could not be completed. Request a new code.', data.ChallengeName || 'INCOMPLETE')
    }
    result = data.AuthenticationResult
  }

  storeTokens(result)
  return { done: true }
}

export async function signOut() {
  const session = readSession()
  writeSession(null)
  if (session?.refreshToken && isAuthConfigured()) {
    // Best effort: invalidate the refresh token server-side.
    cognito('RevokeToken', { Token: session.refreshToken }).catch(() => {})
  }
}
