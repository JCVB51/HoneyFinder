import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  fetchMe,
  login as apiLogin,
  logout as apiLogout,
  registerAccount,
} from '../api/client'
import { AuthContext } from './context'
import type { AuthState } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthState['user']>(null)
  const [seller, setSeller] = useState<AuthState['seller']>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const data = await fetchMe()
      setUser(data.user)
      setSeller(data.seller)
    } catch {
      setUser(null)
      setSeller(null)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const data = await fetchMe()
        if (!cancelled) {
          setUser(data.user)
          setSeller(data.seller)
        }
      } catch {
        if (!cancelled) {
          setUser(null)
          setSeller(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiLogin(email, password)
      // Web session is httpOnly cookie only — never store a bearer token in memory/localStorage.
      if (data.session.delivery !== 'cookie') {
        throw new Error('Unexpected session delivery for web login')
      }
      setUser(data.user)
      await refresh()
    },
    [refresh],
  )

  const register = useCallback(
    async (input: {
      email: string
      password: string
      displayName: string
      role: 'consumer' | 'seller'
      zip?: string
      businessName?: string
    }) => {
      const data = await registerAccount(input)
      if (data.session.delivery !== 'cookie') {
        throw new Error('Unexpected session delivery for web registration')
      }
      setUser(data.user)
      setSeller(data.seller)
      return { emailDelivery: data.emailDelivery, message: data.message }
    },
    [],
  )

  const logout = useCallback(async () => {
    try {
      await apiLogout()
    } finally {
      setUser(null)
      setSeller(null)
    }
  }, [])

  const value = useMemo(
    () => ({ user, seller, loading, login, register, logout, refresh }),
    [user, seller, loading, login, register, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
