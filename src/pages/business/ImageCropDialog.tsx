import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { Button, Dialog, ErrorMessage } from '../../components/ui'
import { useObjectUrl } from '../../hooks/useObjectUrl'
import '../../styles/business.css'

// Кадрирование, как LogoCropDialog в Android: квадрат для логотипа, 16:9 для шапки мойки.
// Фото двигают мышью или пальцем, масштаб — колёсиком, щипком или ползунком. Смещение хранится в долях рамки,
// поэтому превью любого размера и итоговый файл совпадают с тем, что видно в рамке.

const MAX_ZOOM = 6

type Size = { width: number; height: number }
type Crop = { zoom: number; x: number; y: number }

/** Во сколько раз фото при масштабе 1 шире и выше рамки (фото закрывает рамку целиком). */
function coverScale(image: Size, aspect: number) {
  const ratio = image.width / image.height
  return { x: Math.max(1, ratio / aspect), y: Math.max(aspect / ratio, 1) }
}

function clampCrop(crop: Crop, image: Size, aspect: number): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom))
  const scale = coverScale(image, aspect)
  const limitX = (zoom * scale.x - 1) / 2
  const limitY = (zoom * scale.y - 1) / 2
  return { zoom, x: Math.min(limitX, Math.max(-limitX, crop.x)), y: Math.min(limitY, Math.max(-limitY, crop.y)) }
}

/** Положение фото в рамке в процентах — одинаково для рамки, превью и итогового холста. */
function placement(crop: Crop, image: Size, aspect: number): CSSProperties {
  const scale = coverScale(image, aspect)
  const width = crop.zoom * scale.x
  const height = crop.zoom * scale.y
  return {
    width: `${width * 100}%`,
    height: `${height * 100}%`,
    left: `${((1 - width) / 2 + crop.x) * 100}%`,
    top: `${((1 - height) / 2 + crop.y) * 100}%`,
  }
}

export default function ImageCropDialog({ file, wide = false, onDone, onClose }: {
  file: Blob
  wide?: boolean
  onDone: (result: Blob) => void
  onClose: () => void
}) {
  const url = useObjectUrl(file)
  const aspect = wide ? 16 / 9 : 1
  const frame = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const [size, setSize] = useState<Size | null>(null)
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 })
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ crop: Crop; x: number; y: number; distance: number; width: number; height: number } | null>(null)

  const update = (next: Crop) => { if (size) setCrop(clampCrop(next, size, aspect)) }

  // Колёсико мыши масштабирует фото, а не прокручивает диалог: слушатель не пассивный.
  useEffect(() => {
    const element = frame.current
    if (!element || !size) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      setCrop((current) => clampCrop({ ...current, zoom: current.zoom * Math.exp(-event.deltaY * 0.0015) }, size, aspect))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [size, aspect])

  function startGesture() {
    const rect = frame.current?.getBoundingClientRect()
    const points = [...pointers.current.values()]
    if (!rect || !points.length) {
      gesture.current = null
      return
    }
    const center = points.reduce((sum, point) => ({ x: sum.x + point.x / points.length, y: sum.y + point.y / points.length }), { x: 0, y: 0 })
    const distance = points.length > 1 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0
    gesture.current = { crop, x: center.x, y: center.y, distance, width: rect.width, height: rect.height }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!size || saving) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    startGesture()
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId) || !gesture.current) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const start = gesture.current
    const points = [...pointers.current.values()]
    const center = points.reduce((sum, point) => ({ x: sum.x + point.x / points.length, y: sum.y + point.y / points.length }), { x: 0, y: 0 })
    const distance = points.length > 1 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0
    const zoom = start.distance > 0 && distance > 0 ? start.crop.zoom * (distance / start.distance) : start.crop.zoom
    update({ zoom, x: start.crop.x + (center.x - start.x) / start.width, y: start.crop.y + (center.y - start.y) / start.height })
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    startGesture()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = 0.02
    const moves: Record<string, Partial<Crop>> = {
      ArrowLeft: { x: crop.x - step }, ArrowRight: { x: crop.x + step }, ArrowUp: { y: crop.y - step }, ArrowDown: { y: crop.y + step },
      '+': { zoom: crop.zoom * 1.1 }, '=': { zoom: crop.zoom * 1.1 }, '-': { zoom: crop.zoom / 1.1 },
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    update({ ...crop, ...move })
  }

  async function finish() {
    const source = image.current
    if (!source || !size) return
    setSaving(true)
    try {
      // Логотип — квадрат 512 px, как в Android; шапка — 1600 × 900, дальше её ужимает prepareImage при отправке.
      const width = wide ? 1600 : 512
      const height = wide ? 900 : 512
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error()
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, width, height)
      const scale = coverScale(size, aspect)
      const drawWidth = crop.zoom * scale.x * width
      const drawHeight = crop.zoom * scale.y * height
      context.imageSmoothingQuality = 'high'
      context.drawImage(source, (width - drawWidth) / 2 + crop.x * width, (height - drawHeight) / 2 + crop.y * height, drawWidth, drawHeight)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, wide ? 'image/jpeg' : 'image/png', 0.95))
      if (!blob) throw new Error()
      onDone(blob)
    } catch {
      setFailed(true)
      setSaving(false)
    }
  }

  const style = size ? placement(crop, size, aspect) : undefined
  return (
    <Dialog title={wide ? 'Кадрирование шапки' : 'Кадрирование логотипа'} onClose={onClose} locked={saving}>
      <div ref={frame} className={`crop-frame ${wide ? 'wide' : ''}`} tabIndex={0} role="group"
        aria-label="Кадр. Перетащите фото или используйте стрелки; плюс и минус меняют масштаб"
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}>
        {url && !failed && (
          <img ref={image} src={url} alt="" draggable={false} style={style} className={size ? '' : 'loading'}
            onLoad={(event) => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            onError={() => setFailed(true)} />
        )}
        {!wide && <span className="crop-circle" aria-hidden="true" />}
      </div>
      {failed ? <ErrorMessage>Не удалось открыть фото. Выберите другое.</ErrorMessage> : (
        <>
          <label className="crop-zoom">
            <span className="field-label">Масштаб</span>
            <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={crop.zoom} disabled={!size || saving}
              onChange={(event) => update({ ...crop, zoom: Number(event.target.value) })} />
          </label>
          {!wide && size && url && (
            <div className="crop-result">
              <span className="field-label">Итог: пин на карте и значок мойки</span>
              <div>
                <span className="logo-pin-preview cropped" aria-hidden="true"><span><img src={url} alt="" style={placement(crop, size, aspect)} /></span></span>
                <span className="logo-badge-preview cropped" aria-hidden="true"><img src={url} alt="" style={placement(crop, size, aspect)} /></span>
              </div>
            </div>
          )}
        </>
      )}
      <div className="dialog-actions">
        <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>Отмена</Button>
        <Button type="button" onClick={() => void finish()} loading={saving} disabled={!size || failed}>Готово</Button>
      </div>
    </Dialog>
  )
}
