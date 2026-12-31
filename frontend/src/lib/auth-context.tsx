import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import { authService, type User } from './auth'

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  adminLogin: (email: string, password: string) => Promise<User>
  register: (payload: {
    name: string
    email: string
    phone?: string
    password: string
    password_confirmation: string
  }) => Promise<string>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    try {
      setUser(await authService.getProfile())
    } catch {
      setUser(null)
    }
  }, [])

  useEffect(() => {
    let active = true

    const restoreSession = async () => {
      try {
        const authenticatedUser = await authService.getProfile()
        if (active) setUser(authenticatedUser)
      } catch {
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    }

    void restoreSession()
    return () => { active = false }
  }, [])

  const login = async (email: string, password: string) => {
    const authenticatedUser = await authService.login(email, password)
    setUser(authenticatedUser)
  }

  const adminLogin = async (email: string, password: string) => {
    const authenticatedUser = await authService.adminLogin(email, password)
    setUser(authenticatedUser)
    return authenticatedUser
  }
  const register = async (payload: {
    name: string
    email: string
    phone?: string
    password: string
    password_confirmation: string
  }) => {
    const result = await authService.register(payload)
    return result.message
  }

  const logout = async () => {
    try {
      await authService.logout()
    } finally {
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{
      user, loading, login, adminLogin, register, logout, refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider.')
  return context
}