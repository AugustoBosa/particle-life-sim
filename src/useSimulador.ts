import { useEffect, useReducer, useRef, useState, type RefObject } from 'react'
import { createState, randomMatrix, reduzir, step } from './physics.js'
import { createRenderer } from './render.js'
import { createGpuMotor, iniciarGpu } from './gpu/index.js'
import { PRESETS } from './presets.js'
import { encode, decode } from './share.js'
import { clamp1 } from './cores'
import { num } from './i18n'
import { PASSO_MS, criarRitmo } from './velocidade.js'
import { MAX_AUTO, MIN_AUTO, criarGuarda, estadoDenso, medirCapacidade, reduzido } from './capacidade.js'
import { menosMovimento } from './movimento.js'
import { capturarCpu } from './vetores.js'
import { criarInspecao, type Fonte, type Vetor } from './inspecao'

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
  colisao: boolean
  matrix: Float32Array
  empurrar: boolean // 3D: arrastar puxa/empurra em vez de girar (toque não tem Shift)
  pointer: Ponteiro | null
  velocidade: number // passos por segundo ÷ 60
  fracao: number // câmera lenta: quanto do próximo passo já passou (1 = desenha o estado atual)
  passos: number // total de passos dados
  auto: boolean // a quantidade se ajusta à máquina
}
type Ponteiro = { x: number; y: number; z: number; sinal: number; raio: number }
export type PresetNome = keyof typeof PRESETS
export const NOMES_PRESETS = Object.keys(PRESETS) as PresetNome[]

export const dims: 2 | 3 = new URLSearchParams(location.search).has('3d') ? 3 : 2
// preferência do botão "Usar GPU"; sem escolha, usa a placa quando o navegador deixa
const CHAVE_GPU = 'particle-life.gpu'
function gpuSalva() {
  try {
    return localStorage.getItem(CHAVE_GPU) !== '0'
  } catch {
    return true
  }
}

const RAIO_PADRAO = dims === 3 ? 0.1 : 0.05
const RAIO_PONTEIRO = dims === 3 ? 0.18 : 0.1
// limite de partículas por motor: CPU (physics.js) e GPU (gpu/), ver docs/brainstorm.md › Física
export const MAX_CPU = 10_000
export const MAX_GPU = 1_000_000

// Motor = física + desenho. CPU: physics.js + Three.js/WebGL. GPU: gpu/ (WebGPU, posições ficam na GPU).
type Motor = Fonte & {
  ms: number // tempo do último quadro, por passo
  reset(p: Params, estado?: ReturnType<typeof createState>): void
  reduzir(n: number): void // tira as últimas partículas, sem reiniciar
  esperar(): Promise<unknown>
  // false = quadro pulado (GPU ocupada); `forcar` desenha mesmo assim (captura de imagem)
  frame(p: Params, passos: number, forcar?: boolean): boolean | void
  passo(p: Params): void
  paraMundo(x: number, y: number): { x: number; y: number; z: number; vx: number; vy: number }
  interagir(p: (Ponteiro & { vx: number; vy: number }) | null): void
  resetCamera(): void
  dispose(): void
}

function motorCpu(canvas: HTMLCanvasElement): Motor {
  const renderer = createRenderer(canvas, dims)
  let estado = createState(1, 1, dims)
  let ms = 0
  return {
    get ms() { return ms },
    reset: (p, e) => { estado = e ?? createState(p.count, p.colors, dims) },
    reduzir: (n) => reduzir(estado, n),
    esperar: () => new Promise((r) => setTimeout(r)), // devolve a vez ao navegador: desenhos em fila travam a tela
    frame(p, passos) {
      const t0 = performance.now()
      for (let k = 0; k < passos; k++) step(estado, p)
      renderer.draw(estado, p)
      if (passos) ms = (performance.now() - t0) / passos
    },
    passo: (p) => step(estado, p),
    cam: renderer.cam as unknown as Motor['cam'],
    capturar: async () => capturarCpu(estado),
    posicoes: async () => ({ pos: estado.pos, passo: dims }),
    paraMundo: renderer.paraMundo,
    interagir: renderer.interagir,
    resetCamera: renderer.resetCamera,
    dispose: renderer.dispose,
  }
}

function paramsIniciais(): Params {
  const p: Params = {
    count: MAX_AUTO, colors: 6, rMax: RAIO_PADRAO, frictionHalfLife: 0.04, forceFactor: 10, dt: 0.02,
    paused: menosMovimento(), subtract: false, trail: 0, glow: true, colisao: false, matrix: randomMatrix(6), empurrar: false, pointer: null,
    velocidade: 1, fracao: 1, passos: 0, auto: true,
  }
  // link compartilhado (#/sim?c=… ou o antigo #c=…) tem prioridade sobre a matriz aleatória
  return Object.assign(p, decode(location.hash) ?? {})
}

