import { authStore } from '../lib/authStore'
import { ApiError, type ErrorResponse } from './types'

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:8000'
const API_PREFIX = '/api/v1'

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | boolean | undefined | null>
  auth?: boolean
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const fullPath = path.startsWith('/health') ? path : `${API_PREFIX}${path}`
  const url = new URL(`${BASE_URL}${fullPath}`)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value))
      }
    }
  }
  return url.toString()
}

/**
 * Real HTTP client targeting FastAPI /api/v1.
 * Currently unused while VITE_USE_MOCK_API is enabled (standalone frontend mode).
 */
export async function httpRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true } = options
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (auth) {
    const token = authStore.getToken()
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
  }

  const response = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  const json = text ? (JSON.parse(text) as unknown) : null

  if (!response.ok) {
    if (response.status === 401) {
      authStore.notifyUnauthorized()
    }
    const errPayload = json as ErrorResponse | null
    if (errPayload?.error) {
      throw new ApiError(
        response.status,
        errPayload.error.code,
        errPayload.error.message,
        errPayload.error.details ?? [],
      )
    }
    throw new ApiError(
      response.status,
      'INTERNAL_ERROR',
      `Request failed with status ${response.status}`,
    )
  }

  return json as T
}
