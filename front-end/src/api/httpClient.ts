import { authStore } from '../lib/authStore'
import { ApiError, type ErrorResponse } from './types'

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:8000'

const API_PREFIX = '/api/v1'

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | boolean | undefined | null>
  headers?: Record<string, string | undefined>
  auth?: boolean
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const fullPath = path === '/health' ? path : `${API_PREFIX}${path}`
  const url = new URL(`${API_BASE_URL}${fullPath}`)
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
 * Typed HTTP client targeting the PAWTOCOL FastAPI backend (/api/v1 & /health).
 * Centralizes Bearer token attachment, custom headers (e.g. Idempotency-Key),
 * 401 session invalidation, and standard ErrorResponse parsing.
 */
export async function httpRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, headers: extraHeaders, auth = true } = options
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

  if (extraHeaders) {
    for (const [key, val] of Object.entries(extraHeaders)) {
      if (val !== undefined && val !== '') {
        headers[key] = val
      }
    }
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      `Unable to reach the PAWTOCOL backend at ${API_BASE_URL}. Ensure the FastAPI server is running and CORS allows this origin.`,
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  let json: unknown = null
  if (text) {
    try {
      json = JSON.parse(text)
    } catch {
      json = null
    }
  }

  if (!response.ok) {
    if (response.status === 401 && auth) {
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
