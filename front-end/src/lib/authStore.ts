/**
 * Short-lived access token store.
 * Per AGENT.md Section 3:
 * - Never store long-lived secrets in localStorage.
 * - Keeps token in memory and mirrors to tab-scoped sessionStorage so browser
 *   refreshes preserve the short-lived (60 min) JWT without surviving tab close.
 * - Centralizes token attachment and 401 handling for the single API client.
 */

const SESSION_KEY = 'pawtocol_access_token'

function readSessionToken(): string | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_KEY) : null
  } catch {
    return null
  }
}

function writeSessionToken(token: string | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return
    if (token) {
      sessionStorage.setItem(SESSION_KEY, token)
    } else {
      sessionStorage.removeItem(SESSION_KEY)
    }
  } catch {
    // Ignore storage quota / privacy mode errors; in-memory token still works.
  }
}

let accessToken: string | null = readSessionToken()
let onUnauthorizedCallback: (() => void) | null = null

export const authStore = {
  getToken(): string | null {
    return accessToken
  },
  setToken(token: string | null): void {
    accessToken = token
    writeSessionToken(token)
  },
  clear(): void {
    accessToken = null
    writeSessionToken(null)
  },
  setUnauthorizedHandler(handler: (() => void) | null): void {
    onUnauthorizedCallback = handler
  },
  notifyUnauthorized(): void {
    accessToken = null
    writeSessionToken(null)
    onUnauthorizedCallback?.()
  },
}
