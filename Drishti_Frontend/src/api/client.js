import axios from 'axios'
import { getValidIdToken } from './auth'

const STORAGE_KEY = 'drishti_api_base_url'
const DEFAULT_TIMEOUT = Number(import.meta.env.VITE_API_TIMEOUT_MS) || 12000

export function getEnvApiBaseUrl() {
  return (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')
}

export function getStoredApiBaseUrl() {
  try {
    return (localStorage.getItem(STORAGE_KEY) || '').trim().replace(/\/+$/, '')
  } catch {
    return ''
  }
}

export function setStoredApiBaseUrl(url) {
  try {
    const normalized = (url || '').trim().replace(/\/+$/, '')
    if (normalized) {
      localStorage.setItem(STORAGE_KEY, normalized)
    } else {
      localStorage.removeItem(STORAGE_KEY)
    }
    return normalized
  } catch {
    return ''
  }
}

export function resolveApiBaseUrl() {
  return getStoredApiBaseUrl() || getEnvApiBaseUrl()
}

export function normalizeApiError(error) {
  if (error?.isConfigMissing) {
    return {
      message:
        'AWS API Gateway URL is not configured. Add VITE_API_BASE_URL in .env or configure it in API Settings.',
      code: 'API_URL_MISSING',
      status: null,
      isNetworkError: false,
      isConfigMissing: true,
    }
  }

  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') {
      return {
        message: 'Request timed out while contacting the Drishti backend.',
        code: 'TIMEOUT',
        status: null,
        isNetworkError: true,
        isConfigMissing: false,
      }
    }

    if (!error.response) {
      return {
        message:
          'Unable to reach the Drishti backend API. Verify the API Gateway URL, CORS settings, or network connectivity.',
        code: 'NETWORK_ERROR',
        status: null,
        isNetworkError: true,
        isConfigMissing: false,
      }
    }

    const status = error.response.status
    const serverMessage =
      error.response.data?.message ||
      error.response.data?.error ||
      error.response.statusText ||
      'Unexpected server error'

    return {
      message: `Backend error (${status}): ${serverMessage}`,
      code: `HTTP_${status}`,
      status,
      isNetworkError: false,
      isConfigMissing: false,
    }
  }

  return {
    message: error?.message || 'An unexpected error occurred while communicating with the API.',
    code: 'UNKNOWN_ERROR',
    status: null,
    isNetworkError: false,
    isConfigMissing: false,
  }
}

const apiClient = axios.create({
  timeout: DEFAULT_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// Signed-in users send their Cognito ID token; public routes simply ignore it.
apiClient.interceptors.request.use(async (config) => {
  const token = await getValidIdToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

function ensureConfiguredBaseUrl(overrideBaseUrl) {
  const baseUrl = (overrideBaseUrl ?? resolveApiBaseUrl()).trim().replace(/\/+$/, '')
  if (!baseUrl) {
    const err = new Error('API base URL is not configured')
    err.isConfigMissing = true
    throw normalizeApiError(err)
  }
  return baseUrl
}

export async function apiGet(path, { params, baseUrl, timeout } = {}) {
  const resolvedBase = ensureConfiguredBaseUrl(baseUrl)
  try {
    const response = await apiClient.get(`${resolvedBase}${path}`, {
      params,
      ...(timeout ? { timeout } : {}),
    })
    return response.data
  } catch (error) {
    throw normalizeApiError(error)
  }
}

export async function apiPost(path, data = {}, { baseUrl, timeout } = {}) {
  const resolvedBase = ensureConfiguredBaseUrl(baseUrl)
  try {
    const response = await apiClient.post(`${resolvedBase}${path}`, data, {
      ...(timeout ? { timeout } : {}),
    })
    return response.data
  } catch (error) {
    throw normalizeApiError(error)
  }
}

export default apiClient
