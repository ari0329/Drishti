import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Camera, CameraOff, LoaderCircle, ShieldCheck, Upload } from 'lucide-react'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MIN_SCORE = 0.5
const DETECT_INTERVAL_MS = 120

// Colour by how much a detected object matters on a foggy road.
const VULNERABLE = new Set(['person', 'bicycle', 'motorcycle', 'dog', 'cat', 'horse', 'sheep', 'cow'])
const VEHICLES = new Set(['car', 'bus', 'truck', 'train'])
const SIGNALS = new Set(['traffic light', 'stop sign'])

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const classColor = (name) =>
  VULNERABLE.has(name)
    ? '#F59E0B'
    : VEHICLES.has(name)
      ? '#38BDF8'
      : SIGNALS.has(name)
        ? '#10B981'
        : '#94A3B8'

const cameraErrorMessage = (error) => {
  if (!window.isSecureContext) {
    return 'Camera access needs a secure page. Open Drishti on localhost or over HTTPS.'
  }

  switch (error?.name) {
    case 'NotAllowedError':
      return 'Camera permission was denied. Allow camera access in the browser and try again.'
    case 'NotFoundError':
      return 'No camera was found on this device. Connect a webcam or dash-cam, or load a recorded video.'
    case 'NotReadableError':
      return 'The camera is in use by another app. Close it and try again.'
    default:
      return error?.message || 'The camera could not be started.'
  }
}

/**
 * Live road camera: shows a webcam / USB dash-cam (or a recorded dash-cam clip) and draws detected objects
 * in real time. Detection runs on this device with COCO-SSD; video is never uploaded or sent to the backend.
 */
