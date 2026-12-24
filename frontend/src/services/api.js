import axios from 'axios'

const rawApiUrl = (import.meta.env.VITE_API_URL || '/api').trim().replace(/\/+$/, '') || '/api'
// If the URL already includes /api, use as-is. Otherwise append /api
const baseURL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`

const api = axios.create({
  baseURL: baseURL,
  headers: {
    Accept: 'application/json',
  }
})

function readValidToken() {
  const token = localStorage.getItem('token')
  if (!token || token === 'undefined' || token === 'null') return null
  return token
}

function setRequestAuthHeader(headers, value) {
  if (!headers) return
  if (typeof headers.set === 'function') {
    headers.set('Authorization', value)
  } else {
    headers.Authorization = value
  }
}

function getRequestAuthHeader(headers) {
  if (!headers) return null
  if (typeof headers.get === 'function') {
    return headers.get('Authorization') || headers.get('authorization') || null
  }
  return headers.Authorization || headers.authorization || null
}

function deleteRequestAuthHeader(headers) {
  if (!headers) return
  if (typeof headers.delete === 'function') {
    headers.delete('Authorization')
    headers.delete('authorization')
  } else {
    delete headers.Authorization
    delete headers.authorization
  }
}

api.interceptors.request.use(
  (config) => {
    config.headers = config.headers || {}
    const token = readValidToken()
    if (token) {
      setRequestAuthHeader(config.headers, `Bearer ${token}`)
    } else {
      deleteRequestAuthHeader(config.headers)
    }

    // Let the browser set multipart boundaries for FormData uploads
    if (config.data instanceof FormData) {
      if (typeof config.headers.delete === 'function') {
        config.headers.delete('Content-Type')
      } else {
        delete config.headers['Content-Type']
      }
    } else if (typeof config.headers.set === 'function') {
      if (!config.headers.get('Content-Type')) {
        config.headers.set('Content-Type', 'application/json')
      }
    } else if (!config.headers['Content-Type']) {
      config.headers['Content-Type'] = 'application/json'
    }
    return config
  },
  (error) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentToken = readValidToken()
      const requestAuth = getRequestAuthHeader(error.config?.headers)
      const isStaleRequest = Boolean(currentToken && requestAuth && requestAuth !== `Bearer ${currentToken}`)

      if (!isStaleRequest) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        if (api.defaults?.headers?.common) {
          delete api.defaults.headers.common.Authorization
        }
        window.dispatchEvent(new Event('auth:expired'))
      }
    }
    return Promise.reject(error)
  }
)

export default api
