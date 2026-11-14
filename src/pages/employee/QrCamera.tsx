import { useCallback, useEffect, useRef, useState } from 'react'
import type jsQR from 'jsqr'
import Camera from '../../components/icons/Camera'
import LoaderCircle from '../../components/icons/LoaderCircle'
import NoPhoto from '../../components/icons/NoPhoto'
import { Button } from '../../components/ui'

type CameraStatus = 'starting' | 'active' | 'denied' | 'missing' | 'busy' | 'insecure' | 'unsupported' | 'failed'

const problems: Record<Exclude<CameraStatus, 'starting' | 'active'>, { text: string; action?: string }> = {
  denied: {
    text: 'Нет доступа к камере. Разрешите камеру для этого сайта в настройках браузера или введите код вручную.',
    action: 'Разрешить камеру',
  },
  missing: { text: 'Камера не найдена. Введите код вручную — подойдёт и ручной сканер кассы.', action: 'Включить камеру' },
  busy: { text: 'Камера занята другим приложением. Закройте его и включите камеру снова.', action: 'Включить камеру' },
  insecure: { text: 'Камера работает только на защищённом сайте (https). Введите код вручную.' },
  unsupported: { text: 'Этот браузер не даёт доступ к камере. Введите код вручную.' },
  failed: { text: 'Не удалось включить камеру. Попробуйте ещё раз или введите код вручную.', action: 'Включить камеру' },
}

/** Распознаёт QR в текущем кадре; `null` — кода в кадре нет. */
type Detector = (video: HTMLVideoElement) => Promise<string | null>

type BarcodeDetectorClass = {
  new (options: { formats: string[] }): { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> }
  getSupportedFormats?: () => Promise<string[]>
}

// Встроенный BarcodeDetector (Chrome на Android, macOS) быстрее и бережёт батарею. Где его нет (Safari, Firefox,
// Chrome на Windows), кадры распознаёт jsQR: он грузится отдельным чанком только в этом случае.
async function createDetector(): Promise<{ detect: Detector; interval: number }> {
  const Native = (window as unknown as { BarcodeDetector?: BarcodeDetectorClass }).BarcodeDetector
  if (Native) {
    try {
      const formats = Native.getSupportedFormats ? await Native.getSupportedFormats() : ['qr_code']
      if (formats.includes('qr_code')) {
        const detector = new Native({ formats: ['qr_code'] })
        return { interval: 150, detect: async (video) => (await detector.detect(video))[0]?.rawValue ?? null }
      }
    } catch {
      // Детектор есть, но не работает на этом устройстве: распознаём сами.
    }
  }
  // jsQR собран как CommonJS: в зависимости от сборки default — сама функция или объект с ней.
  const loaded: { default: typeof jsQR | { default: typeof jsQR } } = await import('jsqr')
  const decode = typeof loaded.default === 'function' ? loaded.default : loaded.default.default
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('canvas')
  return {
    interval: 250,
    detect: async (video) => {
      // Уменьшенный кадр: QR на экране телефона крупный, а распознавание полного кадра медленное.
      const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight))
      const width = Math.round(video.videoWidth * scale)
      const height = Math.round(video.videoHeight * scale)
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      context.drawImage(video, 0, 0, width, height)
      const frame = context.getImageData(0, 0, width, height)
      // QR в приложениях LanWash всегда тёмный на белом и в тёмной теме: инвертированный кадр не проверяем, это вдвое быстрее.
      return decode(frame.data, width, height, { inversionAttempts: 'dontInvert' })?.data ?? null
    },
  }
}

function problemOf(cause: unknown): CameraStatus {
  const name = cause instanceof DOMException || cause instanceof Error ? cause.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'missing'
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'busy'
  return 'failed'
}

