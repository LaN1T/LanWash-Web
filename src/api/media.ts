/** Адрес фото `media:<id>` на сервере. Другие значения не показываем: фото приходят только с сервера. */
export function mediaUrl(path: string | null | undefined) {
  if (!path || !path.startsWith('media:') || path.length === 6) return null
  const base = (import.meta.env.VITE_API_URL?.trim() || '').replace(/\/+$/, '')
  return `${base}/v1/media/${encodeURIComponent(path.slice(6))}`
}
