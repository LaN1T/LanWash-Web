export function mediaUrl(path: string | null) {
  if (!path) return null
  if (!path.startsWith('media:')) return path
  const base = (import.meta.env.VITE_API_URL?.trim() || '').replace(/\/+$/, '')
  return `${base}/v1/media/${encodeURIComponent(path.slice(6))}`
}
