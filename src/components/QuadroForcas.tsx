import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Maximize2, X } from 'lucide-react'
import { ATRAI, REPELE, daltonico, legendaRegras, paleta } from '../cores'
import { num, tr } from '../i18n'
import { rotulo } from './Fiacao'
import './QuadroForcas.css'

// Tabela N×N de regras. Compacta: só cores (verde atrai, vermelho repele, opacidade = |valor|).
// Expandida (<dialog>): valores editáveis em cada célula.
type Props = {
  matrix: ArrayLike<number>
  colors: number
  subtract?: boolean // "toque diminui": clique tira em vez de somar
  onEdit: (i: number, j: number, delta: number) => void
  onFix: (i: number, j: number, valor: number) => void
}

const fundo = (v: number) => {
  if (Math.abs(v) < 0.005) return undefined
  const pct = Math.round(Math.max(Math.abs(v), 0.12) * 100)
  return `color-mix(in srgb, ${v > 0 ? ATRAI : REPELE} ${pct}%, transparent)`
}
// modo daltônico: a regra não depende só da cor
const sinal = (v: number) => (daltonico && Math.abs(v) >= 0.005 ? <span aria-hidden="true">{v > 0 ? '+' : '−'}</span> : null)
const classe = (v: number) => `quadro-celula${forte(v) ? ' forte' : ''}`
const forte = (v: number) => Math.abs(v) >= 0.6

function Bolinha({ cor, n, topo }: { cor: number; n: number; topo?: boolean }) {
  return <span className={topo ? 'quadro-bolinha topo' : 'quadro-bolinha'} style={{ background: paleta(n)[cor] }} aria-hidden="true" />
}

// Tabela compacta. Sem onEdit: só leitura. Com onEdit: clique +0,2 (−0,2 com `subtract`); botão direito ou '-' tira 0,2.
type GradeProps = Pick<Props, 'matrix' | 'colors' | 'subtract'> & Partial<Pick<Props, 'onEdit'>>
function Grade({ matrix: M, colors: n, subtract, onEdit }: GradeProps) {
  const idx = Array.from({ length: n }, (_, k) => k)
  return (
    <div className="quadro-grade" style={{ '--n': n } as CSSProperties} role={onEdit ? 'group' : 'img'} aria-label={tr('Tabela de regras', 'Rules table')}>
      <span />
      {idx.map((j) => (
        <Bolinha key={`c${j}`} cor={j} n={n} />
      ))}
      {idx.map((i) => (
        <Fragment key={`l${i}`}>
          <Bolinha cor={i} n={n} />
          {idx.map((j) => {
            const v = M[i * n + j]
            if (!onEdit) return <span key={j} className={`${classe(v)} quadro-celula-ro`} style={{ background: fundo(v) }}>{sinal(v)}</span>
            return (
              <button
                key={j}
                type="button"
                className={classe(v)}
                style={{ background: fundo(v) }}
                aria-label={rotulo(i, j, v, n)}
                onClick={() => onEdit(i, j, subtract ? -0.2 : 0.2)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  onEdit(i, j, -0.2)
                }}
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === '−') {
                    e.preventDefault()
                    onEdit(i, j, -0.2)
                  }
                }}
              >
                {sinal(v)}
              </button>
            )
          })}
        </Fragment>
      ))}
    </div>
  )
}

// a mesma regra da fiação, em tabela com legenda
export function MiniTabela(props: GradeProps) {
  return (
    <figure className="quadro-mini" style={{ '--n': props.colors } as CSSProperties}>
      <Grade {...props} />
      <figcaption>{tr('Linha reage à coluna', 'Row reacts to column')}</figcaption>
    </figure>
  )
}

export function QuadroForcas({ matrix: M, colors: n, subtract, onEdit, onFix }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [aberto, setAberto] = useState(false)
  const cabecalho = { '--n': n } as CSSProperties
  const colunas = Array.from({ length: n }, (_, j) => j)

  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (aberto && !d.open) d.showModal()
    if (!aberto && d.open) d.close()
  }, [aberto])

  return (
    <div className="quadro">
      <Grade matrix={M} colors={n} subtract={subtract} onEdit={onEdit} />
      <div className="quadro-acoes">
        <button type="button" className="btn btn-fantasma quadro-expandir" aria-haspopup="dialog" onClick={() => setAberto(true)}>
          <Maximize2 className="ico" aria-hidden="true" />
          <span>{tr('Expandir', 'Expand')}</span>
        </button>
      </div>

      <dialog ref={dialogo} className="quadro-dialogo" style={cabecalho} aria-labelledby="quadro-titulo" onClose={() => setAberto(false)}>
        <div className="quadro-dialogo-corpo">
          <header className="quadro-cabeca">
            <h2 id="quadro-titulo">{tr('Quadro de forças', 'Force table')}</h2>
            <button
              type="button"
              className="btn btn-fantasma quadro-fechar"
              aria-label={tr('Fechar', 'Close')}
              onClick={() => dialogo.current?.close()}
            >
              <X className="ico" aria-hidden="true" />
            </button>
          </header>
          <p className="quadro-legenda">
            {tr(
              'Linha = cor que reage. Coluna = cor que influencia. {l} Valores de −1 a 1, passo de {p}.',
              'Row = color that reacts. Column = color that influences. {l} Values from −1 to 1, step {p}.',
              { p: num(0.05, 2), l: legendaRegras() },
            )}
          </p>
          <div className="quadro-rolagem">
            <div className="quadro-grade-grande" style={cabecalho}>
              <span />
              {colunas.map((j) => (
                <Bolinha key={`c${j}`} cor={j} n={n} topo />
              ))}
              {colunas.map((i) => (
                <Fragment key={`l${i}`}>
                  <Bolinha cor={i} n={n} />
                  {colunas.map((j) => {
                    const v = M[i * n + j]
                    return (
                      <input
                        key={j}
                        type="number"
                        className={`quadro-campo${forte(v) ? ' forte' : ''}`}
                        style={{ background: fundo(v) }}
                        min={-1}
                        max={1}
                        step={0.05}
                        value={Number(v.toFixed(2))} // número, não texto: com texto o React reescreve o campo a cada tecla
                        aria-label={rotulo(i, j, v, n)}
                        onChange={(e) => {
                          const x = parseFloat(e.target.value)
                          if (Number.isFinite(x)) onFix(i, j, x)
                        }}
                      />
                    )
                  })}
                </Fragment>
              ))}
            </div>
          </div>
        </div>
      </dialog>
    </div>
  )
}