export default function CameraDetector() {
  // ---- Refs & state ----------------------------------------------------
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const fileUrlRef = useRef(null)
  const modelRef = useRef(null)
  const loopRef = useRef(0)
  const runIdRef = useRef(0)
  const [status, setStatus] = useState('idle') // idle | starting | live | error
  const [error, setError] = useState(null)
  const [devices, setDevices] = useState([])
  const [deviceId, setDeviceId] = useState('')
  const [counts, setCounts] = useState({})
  const [fps, setFps] = useState(0)
  const [modelState, setModelState] = useState('idle') // idle | loading | ready

  // ---- Lifecycle -------------------------------------------------------
  const stop = useCallback(() => {
    runIdRef.current += 1 // invalidates any in-flight detection loop
    clearTimeout(loopRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null

    if (fileUrlRef.current) {
      URL.revokeObjectURL(fileUrlRef.current)
      fileUrlRef.current = null
    }

    const video = videoRef.current
    if (video) {
      video.pause()
      video.srcObject = null
      video.removeAttribute('src')
      video.load()
    }

    const canvas = canvasRef.current
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)

    setCounts({})
    setFps(0)
    setStatus('idle')
  }, [])

  // Release the camera when leaving the page.
  useEffect(() => stop, [stop])

  // ---- Detection model -------------------------------------------------
  const loadModel = async () => {
    if (modelRef.current) return modelRef.current

    setModelState('loading')
    // Loaded on demand so the detector (several MB) never slows the rest of the app.
    try {
      await import('@tensorflow/tfjs')
      const cocoSsd = await import('@tensorflow-models/coco-ssd')
      modelRef.current = await cocoSsd.load({ base: 'lite_mobilenet_v2' })
    } catch {
      setModelState('idle')
      throw new Error(
        'The detection model could not be downloaded. Check your internet connection and try again.',
      )
    }

    setModelState('ready')
    return modelRef.current
  }

  // ---- Drawing ---------------------------------------------------------
  const draw = (predictions) => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth
    if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight

    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const stroke = Math.max(2, canvas.width / 320)
    const font = Math.max(12, Math.round(canvas.width / 48))
    ctx.font = `600 ${font}px Inter, system-ui, sans-serif`
    ctx.textBaseline = 'top'

    predictions.forEach(({ bbox: [x, y, w, h], class: name, score }) => {
      const color = classColor(name)
      ctx.lineWidth = stroke
      ctx.strokeStyle = color
      ctx.strokeRect(x, y, w, h)

      const label = `${name} ${Math.round(score * 100)}%`
      const textWidth = ctx.measureText(label).width + 10
      const top = Math.max(0, y - font - 6)

      ctx.fillStyle = color
      ctx.fillRect(x, top, textWidth, font + 6)
      ctx.fillStyle = '#0B1220'
      ctx.fillText(label, x + 5, top + 3)
    })
  }

  // ---- Detection loop --------------------------------------------------
  const runDetection = (model) => {
    const runId = runIdRef.current
    let frames = 0
    let windowStart = performance.now()
    let lastSignature = ''

    const tick = async () => {
      const video = videoRef.current
      if (runId !== runIdRef.current || !video) return

      if (video.readyState >= 2 && video.videoWidth > 0 && !video.paused) {
        try {
          const predictions = (await model.detect(video)).filter((p) => p.score >= MIN_SCORE)
          if (runId !== runIdRef.current) return

          draw(predictions)

          const next = predictions.reduce(
            (acc, p) => ({ ...acc, [p.class]: (acc[p.class] || 0) + 1 }),
            {},
          )
          const signature = JSON.stringify(next)
          if (signature !== lastSignature) {
            lastSignature = signature
            setCounts(next)
          }

          frames += 1
          const now = performance.now()
          if (now - windowStart >= 1000) {
            setFps(Math.round((frames * 1000) / (now - windowStart)))
            frames = 0
            windowStart = now
          }
        } catch (detectError) {
          setError({ message: detectError?.message || 'Object detection stopped unexpectedly.' })
          setStatus('error')
          return
        }
      }
      loopRef.current = setTimeout(tick, DETECT_INTERVAL_MS)
    }

    tick()
  }

  // ---- Sources (camera / recorded video) -------------------------------
  const begin = async (attach) => {
    stop()
    setError(null)
    setStatus('starting')
    try {
      const [model] = await Promise.all([loadModel(), attach()])
      const video = videoRef.current

      await video.play()
      setStatus('live')
      runDetection(model)
    } catch (startError) {
      stop()
      setError({ message: startError?.message || 'Could not start object detection.' })
      setStatus('error')
    }
  }

  const startCamera = (selectedId = deviceId) =>
    begin(async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          window.isSecureContext
            ? 'This browser does not support camera access.'
            : cameraErrorMessage(),
        )
      }

      const video = {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        ...(selectedId
          ? { deviceId: { exact: selectedId } }
          : { facingMode: { ideal: 'environment' } }),
      }

      let stream
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video, audio: false })
      } catch (mediaError) {
        throw new Error(cameraErrorMessage(mediaError), { cause: mediaError })
      }

      streamRef.current = stream
      videoRef.current.srcObject = stream

      // Labels are only available once permission is granted.
      const all = await navigator.mediaDevices.enumerateDevices()
      setDevices(all.filter((d) => d.kind === 'videoinput'))
    })

  const loadFile = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    begin(async () => {
      if (!file.type.startsWith('video/')) {
        throw new Error('Please choose a video file (for example a dash-cam recording).')
      }

      fileUrlRef.current = URL.createObjectURL(file)
      const video = videoRef.current
      video.src = fileUrlRef.current
      video.loop = true
    })
  }

  // ---- Derived values --------------------------------------------------
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])
  const vulnerableAhead = entries
    .filter(([name]) => VULNERABLE.has(name))
    .reduce((sum, [, n]) => sum + n, 0)
  const live = status === 'live'

  // ---- Render ----------------------------------------------------------
  return (
    <div>
      {/* Video + detection overlay */}
      <div className="relative aspect-video w-full bg-black">
        <video
          ref={videoRef}
          muted
          playsInline
          className="absolute inset-0 h-full w-full object-contain"
          aria-label="Road camera view"
        />
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          aria-hidden="true"
        />

        {!live && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-3 text-center text-[11px] text-slate-400">
            {status === 'starting' ? (
              <>
                <LoaderCircle className="h-5 w-5 animate-spin text-sky-400" />
                <span>
                  {modelState === 'loading'
                    ? 'Loading the on-device detection model…'
                    : 'Starting the camera…'}
                </span>
              </>
            ) : (
              <>
                <CameraOff className="h-5 w-5 text-slate-500" />
                <span>Camera is off</span>
              </>
            )}
          </div>
        )}

        {live && (
          <div className="absolute top-1.5 left-1.5 flex flex-wrap items-center gap-1 text-[10px]">
            <span className="inline-flex items-center gap-1 rounded bg-red-600/90 px-1.5 py-0.5 font-semibold text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              LIVE
            </span>
            <span className="rounded bg-slate-900/80 px-1.5 py-0.5 font-mono text-slate-100">
              {fps} fps
            </span>
            {entries.map(([name, n]) => (
              <span
                key={name}
                className="rounded px-1.5 py-0.5 font-semibold text-slate-950"
                style={{ background: classColor(name) }}
              >
                {n} {name}
              </span>
            ))}
          </div>
        )}

        {live && vulnerableAhead > 0 && (
          <div
            role="status"
            className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/25 px-2 py-1 text-[11px] font-medium text-amber-100 backdrop-blur-sm"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            People or riders in view — slow down.
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5">
        {live ? (
          <button
            type="button"
            onClick={stop}
            className="inline-flex items-center gap-1 rounded border border-red-500/45 bg-red-500/15 px-2 py-1 text-[11px] font-semibold text-red-200"
          >
            <CameraOff className="h-3.5 w-3.5" />
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={() => startCamera()}
            disabled={status === 'starting'}
            className="inline-flex items-center gap-1 rounded bg-sky-500 px-2 py-1 text-[11px] font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
          >
            <Camera className="h-3.5 w-3.5" />
            Start camera
          </button>
        )}

        {devices.length > 1 && (
          <select
            value={deviceId}
            onChange={(event) => {
              setDeviceId(event.target.value)
              if (live) startCamera(event.target.value)
            }}
            aria-label="Choose camera"
            className="max-w-[140px] rounded border border-slate-700 bg-[#0D1320] px-1.5 py-1 text-[11px] text-slate-100 outline-none focus:border-sky-400"
          >
            <option value="">Default camera</option>
            {devices.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Camera ${i + 1}`}
              </option>
            ))}
          </select>
        )}

        <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400">
          <Upload className="h-3.5 w-3.5" />
          Dash-cam video
          <input type="file" accept="video/*" onChange={loadFile} className="sr-only" />
        </label>
      </div>

      <p className="flex items-center gap-1 px-2 pb-1.5 text-[10px] text-emerald-300/90">
        <ShieldCheck className="h-3 w-3 shrink-0" />
        Processed on this device · nothing is uploaded
      </p>

      {status === 'error' && error && (
        <div
          role="alert"
          className="mx-2 mb-2 flex gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 p-2 text-[11px] text-red-200"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
          <span>{error.message}</span>
        </div>
      )}
    </div>
  )
}
