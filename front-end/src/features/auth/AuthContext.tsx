import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, resetMockState } from '../../api/client'
import type { LoginRequest, RegisterRequest, UserRead, UserRole } from '../../api/types'
import { authStore } from '../../lib/authStore'

interface AuthContextValue {
  user: UserRead | null
  isAuthenticated: boolean
  isInitializing: boolean
  isLoading: boolean
  login: (payload: LoginRequest) => Promise<UserRead>
  register: (payload: RegisterRequest) => Promise<UserRead>
  logout: () => void
  refreshUser: () => Promise<void>
  resetDemo: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function getHomePathForRole(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin'
    case 'STAFF':
      return '/staff'
    case 'CUSTOMER':
    default:
      return '/customer'
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<UserRead | null>(null)
  const [isInitializing, setIsInitializing] = useState<boolean>(() =>
    Boolean(authStore.getToken()),
  )
  const [isLoading, setIsLoading] = useState(false)

  const logout = useCallback(() => {
    authStore.clear()
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  useEffect(() => {
    authStore.setUnauthorizedHandler(() => {
      setUser(null)
      queryClient.clear()
    })
    return () => authStore.setUnauthorizedHandler(null)
  }, [queryClient])

  // Hydrate authenticated user from GET /api/v1/auth/me when a short-lived token exists
  useEffect(() => {
    const token = authStore.getToken()
    if (!token) {
      setIsInitializing(false)
      return
    }
    let cancelled = false
    api
      .getMe()
      .then((me) => {
        if (!cancelled) setUser(me)
      })
      .catch(() => {
        if (!cancelled) {
          authStore.clear()
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setIsInitializing(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(
    async (payload: LoginRequest) => {
      setIsLoading(true)
      try {
        const res = await api.login(payload)
        authStore.setToken(res.access_token)
        setUser(res.user)
        queryClient.clear()
        return res.user
      } finally {
        setIsLoading(false)
      }
    },
    [queryClient],
  )

  const register = useCallback(
    async (payload: RegisterRequest) => {
      setIsLoading(true)
      try {
        const res = await api.register(payload)
        authStore.setToken(res.access_token)
        setUser(res.user)
        queryClient.clear()
        return res.user
      } finally {
        setIsLoading(false)
      }
    },
    [queryClient],
  )

  const refreshUser = useCallback(async () => {
    if (!authStore.getToken()) return
    const me = await api.getMe()
    setUser(me)
  }, [])

  const resetDemo = useCallback(() => {
    resetMockState()
    queryClient.invalidateQueries()
  }, [queryClient])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      isLoading,
      login,
      register,
      logout,
      refreshUser,
      resetDemo,
    }),
    [user, isInitializing, isLoading, login, register, logout, refreshUser, resetDemo],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
