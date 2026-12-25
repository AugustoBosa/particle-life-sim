import { useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Shuffle } from 'lucide-react'
import { menosMovimento } from '../movimento.js'
import { PRESETS } from '../presets.js'
import { NOMES_PRESETS, type PresetNome } from '../useSimulador'
import { tr } from '../i18n'
import { Fiacao } from './Fiacao'
import { MiniSim } from './MiniSim'
import './CarrosselPresets.css'

// Um cartão por preset: mini-sim viva; ao passar o mouse/focar, a fiação do preset aparece por cima.
export const NOME: Record<PresetNome, () => string> = {
  aglomerados: () => tr('Aglomerados', 'Clusters'),
  cobras: () => tr('Cobras', 'Snakes'),
  orbitas: () => tr('Órbitas', 'Orbits'),
  caca: () => tr('Caça', 'Chase'),
  celulas: () => tr('Células', 'Cells'),
  espirais: () => tr('Espirais', 'Spirals'),
  cristais: () => tr('Cristais', 'Crystals'),
  nuvem: () => tr('Nuvem', 'Cloud'),
  cadeias: () => tr('Cadeias', 'Chains'),
  lagartas: () => tr('Lagartas', 'Caterpillars'),
}

// frase curta sob o nome: o que o preset faz (uma linha, com ellipsis)
const DESCRICAO: Record<PresetNome, () => string> = {
  aglomerados: () => tr('Cores se juntam em bolhas', 'Colors gather in blobs'),
  cobras: () => tr('Filas que serpenteiam', 'Rows that wind around'),
  orbitas: () => tr('Grupos compactos que giram', 'Compact groups that spin'),
  caca: () => tr('Uma cor persegue a outra', 'One color chases another'),
  celulas: () => tr('Núcleo envolvido por camada', 'Core wrapped in a shell'),
  espirais: () => tr('Cataventos girando', 'Spinning pinwheels'),
  cristais: () => tr('Estruturas que congelam', 'Structures that freeze'),
  nuvem: () => tr('Gás que não se organiza', 'Gas that never organizes'),
  cadeias: () => tr('Fios de cores alternadas', 'Threads of alternating colors'),
  lagartas: () => tr('Segmentos na ordem do arco-íris', 'Segments in rainbow order'),
}

const rolagem = () => (menosMovimento() ? 'auto' : 'smooth')

type Props = {
  colors: number
  ativo: PresetNome | null
  aplicar: (nome: PresetNome, matriz: Float32Array) => void
}

export function CarrosselPresets({ colors, ativo, aplicar }: Props) {
  const trilho = useRef<HTMLDivElement>(null)
  const [borda, setBorda] = useState({ inicio: true, fim: false })
  const [cristal, setCristal] = useState<Float32Array | null>(null) // último cristal sorteado no botão
  const sortearCristal = tr('Sortear outro cristal', 'Shuffle another crystal')
  const rotuloCarrossel = tr('Comportamentos prontos', 'Ready-made behaviors')
  const tipoCarrossel = tr('carrossel', 'carousel')

  // setas e Home/End movem o foco entre cartões (sem aplicar: só Enter/Espaço/clique aplicam)
  const teclarTrilho = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const cartoes = Array.from(trilho.current?.querySelectorAll<HTMLButtonElement>('.carrossel-cartao') ?? [])
    const atual = cartoes.indexOf(e.target as HTMLButtonElement)
    if (atual < 0) return
    const destino = { ArrowLeft: atual - 1, ArrowRight: atual + 1, Home: 0, End: cartoes.length - 1 }[e.key]
    if (destino === undefined) return
    e.preventDefault()
    const i = Math.min(Math.max(destino, 0), cartoes.length - 1)
    const cartao = cartoes[i]
    cartao.focus({ preventScroll: true })
    cartao.parentElement?.scrollIntoView({ behavior: rolagem(), inline: 'center', block: 'nearest' })
  }

  // matrizes estáveis: a prévia e o que é aplicado são iguais
  const matrizes = useMemo(() => {
    const m = {} as Record<PresetNome, Float32Array>
    for (const k of NOMES_PRESETS) m[k] = PRESETS[k](colors)
    if (cristal?.length === colors ** 2) m.cristais = cristal
    return m
  }, [colors, cristal])

  const atualizarBorda = () => {
    const t = trilho.current
    if (!t) return
    setBorda({ inicio: t.scrollLeft < 4, fim: t.scrollLeft + t.clientWidth >= t.scrollWidth - 4 })
  }

  // um passo = largura de um cartão + vão; o snap deixa o cartão no centro
  const passo = (dir: 1 | -1) => {
    const t = trilho.current
    const item = t?.firstElementChild as HTMLElement | undefined
    if (!t || !item) return
    const largura = item.offsetWidth + 8
    t.scrollTo({ left: (Math.round(t.scrollLeft / largura) + dir) * largura, behavior: rolagem() })
  }

  return (
    <div className="carrossel">
      <div
        className="carrossel-trilho"
        ref={trilho}
        onScroll={atualizarBorda}
        onKeyDown={teclarTrilho}
        role="group"
        aria-roledescription={tipoCarrossel}
        aria-label={rotuloCarrossel}
      >
        {NOMES_PRESETS.map((k) => {
          const nome = NOME[k]()
          const descricao = DESCRICAO[k]()
          return (
            <div className="carrossel-item" key={k}>
              <button
                type="button"
                className="carrossel-cartao"
                aria-pressed={ativo === k}
                onClick={(e) => {
                  aplicar(k, matrizes[k])
                  e.currentTarget.parentElement?.scrollIntoView({ behavior: rolagem(), inline: 'center', block: 'nearest' })
                }}
              >
                <span className="carrossel-vista" aria-hidden="true">
                  <MiniSim
                    matrix={matrizes[k]}
                    colors={colors}
                    paused={menosMovimento()}
                    count={400}
                    rMax={0.13}
                    dot={1.8}
                  />
                </span>
                <span className="carrossel-nome">{nome}</span>
                <span className="carrossel-desc">{descricao}</span>
              </button>
              {k === 'cristais' && (
                <button
                  type="button"
                  className="carrossel-sortear"
                  aria-label={sortearCristal}
                  title={sortearCristal}
                  onClick={() => {
                    const novo = PRESETS.cristais(colors)
                    setCristal(novo)
                    aplicar('cristais', novo)
                  }}
                >
                  <Shuffle aria-hidden="true" />
                </button>
              )}
              <div className="carrossel-regras" aria-hidden="true" inert>
                <Fiacao matrix={matrizes[k]} colors={colors} labels={false} />
              </div>
            </div>
          )
        })}
      </div>
      <div className="carrossel-nav">
        <button
          type="button"
          className="btn btn-fantasma carrossel-seta"
          disabled={borda.inicio}
          aria-label={tr('Presets anteriores', 'Previous presets')}
          onClick={() => passo(-1)}
        >
          <ChevronLeft className="ico" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="btn btn-fantasma carrossel-seta"
          disabled={borda.fim}
          aria-label={tr('Próximos presets', 'Next presets')}
          onClick={() => passo(1)}
        >
          <ChevronRight className="ico" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
