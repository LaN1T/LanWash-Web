import { useCallback, useRef } from 'react'
import { api, ApiError } from '../../api/client'
import { prepareImage } from '../../utils/images'
import type { PhotoKind } from '../../utils/images'

/**
 * Загрузка фото формы. Фото готовится (уменьшение, JPEG без EXIF) в момент отправки, исходник остаётся в форме.
 * Уже загруженный файл помнится до успешной отправки: если сервер не принял саму форму, повтор не грузит фото
 * заново и не тратит дневную квоту. После ответа 400 загрузки забываются — файл мог устареть, его загрузят снова.
 */
export function useMediaUploads() {
  const uploaded = useRef(new WeakMap<Blob, string>())

  const upload = useCallback(async (kind: PhotoKind, file: Blob) => {
    const known = uploaded.current.get(file)
    if (known) return known
    const media = await api.uploadMedia(kind, await prepareImage(file, kind))
    uploaded.current.set(file, media.id)
    return media.id
  }, [])

  /** Обёртка отправки формы: при отказе сервера (400) следующая попытка загрузит фото заново. */
  const submit = useCallback(async <T>(action: () => Promise<T>) => {
    try {
      return await action()
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 400) uploaded.current = new WeakMap()
      throw cause
    }
  }, [])

  return { upload, submit }
}
