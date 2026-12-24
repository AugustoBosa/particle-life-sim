import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { ATRAI, REPELE, paleta } from '../cores'
import { num, tr } from '../i18n'
import { menosMovimento } from '../movimento.js'
import { BETA, force } from '../physics.js'
import { fmt } from './Fiacao'
import './ForcaDistancia.css'

// Zoom em duas partículas + gráfico da força × distância. Distância em raios de interação (r).
const RMAX = 1.15 // r máximo mostrado
const DURACAO = 6000 // ms por caso do roteiro
const PERIODO = 4000 // ms de uma aproximação + afastamento completos
const U = 200 // px por unidade de r no zoom
const P = (BETA * U) / 2 // raio desenhado: dois raios encostam em r = BETA
const CY = 130 // linha de centro das partículas (viewBox 400×260)
const Y0 = 196 // linha da seta

// gráfico: r → x (44..384), força → y (zero em 120, 90 px por unidade)
const X = (r: number) => 44 + (r / RMAX) * 340
const Y = (v: number) => 120 - v * 90

const distancia = (t: number) => (RMAX / 2) * (1 - Math.cos((2 * Math.PI * t) / PERIODO))

const curvaPath = (a: number) => {
  let d = ''
  for (let i = 0; i <= 115; i++) {
    const r = (i * RMAX) / 115
    d += `${i ? 'L' : 'M'}${X(r).toFixed(1)},${Y(force(r, a)).toFixed(1)}`
  }
  return d
}

const casos = () => [
  {
    k: [1, 2] as const,
    a: 0.9,
    nome: tr('atração forte', 'strong attraction'),
    frase: tr('A regra é forte e positiva: a partícula da direita é puxada para perto com força.', 'The rule is strong and positive: the right particle is pulled close with force.'),
  },
  {
    k: [0, 3] as const,
    a: -0.7,
    nome: tr('repulsão', 'repulsion'),
    frase: tr('A regra é negativa: a da direita é empurrada para longe, mesmo a uma distância média.', 'The rule is negative: the right particle is pushed away, even at a medium distance.'),
  },
  {
    k: [4, 5] as const,
    a: 0,
    nome: tr('neutra: só a repulsão de perto', 'neutral: only close-range repulsion'),
    frase: tr('Sem regra entre elas. Só se repelem quando encostam, para não se sobrepor.', 'No rule between them. They only repel when they touch, so they do not overlap.'),
  },
  {
    k: [2, 6] as const,
    a: 0.4,
    nome: tr('atração fraca', 'weak attraction'),
    frase: tr('A atração existe, mas é fraca: a aproximação é suave.', 'The attraction exists, but it is weak: the approach is gentle.'),
  },
]