/**
 * Задняя камера с распознаванием QR. Пока `paused`, коды не обрабатываются (открыт лист оплаты или визита).
 * Тот же код повторно не передаётся, пока он не пропадёт из кадра, — как в Android.
 * Камера выключается при уходе со страницы и когда вкладка скрыта, при возвращении включается снова.
 */
export default function QrCamera({ paused, message, onCode }: { paused: boolean; message?: string; onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [status, setStatus] = useState<CameraStatus>('starting')
  const stream = useRef<MediaStream | null>(null)
  const session = useRef(0)
  const timer = useRef(0)
  // Камера нужна экрану: запущена или запускается. Скрытая вкладка выключает её и включает снова при возврате.
  const wanted = useRef(false)
  const resume = useRef(false)
  const pausedRef = useRef(paused)
  const onCodeRef = useRef(onCode)

  useEffect(() => {
    pausedRef.current = paused
    onCodeRef.current = onCode
  }, [paused, onCode])

  const stop = useCallback(() => {
    session.current++
    window.clearTimeout(timer.current)
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    if (video.current) video.current.srcObject = null
  }, [])

  const start = useCallback(async () => {
    stop()
    const id = session.current
    wanted.current = false
    if (!window.isSecureContext) return setStatus('insecure')
    if (!navigator.mediaDevices?.getUserMedia) return setStatus('unsupported')
    wanted.current = true
    setStatus('starting')
    let media: MediaStream
    try {
      media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      })
    } catch (cause) {
      if (id === session.current) {
        wanted.current = false
        setStatus(problemOf(cause))
      }
      return
    }
    const element = video.current
    if (id !== session.current || !element) {
      media.getTracks().forEach((track) => track.stop())
      return
    }
    stream.current = media
    element.muted = true
    element.srcObject = media
    try {
      await element.play()
    } catch {
      // play() прерывается, если камеру выключили во время запуска; иначе кадры всё равно пойдут.
    }
    let detector: Awaited<ReturnType<typeof createDetector>>
    try {
      detector = await createDetector()
    } catch {
      if (id === session.current) {
        stop()
        wanted.current = false
        setStatus('failed')
      }
      return
    }
    if (id !== session.current) return
    setStatus('active')
    let last: string | null = null
    const tick = async () => {
      if (id !== session.current) return
      if (!pausedRef.current && element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && element.videoWidth > 0) {
        let value: string | null
        try {
          value = (await detector.detect(element))?.trim() || null
        } catch {
          value = null
        }
        if (id !== session.current) return
        if (value === null) last = null
        else if (value !== last) {
          last = value
          onCodeRef.current(value)
        }
      }
      timer.current = window.setTimeout(tick, detector.interval)
    }
    void tick()
  }, [stop])

  useEffect(() => {
    if (document.visibilityState === 'hidden') resume.current = true
    else void start()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (!wanted.current) return
        stop()
        resume.current = true
        setStatus('starting')
      } else if (resume.current) {
        resume.current = false
        void start()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', stop)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [start, stop])

  const problem = status === 'starting' || status === 'active' ? null : problems[status]
  return (
    <div className={`employee-camera ${status === 'active' ? 'live' : ''} ${problem ? 'problem' : ''} ${paused ? 'paused' : ''}`}>
      <video ref={video} playsInline muted aria-hidden="true" />
      {status === 'active' && <span className="employee-camera-frame" aria-hidden="true" />}
      {status === 'starting' && <span className="employee-camera-state"><LoaderCircle className="spin" size={28} />Включаем камеру…</span>}
      {problem && (
        <span className="employee-camera-state" role="alert">
          <NoPhoto size={36} />
          <span>{problem.text}</span>
          {problem.action && <Button type="button" variant="outline" className="employee-on-dark" onClick={() => void start()}><Camera size={19} />{problem.action}</Button>}
        </span>
      )}
      {status === 'active' && message && <span className="employee-camera-state busy" role="status"><LoaderCircle className="spin" size={28} />{message}</span>}
    </div>
  )
}
