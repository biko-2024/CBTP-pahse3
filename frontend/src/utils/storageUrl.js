export function resolveStorageUrl(imagePath, apiBase = import.meta.env.VITE_API_URL || '') {
  if (!imagePath) return imagePath
  if (/^https?:\/\//i.test(imagePath)) return imagePath

  const normalizedPath = imagePath.startsWith('/storage')
    ? imagePath
    : imagePath.startsWith('/')
      ? imagePath
      : `/storage/${imagePath}`

  if (!normalizedPath.startsWith('/storage')) return normalizedPath

  const trimmedBase = String(apiBase || '').trim().replace(/\/+$/, '')
  if (!trimmedBase || trimmedBase === '/api' || trimmedBase.includes('127.0.0.1') || trimmedBase.includes('localhost')) {
    return normalizedPath
  }

  const publicBase = trimmedBase.endsWith('/api') ? trimmedBase.slice(0, -4) : trimmedBase
  return `${publicBase}${normalizedPath}`
}