// `pausado`: pausa da página inteira; o botão da animação continua valendo só para ela
export function ForcaDistancia({ pausado = false }: { pausado?: boolean }) {
  const lista = casos()
  const [caso, setCaso] = useState(0)
  const [r, setR] = useState(0.6)
  const [tocando, setTocando] = useState(() => !menosMovimento())
  useEffect(() => setTocando(!pausado), [pausado])
  const tRef = useRef(0) // ms acumulados no caso atual

  // roteiro: a distância oscila o tempo todo e o caso troca a cada DURACAO
  useEffect(() => {
    if (!tocando) return
    let id = 0
    let ultimo = performance.now()
    const passo = (agora: number) => {
      tRef.current += Math.min(agora - ultimo, 100)
      ultimo = agora
      if (tRef.current >= DURACAO) {
        tRef.current -= DURACAO
        setCaso((c) => (c + 1) % lista.length)
      }
      setR(distancia(tRef.current))
      id = requestAnimationFrame(passo)
    }
    id = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lista tem o mesmo tamanho sempre
  }, [tocando])

  const trocar = (d: number) => {
    tRef.current = 0
    setCaso((c) => (c + d + lista.length) % lista.length)
  }

  const c = lista[caso]
  const a = c.a
  const f = force(r, a)
  const cor = f > 0 ? ATRAI : REPELE
  const curva = useMemo(() => curvaPath(a), [a])

  // zoom: a da esquerda fica parada, a da direita se move; a seta mostra a força sobre ela
  const cxE = 100
  const cxD = 100 + r * U
  const dir = f > 0 ? -1 : 1
  const tamanho = Math.abs(f) * 90
  const ponta = cxD + dir * tamanho

  return (
    <div className="fd">
      <div className="fd-paineis">
        <figure className="fd-painel">
          <svg viewBox="0 0 400 260" className="fd-svg" role="img" aria-label={tr('Duas partículas a {d} raios uma da outra', 'Two particles {d} radii apart', { d: num(r, 2) })}>
            <circle cx={cxE} cy={CY} r={P + 10} fill={paleta(8)[c.k[0]]} className="fd-halo" />
            <circle cx={cxD} cy={CY} r={P + 10} fill={paleta(8)[c.k[1]]} className="fd-halo" />
            <circle cx={cxE} cy={CY} r={P} fill={paleta(8)[c.k[0]]} />
            <circle cx={cxD} cy={CY} r={P} fill={paleta(8)[c.k[1]]} />
            <path d={`M${cxE},48V64M${cxD},48V64M${cxE},56H${cxD}`} className="fd-regua" />
            <text x={(cxE + cxD) / 2} y={40} textAnchor="middle" className="fd-txt-forte">
              {tr('{d} × raio', '{d} × radius', { d: num(r, 2) })}
            </text>
            {Math.abs(f) > 0.02 && (
              <g>
                <line x1={cxD} y1={Y0} x2={ponta - dir * 10} y2={Y0} stroke={cor} strokeWidth={4} strokeLinecap="round" />
                <polygon points={`${ponta},${Y0} ${ponta - dir * 12},${Y0 - 7} ${ponta - dir * 12},${Y0 + 7}`} fill={cor} />
                <text x={(cxD + ponta) / 2} y={Y0 + 24} textAnchor="middle" fill={cor} className="fd-rotulo">
                  {f > 0 ? tr('ATRAI', 'ATTRACTS') : tr('REPELE', 'REPELS')}
                </text>
              </g>
            )}
          </svg>
          <figcaption>{tr('Zoom: a da esquerda fica parada', 'Zoom: the left one stays still')}</figcaption>
        </figure>

        <figure className="fd-painel">
          <svg viewBox="0 0 400 260" className="fd-svg" role="img" aria-label={tr('Gráfico da força pela distância, regra {a}', 'Force by distance chart, rule {a}', { a: fmt(a) })}>
            <rect x={44} y={30} width={X(BETA) - 44} height={180} className="fd-faixa" />
            <text x={(44 + X(BETA)) / 2} y={46} textAnchor="middle" className="fd-txt">
              <tspan x={(44 + X(BETA)) / 2}>{tr('repulsão', 'repulsion')}</tspan>
              <tspan x={(44 + X(BETA)) / 2} dy={14}>{tr('universal', 'universal')}</tspan>
            </text>
            <line x1={44} y1={120} x2={384} y2={120} className="fd-eixo" />
            <text x={36} y={34} textAnchor="end" className="fd-txt">+1</text>
            <text x={36} y={124} textAnchor="end" className="fd-txt">0</text>
            <text x={36} y={214} textAnchor="end" className="fd-txt">−1</text>
            <text x={44} y={246} className="fd-txt">{tr('perto', 'close')}</text>
            <text x={384} y={246} textAnchor="end" className="fd-txt">{tr('longe', 'far')}</text>
            <text x={384} y={52} textAnchor="end" className="fd-txt" fill={ATRAI}>{tr('atrai', 'attracts')}</text>
            <text x={384} y={200} textAnchor="end" className="fd-txt" fill={REPELE}>{tr('repele', 'repels')}</text>
            <path d={curva} className="fd-curva" />
            <line x1={X(r)} y1={30} x2={X(r)} y2={210} className="fd-marca-linha" />
            <circle cx={X(r)} cy={Y(f)} r={6} fill={cor} className="fd-marca-ponto" />
          </svg>
          <figcaption>{tr('Força pela distância. Marcador: a distância atual do zoom', 'Force by distance. Marker: the current distance in the zoom')}</figcaption>
        </figure>
      </div>

      <div className="fd-legenda" aria-live={tocando ? 'off' : 'polite'}>
        <p className="fd-caso">
          <strong>{c.nome}</strong>
          <span className="fd-valor" style={{ color: a === 0 ? undefined : a > 0 ? ATRAI : REPELE }}>
            {tr('regra', 'rule')} {fmt(a)}
          </span>
        </p>
        <p className="fd-frase">{c.frase}</p>
        <p className="fd-leitura" aria-hidden="true">{tr('Força agora: {f}', 'Force now: {f}', { f: fmt(f) })}</p>
      </div>

      <div className="fd-controles">
        <button type="button" className="btn btn-fantasma" onClick={() => trocar(-1)}>
          <ChevronLeft className="ico" aria-hidden="true" />
          {tr('Anterior', 'Previous')}
        </button>
        <button type="button" className="btn btn-fantasma" onClick={() => setTocando((t) => !t)}>
          {tocando ? <Pause className="ico" aria-hidden="true" /> : <Play className="ico" aria-hidden="true" />}
          {tocando ? tr('Pausar', 'Pause') : tr('Retomar', 'Resume')}
        </button>
        <button type="button" className="btn btn-fantasma" onClick={() => trocar(1)}>
          {tr('Próximo', 'Next')}
          <ChevronRight className="ico" aria-hidden="true" />
        </button>
        <label className="fd-slider">
          <span>{tr('Distância', 'Distance')}</span>
          <input
            type="range"
            min={0}
            max={RMAX}
            step={0.01}
            value={r}
            aria-valuetext={`${tr('{d} × raio', '{d} × radius', { d: num(r, 2) })}, ${tr('Força agora: {f}', 'Force now: {f}', { f: fmt(f) })}`}
            style={{ '--p': `${(r / RMAX) * 100}%` } as CSSProperties}
            onChange={(e) => {
              setTocando(false)
              setR(+e.target.value)
            }}
          />
          <output aria-hidden="true">{num(r, 2)}</output>
        </label>
      </div>
    </div>
  )
}
