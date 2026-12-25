import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { tr } from '../i18n'
import type { Fonte, Inspecao, Vetor } from '../inspecao'
import type { Params } from '../useSimulador'
import { MiniSim, type MiniSimProps, type Sim2D } from './MiniSim'
import './MiniLab.css'

export const RAIO_AREA = 0.12
const RAIO_PUXAR = 0.15

// Mini-simulação que responde a mouse, toque e teclado (os mesmos comandos do simulador).
// Com `insp`: seleciona uma partícula ou uma área. Sem: puxa ou empurra (`empurra`).
type Props = MiniSimProps & { insp?: Inspecao; mapa?: RefObject<HTMLCanvasElement | null>; empurra?: boolean; dica: string }

export function MiniLab({ insp, mapa, empurra, dica, onSim, ...resto }: Props) {
  const sim = useRef<Sim2D | null>(null)
  const mira = useRef({ x: -1, y: 0 })
  const miraEl = useRef<HTMLDivElement>(null)
  const gesto = useRef<{ id: number; x: number; y: number } | null>(null) // id −1: teclado
  const sinal = useRef(1)
  const area = useRef<{ centro: Vetor; raio: number } | null>(null)
  const [dito, setDito] = useState('')

  const local = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  const puxar = (x: number, y: number) => sim.current!.interagir({ ...sim.current!.cam.paraMundo(x, y), sinal: sinal.current, raio: RAIO_PUXAR })
  const soltar = () => {
    if (gesto.current?.id === -1) setDito(tr('Parou', 'Stopped'))
    gesto.current = null
    sim.current?.interagir(null)
  }
  const marcar = (x: number, y: number, raio: number) => {
    const w = sim.current!.cam.paraMundo(x, y)
    area.current = { centro: [w.x, w.y, 0], raio }
    insp!.selecionarArea(area.current.centro, raio)
  }
  const selecionar = (x: number, y: number) => {
    if (insp!.tipo === 'area') return marcar(x, y, RAIO_AREA)
    const { pos, dims } = sim.current!.estado()
    insp!.selecionar(sim.current!.cam.escolher(x, y, pos, dims))
  }
  // trocar Puxar/Empurrar durante o gesto do teclado
  useEffect(() => {
    if (gesto.current) soltar()
  }, [empurra])

  const descer = (e: PointerEvent) => {
    if (gesto.current || (insp && e.button !== 0)) return
    const [x, y] = local(e)
    gesto.current = { id: e.pointerId, x, y }
    e.currentTarget.setPointerCapture(e.pointerId)
    if (insp) return
    sinal.current = (e.button === 2 ? -1 : 1) * (empurra ? -1 : 1)
    puxar(x, y)
  }
  const mover = (e: PointerEvent) => {
    const g = gesto.current
    if (e.pointerId !== g?.id) return
    const [x, y] = local(e)
    if (!insp) return puxar(x, y)
    const px = Math.hypot(x - g.x, y - g.y)
    if (insp.tipo === 'area' && px > 5) marcar(g.x, g.y, Math.min(0.4, px / sim.current!.cam.escala()))
  }
  const subir = (e: PointerEvent) => {
    const g = gesto.current
    if (e.pointerId !== g?.id) return
    const [x, y] = local(e)
    // rolar a página com o dedo cancela o gesto: não seleciona
    if (insp && e.type === 'pointerup' && Math.hypot(x - g.x, y - g.y) <= 5) selecionar(x, y)
    soltar()
  }

  const apontar = (dx: number, dy: number) => {
    const m = mira.current, el = miraEl.current!.parentElement!
    if (m.x < 0) Object.assign(m, { x: el.clientWidth / 2, y: el.clientHeight / 2 })
    m.x = Math.max(0, Math.min(el.clientWidth, m.x + dx))
    m.y = Math.max(0, Math.min(el.clientHeight, m.y + dy))
    miraEl.current!.style.transform = `translate(${m.x}px, ${m.y}px)`
    if (gesto.current?.id === -1) puxar(m.x, m.y)
  }
  const teclar = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const seta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    const zoom = { '+': 1, '=': 1, '-': -1 }[e.key]
    if (seta) {
      e.preventDefault()
      const passo = e.shiftKey ? 3 : 12
      apontar(seta[0] * passo, seta[1] * passo)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (e.repeat) return
      if (insp) return selecionar(mira.current.x, mira.current.y)
      const novo = (e.shiftKey ? -1 : 1) * (empurra ? -1 : 1)
      if (gesto.current && gesto.current.id !== -1) return
      if (gesto.current && sinal.current === novo) return soltar()
      gesto.current = { id: -1, x: 0, y: 0 }
      sinal.current = novo
      puxar(mira.current.x, mira.current.y)
      setDito(novo > 0 ? tr('Puxando', 'Pulling') : tr('Empurrando', 'Pushing'))
    } else if (e.key === 'Escape') {
      if (insp) insp.limpar()
      else if (gesto.current?.id === -1) soltar()
    } else if (zoom && insp?.tipo === 'area' && insp.temSelecao && area.current) {
      area.current.raio = Math.max(0.03, Math.min(0.4, area.current.raio + zoom * 0.01))
      insp.selecionarArea(area.current.centro, area.current.raio)
    }
  }

  return (
    <div className="mini-lab">
      <MiniSim
        {...resto}
        onSim={(s) => {
          sim.current = s
          if (insp) {
            s.params.fixo = true
            s.aoQuadro = () => insp.quadro(s as unknown as Fonte, s.params as unknown as Params)
          }
          onSim?.(s)
        }}
        canvas={{
          role: 'application',
          tabIndex: 0,
          'aria-description': dica,
          onPointerDown: descer,
          onPointerMove: mover,
          onPointerUp: subir,
          onPointerCancel: subir,
          onContextMenu: (e) => e.preventDefault(),
          onKeyDown: teclar,
          onFocus: () => apontar(0, 0),
          onBlur: () => gesto.current?.id === -1 && soltar(),
        }}
      />
      {mapa && <canvas ref={mapa} className="mini-lab-vetores" aria-hidden="true" />}
      <div ref={miraEl} className="mini-lab-mira" aria-hidden="true" />
      <p className="sr" role="status">
        {dito}
      </p>
    </div>
  )
}
