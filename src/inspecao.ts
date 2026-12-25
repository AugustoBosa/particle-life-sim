import { daltonico, paleta, FUNDO, ACENTO, ATRAI, REPELE } from './cores'
import { lerObjeto, salvar } from './guardado'
import { analisar, modulo } from './vetores.js'
import type { Params } from './useSimulador'

// Modo Inspecionar: guarda a seleção, pede capturas ao motor e desenha os vetores em dois canvas 2D
// (sobre o mapa e na lupa). Não toca nos renderizadores da simulação.

export type Vetor = [number, number, number]
type Selecao = { ids: number[] } | { centro: Vetor; raio: number }
type Alvo = {
  id: number; cor: number; pos: Vetor; vel: Vetor; vizinhas: { d: Vetor; f: Vetor; cor: number; atrai: boolean }[]
  porCor: Vetor[]; perto: Vetor; regras: Vetor; atrito: Vetor; ponteiro: Vetor; contato: Vetor; resultante: Vetor
}
type Captura = { n: number; dims: number; pos: Float32Array; vel: Float32Array; cor: Uint8Array }
type Analise = { alvos: Alvo[]; centro: Vetor; media: Vetor; rMax: number; captura: Captura }
export type Camera = {
  tiles(): [number, number][]
  paraTela(p: number[]): [number, number] | null
  eixos(): [Vetor, Vetor]
  escala(p: number[]): number
  escolher(x: number, y: number, pos: Float32Array, passo: number): number
  travar(sim: boolean): void
  aproximar(f: number): void
}
export type Fonte = {
  cam: Camera
  capturar(p: Params, sel: Selecao): Promise<object | null>
  posicoes(): Promise<{ pos: Float32Array; passo: number }>
}

export const corVetor = () => ({
  resultante: '#FFFFFF', perto: REPELE,
  ...(daltonico
    ? { regras: '#8804F4', atrito: '#7C8965', ponteiro: '#39697C', contato: '#AA5400', velocidade: '#A9C595' }
    : { regras: ACENTO, atrito: '#8B949E', ponteiro: '#22D3EE', contato: '#FB923C', velocidade: '#60A5FA' }),
})
const PADRAO = {
  resultante: true, vizinhas: true, vizinhasArea: false, media: true, alcance: true, ligacoes: false, porCor: false, perto: false, regras: false,
  atrito: false, ponteiro: false, contato: false, velocidade: false, mapa: true,
}
export type Camada = keyof typeof PADRAO
export type Leitura = { estado: 'vazio' | 'cheia' | 'ok'; alvos: number; vizinhas: number; resultante: number; vez: number }

function camadasSalvas(): Record<Camada, boolean> {
  const c = { ...PADRAO }, v = lerObjeto('inspecao')
  for (const k of Object.keys(c) as Camada[]) if (typeof v[k] === 'boolean') c[k] = v[k]
  return c
}