// quantas partículas esta máquina aguenta; medida uma vez por visita (2D ↔ 3D recarrega a página)
async function capacidadeDaMaquina(m: Motor, p: Params, gpu: boolean) {
  const chave = `particle-life.capacidade.${dims}.${gpu ? 'gpu' : 'cpu'}`
  let salva = 0
  try {
    salva = Number(sessionStorage.getItem(chave))
  } catch {
    /* sem storage: mede de novo a cada abertura */
  }
  const salvar = (n: number) => {
    try {
      sessionStorage.setItem(chave, String(n))
    } catch {
      /* idem */
    }
  }
  if (!(salva >= MIN_AUTO)) {
    const teste: Params = { ...p, rMax: RAIO_PADRAO, colisao: false, pointer: null, fracao: 1 }
    salva = await medirCapacidade(async (n: number, novo: boolean) => {
      teste.count = n
      if (novo) m.reset(teste, estadoDenso(n, p.colors, dims, teste.rMax))
      const t0 = performance.now()
      m.frame(teste, 1, true)
      await m.esperar()
      return gpu ? performance.now() - t0 : m.ms // na CPU, a espera não entra na conta
    }, gpu ? 10_000 : 2_000, gpu ? MAX_GPU : MAX_CPU)
    salvar(salva)
  }
  return { valor: salva, salvar }
}

