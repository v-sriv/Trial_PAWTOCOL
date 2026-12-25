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
      isLoading,
      login,
      register,
      logout,
      refreshUser,
      resetDemo,
    }),
    [user, isLoading, login, register, logout, refreshUser, resetDemo],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