// `lembrar`: lê e grava as camadas escolhidas (o Guia usa as padrões e não mexe nas do simulador)
export function criarInspecao(dims: 2 | 3, lembrar = true) {
  const camadas = lembrar ? camadasSalvas() : { ...PADRAO }
  let area: { centro: Vetor; raio: number } | null = null
  let ids: number[] | null = null
  let analise: Analise | null = null, cheia = false
  let passoDaAnalise = 0, atraso = 0 // câmera lenta: o mapa mostra posições entre dois passos, e as marcas acompanham
  const visto = (t: Alvo) => t.pos.map((v, d) => v - t.vel[d] * atraso) as Vetor
  let versao = 0 // muda a cada seleção: captura antiga que chega depois é descartada
  let pendente = false, livreEm = 0, lidoEm = 0, escaladoEm = 0
  const escalas = { forca: 0, vizinha: 0, velocidade: 0 }

  const insp = {
    ativo: false,
    tipo: 'particula' as 'particula' | 'area',
    segue: false,
    camadas,
    mapa: null as HTMLCanvasElement | null,
    lupa: null as HTMLCanvasElement | null,
    aoLer: null as ((l: Leitura) => void) | null,
    get temSelecao() { return !!(ids || area) },
    get raio() { return area?.raio },
    limpar() {
      ids = area = analise = null
      cheia = false
      versao++
      lidoEm = 0
      escalas.forca = escalas.vizinha = escalas.velocidade = 0
    },
    selecionar(id: number) { insp.limpar(); ids = [id] },
    selecionarArea(centro: Vetor, raio: number) { insp.limpar(); area = { centro, raio } },
    mudarRaio(delta: number) {
      if (area) insp.selecionarArea(area.centro, Math.max(0.01, Math.min(0.5, area.raio + delta)))
    },
    seguir(sim: boolean) {
      insp.segue = sim
      if (area) { ids = null; versao++ } // a próxima captura da área define quem seguir
    },
    alternar(k: Camada) {
      camadas[k] = !camadas[k]
      if (lembrar) salvar('inspecao', JSON.stringify(camadas))
    },
    // a cada quadro: desenha a última análise e pede a próxima quando a anterior terminou
    quadro(fonte: Fonte, p: Params) {
      const agora = performance.now()
      if (insp.ativo && insp.temSelecao && !pendente && agora >= livreEm) {
        const v = versao, passo = p.passos, sel: Selecao = ids ? { ids } : area!
        pendente = true
        fonte.capturar(p, sel).then((c) => {
          pendente = false
          if (!c || v !== versao) return
          const t = performance.now()
          analise = analisar(c, sel, p) as Analise | null
          cheia = !analise
          passoDaAnalise = passo
          // área grande: a análise ocupa no máximo ~1/4 do tempo
          livreEm = performance.now() + 3 * (performance.now() - t)
          if (insp.segue && area && !ids && analise?.alvos.length) ids = analise.alvos.map((a) => a.id)
        }, () => { pendente = false })
      }
      atraso = p.velocidade < 1 ? p.dt * (1 - p.fracao - (p.passos - passoDaAnalise)) : 0
      desenharMapa(fonte.cam)
      desenharLupa(fonte.cam)
      if (agora - lidoEm > 200) {
        lidoEm = agora
        const n = analise?.alvos.length ?? 0
        insp.aoLer?.({
          estado: cheia ? 'cheia' : insp.temSelecao ? 'ok' : 'vazio', alvos: n,
          vizinhas: n ? Math.round(analise!.alvos.reduce((s, a) => s + a.vizinhas.length, 0) / n) : 0,
          resultante: analise ? modulo(analise.media) : 0, vez: versao,
        })
      }
    },
  }

  function preparar(cv: HTMLCanvasElement) {
    const d = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
      cv.width = Math.round(w * d)
      cv.height = Math.round(h * d)
    }
    const ctx = cv.getContext('2d')!
    ctx.setTransform(d, 0, 0, d, 0, 0)
    ctx.clearRect(0, 0, w, h)
    return { ctx, w, h }
  }

  function seta(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, cor: string, grossa: number) {
    const L = Math.hypot(dx, dy)
    if (L < 1) return
    const ux = dx / L, uy = dy / L, b = Math.min(L * 0.6, 4 + grossa * 2.5), xf = x + dx, yf = y + dy
    ctx.strokeStyle = ctx.fillStyle = cor
    ctx.lineWidth = grossa
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(xf - ux * b * 0.8, yf - uy * b * 0.8)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(xf, yf)
    ctx.lineTo(xf - ux * b - uy * b * 0.45, yf - uy * b + ux * b * 0.45)
    ctx.lineTo(xf - ux * b + uy * b * 0.45, yf - uy * b - ux * b * 0.45)
    ctx.fill()
  }

  const comVizinhas = () => (insp.tipo === 'area' ? camadas.vizinhasArea : camadas.vizinhas)

  // Escala das setas: a maior visível mede ~1 alcance. Forças somadas dividem a mesma escala; a força de cada
  // vizinha (centenas de vezes menor) e a velocidade têm escala própria. Encolhe devagar, para não piscar.
  function ajustarEscalas(a: Analise) {
    const max = { forca: 0, vizinha: 0, velocidade: 0 }
    for (const t of a.alvos) {
      const f = [t.resultante, ...(camadas.porCor ? t.porCor : []), ...(['perto', 'regras', 'atrito', 'ponteiro', 'contato'] as const).filter((k) => camadas[k]).map((k) => t[k])]
      for (const v of f) max.forca = Math.max(max.forca, modulo(v))
      max.velocidade = Math.max(max.velocidade, modulo(t.vel))
      if (comVizinhas()) for (const v of t.vizinhas) max.vizinha = Math.max(max.vizinha, modulo(v.f))
    }
    const agora = performance.now(), queda = Math.exp((escaladoEm - agora) / 700)
    escaladoEm = agora
    for (const k of ['forca', 'vizinha', 'velocidade'] as const) escalas[k] = Math.max(max[k], escalas[k] * queda)
  }

  // px: posição do mundo → tela; alcance: rMax em pixels
  function pintar(ctx: CanvasRenderingContext2D, cam: Camera, a: Analise, px: (p: Vetor) => [number, number] | null, alcance: number, comp: number, grossa: number) {
    const [dir, cima] = cam.eixos()
    const proj = (v: Vetor): [number, number] => [v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2], -(v[0] * cima[0] + v[1] * cima[1] + v[2] * cima[2])]
    const vetor = (x: number, y: number, v: Vetor, escala: number, cor: string, g: number) => {
      if (!escala) return
      const [dx, dy] = proj(v), k = comp / escala
      seta(ctx, x, y, dx * k, dy * k, cor, g)
    }
    const onde = a.alvos.map((t) => px(visto(t)))
    a.alvos.forEach((t, i) => {
      const o = onde[i]
      if (!o) return
      const [x, y] = o
      if (camadas.alcance) {
        ctx.strokeStyle = 'rgba(230,237,243,.35)'
        ctx.globalAlpha = a.alvos.length > 1 ? Math.max(0.12, 1 / Math.sqrt(a.alvos.length)) : 1
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(x, y, alcance, 0, 6.2832)
        ctx.stroke()
      }
      // com muitas vizinhas, cada linha fica mais transparente
      ctx.globalAlpha = Math.max(0.15, Math.min(0.8, 12 / Math.sqrt(1 + t.vizinhas.length * a.alvos.length)))
      if (camadas.ligacoes) {
        ctx.lineWidth = 1
        for (const v of t.vizinhas) {
          const [dx, dy] = proj(v.d), k = alcance / a.rMax
          ctx.strokeStyle = v.atrai ? ATRAI : REPELE
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(x + dx * k, y + dy * k)
          ctx.stroke()
        }
      }
      if (comVizinhas()) for (const v of t.vizinhas) vetor(x, y, v.f, escalas.vizinha, v.atrai ? ATRAI : REPELE, grossa * 0.5)
      ctx.globalAlpha = 1
      if (camadas.porCor) t.porCor.forEach((v, c) => vetor(x, y, v, escalas.forca, paleta(t.porCor.length)[c], grossa * 0.8))
      for (const k of ['perto', 'regras', 'atrito', 'ponteiro', 'contato'] as const)
        if (camadas[k]) vetor(x, y, t[k], escalas.forca, corVetor()[k], grossa * 0.8)
      if (camadas.velocidade) {
        ctx.setLineDash([4, 3])
        vetor(x, y, t.vel, escalas.velocidade, corVetor().velocidade, grossa * 0.8)
        ctx.setLineDash([])
      }
    })
    // por cima de tudo: os alvos e as resultantes
    a.alvos.forEach((t, i) => {
      const o = onde[i]
      if (!o) return
      ctx.fillStyle = paleta(t.porCor.length)[t.cor]
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(o[0], o[1], grossa + 1.5, 0, 6.2832)
      ctx.fill()
      ctx.stroke()
      if (camadas.resultante) vetor(o[0], o[1], t.resultante, escalas.forca, corVetor().resultante, a.alvos.length > 1 ? grossa * 0.8 : grossa * 1.4)
    })
    if (insp.tipo === 'area' && camadas.media && a.alvos.length) {
      const o = px(a.centro)
      if (o) vetor(o[0], o[1], a.media, escalas.forca, ACENTO, grossa * 2.4)
    }
  }

  function desenharMapa(cam: Camera) {
    if (!insp.mapa) return
    const { ctx } = preparar(insp.mapa)
    if (!insp.ativo) return
    const copias = cam.tiles()
    if (area && !ids) {
      for (const [ox, oy] of copias) {
        const o = cam.paraTela([area.centro[0] + ox, area.centro[1] + oy, area.centro[2]])
        if (!o) continue
        ctx.strokeStyle = cheia ? REPELE : ACENTO
        ctx.lineWidth = 2
        ctx.setLineDash([6, 4])
        ctx.beginPath()
        ctx.arc(o[0], o[1], area.raio * cam.escala(area.centro), 0, 6.2832)
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
    if (!analise) return
    ajustarEscalas(analise)
    if (!camadas.mapa) {
      // só a marca da seleção
      for (const [ox, oy] of copias) for (const t of analise.alvos) {
        const q = visto(t), o = cam.paraTela([q[0] + ox, q[1] + oy, q[2]])
        if (!o) continue
        ctx.strokeStyle = '#FFFFFF'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(o[0], o[1], 5, 0, 6.2832)
        ctx.stroke()
      }
      return
    }
    const alcance = analise.rMax * cam.escala(analise.centro)
    for (const [ox, oy] of copias) pintar(ctx, cam, analise, (q) => cam.paraTela([q[0] + ox, q[1] + oy, q[2]]), alcance, Math.max(44, Math.min(140, alcance)), 2)
  }

  function desenharLupa(cam: Camera) {
    if (!insp.lupa) return
    const { ctx, w, h } = preparar(insp.lupa)
    ctx.fillStyle = FUNDO
    ctx.fillRect(0, 0, w, h)
    if (!analise?.alvos.length) return
    const { alvos, captura: c, rMax } = analise
    // área fixa: a lupa não treme com a entrada e saída de partículas
    const centro = area && !ids ? area.centro : analise.centro
    const min = (d: number) => d - Math.round(d)
    const longe = area && !ids ? area.raio : Math.max(0, ...alvos.map((t) => Math.hypot(...t.pos.map((v, d) => min(v - centro[d])))))
    const meio = Math.min(0.5, longe + rMax * 1.1), k = Math.min(w, h) / 2 / meio
    const [dir, cima] = cam.eixos()
    const px = (p: ArrayLike<number>, i = 0, v?: ArrayLike<number>): [number, number] => {
      const em = (d: number) => min(p[i + d] - (v ? v[i + d] * atraso : 0) - centro[d]), x = em(0), y = em(1), z = em(2)
      return [w / 2 + (x * dir[0] + y * dir[1] + z * dir[2]) * k, h / 2 - (x * cima[0] + y * cima[1] + z * cima[2]) * k]
    }
    const cores = paleta(alvos[0].porCor.length)
    ctx.globalAlpha = 0.75
    for (let i = 0; i < c.n; i++) {
      if (dims === 3 && Math.abs(min(c.pos[i * 3 + 2] - centro[2])) > meio) continue
      const [x, y] = px(c.pos, i * 3, c.vel)
      if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue
      ctx.fillStyle = cores[c.cor[i]]
      ctx.beginPath()
      ctx.arc(x, y, 2.5, 0, 6.2832)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    pintar(ctx, cam, analise, (p) => px(p), rMax * k, Math.min(w, h) * (alvos.length > 1 ? 0.2 : 0.4), alvos.length > 1 ? 1.8 : 2.6)
  }

  return insp
}
export type Inspecao = ReturnType<typeof criarInspecao>
