import { useEffect, useReducer, useRef, type RefObject } from 'react'
import { createState, randomMatrix, step } from './physics.js'
import { createRenderer } from './render.js'
import { PRESETS } from './presets.js'
import { encode, decode } from './share.js'
import { clamp1 } from './cores'

export type Params = {
  count: number
  colors: number
  rMax: number
  frictionHalfLife: number
  forceFactor: number
  dt: number
  paused: boolean
  subtract: boolean
  trail: number
  glow: boolean
  matrix: Float32Array
  empurrar: boolean // 3D: arrastar puxa/empurra em vez de girar (toque não tem Shift)
  pointer: { x: number; y: number; z: number; sinal: number; raio: number } | null
}
export type PresetNome = keyof typeof PRESETS
export const NOMES_PRESETS = Object.keys(PRESETS) as PresetNome[]

export const dims: 2 | 3 = new URLSearchParams(location.search).has('3d') ? 3 : 2
const RAIO_PONTEIRO = dims === 3 ? 0.18 : 0.1

function paramsIniciais(): Params {
  const p: Params = {
    count: 5000, colors: 6, rMax: dims === 3 ? 0.1 : 0.05, frictionHalfLife: 0.04, forceFactor: 10, dt: 0.02,
    paused: false, subtract: false, trail: 0, glow: true, matrix: randomMatrix(6), empurrar: false, pointer: null,
  }
  // link compartilhado (#/sim?c=… ou o antigo #c=…) tem prioridade sobre a matriz aleatória
  return Object.assign(p, decode(location.hash) ?? {})
}

// Simulação principal (Three.js, 2D ou 3D) presa a um <canvas>.
// `params` é mutável e lido a cada passo; toda ação chama `atualizar()` para a UI redesenhar.
// `fpsEl`: elemento cujo texto mostra os frames/s (escrito direto, sem re-render a cada frame).
export function useSimulador(canvas: RefObject<HTMLCanvasElement | null>, fpsEl?: RefObject<HTMLElement | null>) {
  const params = useRef<Params>(null as unknown as Params)
  if (!params.current) params.current = paramsIniciais()
  const estado = useRef<ReturnType<typeof createState> | null>(null)
  const camera = useRef<() => void>(() => {})
  const [versao, atualizar] = useReducer((n: number) => n + 1, 0)

  useEffect(() => {
    const p = params.current
    estado.current = createState(p.count, p.colors, dims)
    const renderer = createRenderer(canvas.current!, dims)
    camera.current = () => renderer.resetCamera?.()
    // 60 passos/s em tempo real, no máximo 2 por frame (igual em telas de 60, 120 ou 144 Hz)
    const STEP_MS = 1000 / 60
    let last = performance.now(), acc = 0, raf = 0
    let frames = 0, desde = last
    const frame = (now: number) => {
      acc = Math.min(acc + now - last, 2 * STEP_MS)
      last = now
      frames++
      if (now - desde >= 500) {
        if (fpsEl?.current) fpsEl.current.textContent = String(Math.round((frames * 1000) / (now - desde)))
        frames = 0
        desde = now
      }
      if (!p.paused) for (; acc >= STEP_MS; acc -= STEP_MS) step(estado.current!, p)
      renderer.draw(estado.current!, p)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    // puxar/empurrar: 2D sempre; 3D com Shift ou com o modo "Empurrar" (toque).
    // Botão esquerdo puxa, direito empurra; "Toque inverte" troca os dois.
    const cv = canvas.current!
    let ativo = -1, sinal = 1
    const mover = (e: PointerEvent) => {
      const w = renderer.paraMundo(e.clientX, e.clientY) // x,y,z no toro; vx,vy onde desenhar o indicador
      p.pointer = { x: w.x, y: w.y, z: w.z, sinal, raio: RAIO_PONTEIRO }
      renderer.interagir({ ...w, sinal, raio: RAIO_PONTEIRO })
    }
    const descer = (e: PointerEvent) => {
      if (ativo !== -1 || (dims === 3 && !e.shiftKey && !p.empurrar)) return
      ativo = e.pointerId
      sinal = (e.button === 2 ? -1 : 1) * (p.subtract ? -1 : 1)
      cv.setPointerCapture(e.pointerId)
      mover(e)
    }
    const arrastar = (e: PointerEvent) => { if (e.pointerId === ativo) mover(e) }
    const subir = (e: PointerEvent) => {
      if (e.pointerId !== ativo) return
      ativo = -1
      p.pointer = null
      renderer.interagir(null)
    }
    const semMenu = (e: Event) => e.preventDefault()
    // captura: roda antes do pointerdown do OrbitControls, que então vê controls.enabled = false
    cv.addEventListener('pointerdown', descer, { capture: true })
    cv.addEventListener('pointermove', arrastar)
    cv.addEventListener('pointerup', subir)
    cv.addEventListener('pointercancel', subir)
    cv.addEventListener('contextmenu', semMenu)
    return () => {
      cancelAnimationFrame(raf)
      cv.removeEventListener('pointerdown', descer, { capture: true })
      cv.removeEventListener('pointermove', arrastar)
      cv.removeEventListener('pointerup', subir)
      cv.removeEventListener('pointercancel', subir)
      cv.removeEventListener('contextmenu', semMenu)
      p.pointer = null
      renderer.dispose()
    }
  }, [canvas, fpsEl])

  const p = params.current
  const acoes = {
    reset() {
      if (p.matrix.length !== p.colors ** 2) p.matrix = randomMatrix(p.colors)
      estado.current = createState(p.count, p.colors, dims)
      atualizar()
    },
    randomize() {
      p.matrix = randomMatrix(p.colors)
      atualizar()
    },
    preset(nome: PresetNome, semente?: number) {
      p.matrix = PRESETS[nome](p.colors, semente)
      acoes.reset()
    },
    // muda um parâmetro; quantidade e cores reiniciam as posições (cores também sorteia matriz)
    definir<K extends keyof Params>(k: K, v: Params[K]) {
      p[k] = v
      if (k === 'colors') p.matrix = randomMatrix(p.colors)
      if (k === 'count' || k === 'colors') acoes.reset()
      else atualizar()
    },
    // soma `delta` à regra i→j (limitada a −1..1)
    editar(i: number, j: number, delta: number) {
      const k = i * p.colors + j
      p.matrix[k] = clamp1(p.matrix[k] + delta)
      atualizar()
    },
    // valor exato da regra i→j
    fixar(i: number, j: number, v: number) {
      p.matrix[i * p.colors + j] = clamp1(v)
      atualizar()
    },
    resetarCamera: () => camera.current(),
    alternarPausa() {
      p.paused = !p.paused
      atualizar()
    },
    passo() {
      p.paused = true
      step(estado.current!, p)
      atualizar()
    },
    // baixa o quadro atual como PNG (o renderer usa preserveDrawingBuffer)
    captura() {
      canvas.current?.toBlob((b) => {
        if (!b) return
        const a = document.createElement('a')
        a.href = URL.createObjectURL(b)
        a.download = `particle-life-${dims}d.png`
        a.click()
        URL.revokeObjectURL(a.href)
      })
    },
    // grava a configuração na URL e tenta copiar; false se o navegador bloquear a cópia
    async compartilhar() {
      history.replaceState(null, '', '#/sim?' + encode(p))
      try {
        await navigator.clipboard.writeText(location.href)
        return true
      } catch {
        return false
      }
    },
  }

  return { params: p, acoes, versao }
}