// Simulação principal (2D ou 3D) presa a um <canvas>; física e desenho na GPU (WebGPU) ou na CPU, conforme `usarGpu`.
// Trocar de motor exige um <canvas> novo (o contexto não muda de tipo): a tela usa `usarGpu` como key.
// `params` é mutável e lido a cada passo; toda ação chama `atualizar()` para a UI redesenhar.
// `fpsEl`: elemento cujo texto mostra os frames/s (escrito direto, sem re-render a cada frame).
// `mira`: elemento que marca o cursor do teclado sobre o canvas.
export function useSimulador(canvas: RefObject<HTMLCanvasElement | null>, fpsEl: RefObject<HTMLElement | null>, mira: RefObject<HTMLElement | null>) {
  const params = useRef<Params>(null as unknown as Params)
  if (!params.current) params.current = paramsIniciais()
  const motor = useRef<Motor | null>(null)
  const inspRef = useRef<ReturnType<typeof criarInspecao>>(null)
  if (!inspRef.current) inspRef.current = criarInspecao(dims)
  const insp = inspRef.current
  const ritmo = useRef<ReturnType<typeof criarRitmo>>(null)
  if (!ritmo.current) ritmo.current = criarRitmo()
  const aoPuxar = useRef<(sinal: number) => void>(() => {}) // teclado: 1 puxa, −1 empurra, 0 parou
  const [usarGpu, setUsarGpu] = useState(gpuSalva)
  const [gpu, setGpu] = useState<boolean | null>(null) // motor em uso; null: ainda decidindo
  const placa = useRef('') // fabricante da placa em uso
  // capacidade medida; teto: o que o ajuste automático nunca passa (um link pede a quantidade dele)
  const cap = useRef<{ valor: number; salvar(n: number): void; teto: number }>(null)
  const [versao, atualizar] = useReducer((n: number) => n + 1, 0)

  useEffect(() => {
    const p = params.current
    const cv = canvas.current!
    let cancelado = false, raf = 0

    let last = performance.now()
    let frames = 0, desde = last, passosDesde = 0, atrasado = 0, velAntes = p.velocidade
    const frame = (now: number) => {
      const { passos, fracao } = ritmo.current!.quadro(now - last, p.velocidade, p.paused)
      last = now
      p.fracao = fracao
      // GPU mais lenta que a tela: quadro pulado não conta no FPS nem gasta os passos acumulados
      if (motor.current!.frame(p, passos) !== false) {
        frames++
        p.passos += passos
        passosDesde += passos
        ritmo.current!.feito(passos, p.velocidade)
      }
      insp.quadro(motor.current!, p)
      // ficou pesado (partículas amontoadas, bateria fraca…): segue com menos, sem reiniciar. Com uma seleção, espera.
      if (passos && pesou(motor.current!.ms) && p.auto && !insp.temSelecao && p.count > MIN_AUTO) {
        p.count = cap.current!.valor = reduzido(p.count)
        cap.current!.salvar(p.count)
        motor.current!.reduzir(p.count)
        atualizar()
      }
      if (now - desde >= 500) {
        // a máquina não alcança a velocidade escolhida: mostra a real (depois de 1 s, para não piscar)
        const real = (passosDesde * PASSO_MS) / (now - desde)
        atrasado = !p.paused && p.velocidade === velAntes && (passosDesde + 1) * PASSO_MS < 0.9 * p.velocidade * (now - desde) ? atrasado + 1 : 0
        velAntes = p.velocidade
        if (fpsEl.current) fpsEl.current.textContent = `${Math.round((frames * 1000) / (now - desde))} FPS${atrasado > 1 ? ` · ${num(real, 1)}x` : ''}`
        frames = passosDesde = 0
        desde = now
      }
      raf = requestAnimationFrame(frame)
    }

    const pesou = criarGuarda()
    ;(usarGpu ? iniciarGpu() : Promise.resolve(null)).then(async (device) => {
      if (cancelado) return device?.destroy()
      // o canvas só aceita um tipo de contexto: o motor é escolhido uma vez, antes de desenhar
      const m = device ? (createGpuMotor(device, cv, dims) as unknown as Motor) : motorCpu(cv)
      cv.style.visibility = 'hidden' // o teste desenha amontoados de partículas
      const medida = await capacidadeDaMaquina(m, p, !!device)
      cv.style.visibility = ''
      if (cancelado) return m.dispose()
      // a placa caiu (driver, memória): segue no processador em vez de congelar
      device?.lost.then(() => { if (!cancelado) setUsarGpu(false) })
      placa.current = device?.adapterInfo?.vendor ?? ''
      cap.current = { ...medida, teto: cap.current?.teto ?? p.count }
      p.count = p.auto ? Math.min(cap.current.teto, medida.valor) : Math.min(p.count, device ? MAX_GPU : MAX_CPU)
      motor.current = m
      m.reset(p)
      // em dev: acesso ao motor pelo console (verificação GPU × CPU, medições)
      if (import.meta.env.DEV) Object.assign(window, { __sim: { motor: motor.current, params: p } })
      setGpu(!!device)
      raf = requestAnimationFrame(frame)
    })

    // puxar/empurrar: 2D sempre; 3D com Shift ou com o modo "Empurrar" (toque).
    // Botão esquerdo puxa, direito empurra; "Toque inverte" troca os dois.
    let ativo = -1, sinal = 1
    const mover = (e: { clientX: number; clientY: number }) => {
      const w = motor.current!.paraMundo(e.clientX, e.clientY) // x,y,z no toro; vx,vy onde desenhar o indicador
      p.pointer = { x: w.x, y: w.y, z: w.z, sinal, raio: RAIO_PONTEIRO }
      motor.current!.interagir({ ...w, sinal, raio: RAIO_PONTEIRO })
    }
    // modo Inspecionar: clique escolhe a partícula; em "Área", arrastar a partir do centro define o raio
    let toque: { id: number; x: number; y: number; centro: Vetor | null } | null = null
    const achar = async (x: number, y: number) => {
      const m = motor.current!, { pos, passo } = await m.posicoes()
      const id = m === motor.current ? m.cam.escolher(x, y, pos, passo) : -1
      return id < 0 ? null : { id, pos: [pos[id * passo], pos[id * passo + 1], dims === 3 ? pos[id * passo + 2] : 0] as Vetor }
    }
    const inspDescer = (e: PointerEvent) => {
      if (toque || e.button !== 0) return
      // 3D com área já marcada: arrastar gira a câmera (limpar a seleção para marcar outra)
      if (dims === 3 && insp.tipo === 'area' && insp.temSelecao) return
      const t = (toque = { id: e.pointerId, x: e.clientX, y: e.clientY, centro: null as Vetor | null })
      if (insp.tipo === 'particula') return
      cv.setPointerCapture(e.pointerId)
      const cam = motor.current!.cam
      cam.travar(true)
      if (dims === 2) {
        const w = motor.current!.paraMundo(e.clientX, e.clientY)
        t.centro = [w.x, w.y, 0]
      } else achar(e.clientX, e.clientY).then((a) => { if (a) t.centro = a.pos })
    }
    const inspMover = (e: PointerEvent) => {
      if (e.pointerId !== toque?.id || insp.tipo === 'particula' || !toque.centro) return
      const px = Math.hypot(e.clientX - toque.x, e.clientY - toque.y)
      if (px > 4) insp.selecionarArea(toque.centro, Math.min(0.5, px / motor.current!.cam.escala(toque.centro)))
    }
    const inspSubir = (e: PointerEvent) => {
      const t = toque
      if (e.pointerId !== t?.id) return
      toque = null
      motor.current?.cam.travar(false)
      if (e.type === 'pointercancel' || insp.tipo === 'area' || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 5) return
      achar(e.clientX, e.clientY).then((a) => { if (a && insp.ativo) insp.selecionar(a.id) })
    }

    const descer = (e: PointerEvent) => {
      // com Shift dá para puxar também durante a inspeção (e ver a força do mouse)
      if (motor.current && insp.ativo && !e.shiftKey) return inspDescer(e)
      if (!motor.current || ativo !== -1 || (dims === 3 && !e.shiftKey && !p.empurrar)) return
      ativo = e.pointerId
      sinal = (e.button === 2 ? -1 : 1) * (p.subtract ? -1 : 1)
      cv.setPointerCapture(e.pointerId)
      mover(e)
    }
    const arrastar = (e: PointerEvent) => {
      inspMover(e)
      if (e.pointerId === ativo) mover(e)
    }
    const subir = (e: PointerEvent) => {
      inspSubir(e)
      if (e.pointerId === ativo) soltar()
    }
    const soltar = () => {
      ativo = -1
      p.pointer = null
      motor.current?.interagir(null)
    }
    const semMenu = (e: Event) => e.preventDefault()

    // Teclado, com o foco no mapa: setas movem a mira, Enter puxa (Shift+Enter empurra) ou, no modo Inspecionar, seleciona.
    // 3D: Shift+setas giram a câmera (OrbitControls), + e − aproximam.
    const TECLADO = -2 // valor de `ativo` enquanto o teclado puxa
    const alvo = { clientX: -1, clientY: 0 }
    let area: { centro: Vetor; raio: number } | null = null
    const apontar = (dx: number, dy: number) => {
      alvo.clientX = Math.max(0, Math.min(cv.clientWidth, alvo.clientX + dx))
      alvo.clientY = Math.max(0, Math.min(cv.clientHeight, alvo.clientY + dy))
      if (mira.current) mira.current.style.transform = `translate(${alvo.clientX}px, ${alvo.clientY}px)`
      if (ativo === TECLADO) mover(alvo)
    }
    const focar = () => {
      if (alvo.clientX >= 0) return apontar(0, 0)
      // começa no meio da parte livre do mapa, à esquerda do painel
      const r = document.querySelector('.sim-painel')?.getBoundingClientRect(), w = cv.clientWidth
      apontar((r && r.left > w / 2 ? r.left : w) / 2 + 1, cv.clientHeight / 2)
    }
    const pararTeclado = () => {
      if (ativo !== TECLADO) return
      soltar()
      aoPuxar.current(0)
    }
    const confirmar = async (empurra: boolean) => {
      if (!insp.ativo) {
        const novo = (empurra ? -1 : 1) * (p.subtract ? -1 : 1)
        if (ativo === TECLADO && sinal === novo) return pararTeclado()
        if (ativo >= 0) return // o mouse já está puxando
        ativo = TECLADO
        sinal = novo
        mover(alvo)
        return aoPuxar.current(sinal)
      }
      const w = motor.current!.paraMundo(alvo.clientX, alvo.clientY)
      const achado = dims === 3 || insp.tipo === 'particula' ? await achar(alvo.clientX, alvo.clientY) : null
      if (!insp.ativo) return
      if (insp.tipo === 'particula') {
        if (achado) insp.selecionar(achado.id)
      } else if (dims === 2 || achado) {
        area = { centro: achado?.pos ?? [w.x, w.y, 0], raio: area?.raio ?? 0.1 }
        insp.selecionarArea(area.centro, area.raio)
      }
    }
    const teclar = (e: KeyboardEvent) => {
      if (!motor.current || e.ctrlKey || e.metaKey || e.altKey) return
      const seta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      const zoom = { '+': 1, '=': 1, '-': -1, '−': -1 }[e.key]
      if (seta) {
        e.preventDefault()
        if (dims === 3 && e.shiftKey) {
          if (ativo === -1) {
            motor.current.cam.travar(true) // para o giro automático
            motor.current.cam.travar(false)
          }
          return
        }
        e.stopImmediatePropagation() // sem Shift, o OrbitControls moveria o centro da câmera
        const passo = e.shiftKey ? 4 : 20
        apontar(seta[0] * passo, seta[1] * passo)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (!e.repeat) confirmar(e.shiftKey)
      } else if (e.key === 'Escape' && ativo === TECLADO) {
        e.stopPropagation() // só para de puxar; não sai do modo Inspecionar
        pararTeclado()
      } else if (zoom && insp.ativo && insp.tipo === 'area') {
        if (!area || !insp.temSelecao) return
        area.raio = Math.max(0.01, Math.min(0.5, area.raio + zoom * 0.01))
        insp.selecionarArea(area.centro, area.raio)
      } else if (zoom) motor.current.cam.aproximar(zoom > 0 ? 0.9 : 1.1)
    }
    // clicar no mapa não põe o foco do teclado nele: as setas do teclado seguem como atalho de Passo
    const semFoco = (e: MouseEvent) => {
      e.preventDefault()
      if (document.activeElement !== cv) (document.activeElement as HTMLElement | null)?.blur()
    }
    cv.addEventListener('mousedown', semFoco)
    cv.addEventListener('focus', focar)
    cv.addEventListener('blur', pararTeclado)
    cv.addEventListener('keydown', teclar)
    // captura: roda antes do pointerdown do OrbitControls, que então vê controls.enabled = false
    cv.addEventListener('pointerdown', descer, { capture: true })
    cv.addEventListener('pointermove', arrastar)
    cv.addEventListener('pointerup', subir)
    cv.addEventListener('pointercancel', subir)
    cv.addEventListener('contextmenu', semMenu)
    return () => {
      cancelado = true
      cancelAnimationFrame(raf)
      cv.removeEventListener('mousedown', semFoco)
      cv.removeEventListener('focus', focar)
      cv.removeEventListener('blur', pararTeclado)
      cv.removeEventListener('keydown', teclar)
      cv.removeEventListener('pointerdown', descer, { capture: true })
      cv.removeEventListener('pointermove', arrastar)
      cv.removeEventListener('pointerup', subir)
      cv.removeEventListener('pointercancel', subir)
      cv.removeEventListener('contextmenu', semMenu)
      p.pointer = null
      motor.current?.dispose()
      motor.current = null
      insp.limpar() // as partículas do próximo motor são outras
      setGpu(null)
    }
  }, [canvas, fpsEl, mira, insp, usarGpu])

  const p = params.current
  const acoes = {
    reset() {
      if (p.matrix.length !== p.colors ** 2) p.matrix = randomMatrix(p.colors)
      motor.current?.reset(p)
      insp.limpar() // as partículas são outras
      atualizar()
    },
    inspecionar(sim: boolean) {
      insp.ativo = sim
      if (!sim) insp.limpar()
      atualizar()
    },
    randomize() {
      p.matrix = randomMatrix(p.colors)
      atualizar()
    },
    preset(nome: PresetNome, matriz?: Float32Array) {
      p.matrix = matriz ? Float32Array.from(matriz) : PRESETS[nome](p.colors)
      acoes.reset()
    },
    // muda um parâmetro; quantidade e cores reiniciam as posições (cores também sorteia matriz)
    definir<K extends keyof Params>(k: K, v: Params[K]) {
      p[k] = v
      if (k === 'count') p.auto = false // escolha da pessoa vale mais que o ajuste automático
      if (k === 'colors') p.matrix = randomMatrix(p.colors)
      if (k === 'count' || k === 'colors') acoes.reset()
      else atualizar()
    },
    usarGpu(sim: boolean) {
      setUsarGpu(sim)
      try {
        localStorage.setItem(CHAVE_GPU, sim ? '1' : '0')
      } catch {
        /* sem storage: vale só até recarregar */
      }
    },
    automatico(sim: boolean) {
      p.auto = sim
      const c = cap.current
      const n = c ? Math.min(c.teto, c.valor) : p.count
      if (!sim || n === p.count) return atualizar()
      p.count = n
      acoes.reset()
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
    resetarCamera: () => motor.current?.resetCamera(),
    alternarPausa() {
      p.paused = !p.paused
      atualizar()
    },
    passo() {
      p.paused = true
      motor.current?.passo(p)
      p.passos++
      ritmo.current!.completar()
      atualizar()
    },
    // baixa o quadro atual como PNG: desenha e lê o canvas na mesma tarefa
    // (WebGL usa preserveDrawingBuffer; WebGPU ainda não apresentou o quadro)
    captura() {
      motor.current?.frame(p, 0, true)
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

  return { params: p, acoes, versao, gpu, usarGpu, placa: placa.current, capacidade: cap.current?.valor ?? Infinity, insp, aoPuxar }
}
