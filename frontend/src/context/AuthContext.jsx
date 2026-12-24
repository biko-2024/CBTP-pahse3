import { createContext, useState, useEffect } from 'react'
import api from '../services/api'

export const AuthContext = createContext()

function safeStoredUser() {
  const storedUser = localStorage.getItem('user')
  if (!storedUser) return null

  try {
    return JSON.parse(storedUser)
  } catch {
    localStorage.removeItem('user')
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const updateUser = (userData) => {
    setUser(userData)
    localStorage.setItem('user', JSON.stringify(userData))
  }

  const persistSession = (userData, token) => {
    if (!token || typeof token !== 'string') {
      throw new Error('Authentication token missing from server response')
    }
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(userData))
    if (api.defaults?.headers?.common) {
      api.defaults.headers.common.Authorization = `Bearer ${token}`
    }
    setUser(userData)
  }

  const clearAuth = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    if (api.defaults?.headers?.common) {
      delete api.defaults.headers.common.Authorization
    }
    setUser(null)
  }

  const refreshUser = async () => {
    const token = localStorage.getItem('token')
    if (!token || token === 'undefined' || token === 'null') return null

    try {
      const response = await api.get('/me')
      updateUser(response.data)
      return response.data
    } catch (err) {
      if (err.response?.status === 401) {
        clearAuth()
      }
      return null
    }
  }

  useEffect(() => {
    const storedUser = safeStoredUser()
    if (storedUser) setUser(storedUser)
    refreshUser().finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    window.addEventListener('auth:expired', clearAuth)
    return () => window.removeEventListener('auth:expired', clearAuth)
  }, [])

  useEffect(() => {
    if (!user) return undefined

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshUser()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    const refreshInterval = setInterval(refreshUser, 30000)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      clearInterval(refreshInterval)
    }
  }, [user?.id])

  const register = async (data) => {
    try {
      setError(null)
      const response = await api.post('/register', data)
      const { user, token } = response.data
      persistSession(user, token)
      return user
    } catch (err) {
      const message = err.response?.data?.error || 'Registration failed'
      setError(message)
      throw err
    }
  }

  const login = async (email, password) => {
    try {
      setError(null)
      const response = await api.post('/login', { email, password })
      const { user, token } = response.data
      persistSession(user, token)
      return user
    } catch (err) {
      const message = err.response?.data?.error || 'Login failed'
      setError(message)
      throw err
    }
  }

  const logout = async () => {
    try {
      await api.post('/logout')
    } catch (err) {
      console.error('Logout error:', err)
    } finally {
      clearAuth()
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, error, register, login, logout, refreshUser, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}
