// Подготовка фото перед отправкой: уменьшение, поворот по EXIF, JPEG без метаданных (геопозиция, модель камеры),
// ограничение размера. Браузер при декодировании сам поворачивает кадр по EXIF, а холст метаданные не переносит.
// Те же размеры, что в Android: логотип — 512 px, остальные фото — 1600 px по длинной стороне.

const MAX_BYTES = 9 * 1024 * 1024
export const ACCEPTED_IMAGES = 'image/jpeg,image/png,image/webp'

export type PhotoKind = 'logo' | 'cover' | 'application' | 'receipt'

export async function prepareImage(file: Blob, kind: PhotoKind): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Выберите фото в формате JPEG, PNG или WebP')
  const limit = kind === 'logo' ? 512 : 1600
  const bitmap = await decode(file)
  try {
    const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Не удалось обработать фото')
    // Прозрачный PNG-логотип на белом фоне, а не на чёрном.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.88, 0.8, 0.7, 0.6]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (!blob) break
      if (blob.size <= MAX_BYTES) return blob
    }
    throw new Error('Фото слишком большое. Выберите другое.')
  } finally {
    if ('close' in bitmap) bitmap.close()
  }
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      // Старый Safari не знает параметров — ниже обычная картинка.
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } catch {
    throw new Error('Не удалось открыть фото. Выберите другое.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
