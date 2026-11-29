import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Maximize2, X } from 'lucide-react'
import { ATRAI, CORES, REPELE, nomeCor } from '../cores'
import { num, tr } from '../i18n'
import { fmt } from './Fiacao'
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

export const fundo = (v: number) => {
  if (Math.abs(v) < 0.005) return undefined
  const pct = Math.round(Math.max(Math.abs(v), 0.12) * 100)
  return `color-mix(in srgb, ${v > 0 ? ATRAI : REPELE} ${pct}%, transparent)`
}
const forte = (v: number) => Math.abs(v) >= 0.6
const rotulo = (i: number, j: number, v: number) =>
  tr('{a} reage a {b}: {v}', '{a} reacts to {b}: {v}', { a: nomeCor(i), b: nomeCor(j), v: fmt(v) })

function Bolinha({ cor }: { cor: number }) {
  return <span className="quadro-bolinha" style={{ background: CORES[cor] }} aria-hidden="true" />
}

// Sem onEdit: só leitura, para explicar (a mesma regra da fiação, em tabela).
// Com onEdit: células clicáveis, como no QuadroForcas (clique +0,2; botão direito ou '-' tira 0,2).
export function MiniTabela({
  matrix: M,
  colors: n,
  onEdit,
}: {
  matrix: ArrayLike<number>
  colors: number
  onEdit?: (i: number, j: number, delta: number) => void
}) {
  const idx = Array.from({ length: n }, (_, k) => k)
  return (
    <figure className="quadro-mini" style={{ "--n": n } as CSSProperties}>
      <div
        className="quadro-grade"
        style={{ '--n': n } as CSSProperties}
        role={onEdit ? 'group' : 'img'}
        aria-label={tr('Tabela de regras', 'Rules table')}
      >
        <span />
        {idx.map((j) => (
          <Bolinha key={`c${j}`} cor={j} />
        ))}
        {idx.map((i) => (
          <Fragment key={`l${i}`}>
            <Bolinha cor={i} />
            {idx.map((j) => {
              const v = M[i * n + j]
              if (!onEdit) return <span key={j} className="quadro-celula quadro-celula-ro" style={{ background: fundo(v) }} />
              return (
                <button
                  key={j}
                  type="button"
                  className="quadro-celula"
                  style={{ background: fundo(v) }}
                  aria-label={rotulo(i, j, v)}
                  onClick={() => onEdit(i, j, 0.2)}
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
                />
              )
            })}
          </Fragment>
        ))}
      </div>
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
      <div className="quadro-grade" style={cabecalho} role="group" aria-label={tr('Tabela de regras', 'Rules table')}>
        <span />
        {colunas.map((j) => (
          <Bolinha key={`c${j}`} cor={j} />
        ))}
        {colunas.map((i) => (
          <Fragment key={`l${i}`}>
            <Bolinha cor={i} />
            {colunas.map((j) => {
              const v = M[i * n + j]
              return (
                <button
                  key={j}
                  type="button"
                  className="quadro-celula"
                  style={{ background: fundo(v) }}
                  aria-label={rotulo(i, j, v)}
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
                />
              )
            })}
          </Fragment>
        ))}
      </div>
      <div className="quadro-acoes">
        <button type="button" className="btn btn-fantasma quadro-expandir" aria-haspopup="dialog" onClick={() => setAberto(true)}>
          <Maximize2 className="ico" aria-hidden="true" />
          <span>{tr('Expandir', 'Expand')}</span>
        </button>
      </div>

      <dialog ref={dialogo} className="quadro-dialogo" aria-labelledby="quadro-titulo" onClose={() => setAberto(false)}>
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
              'Linha = cor que reage. Coluna = cor que influencia. Verde atrai, vermelho repele. Valores de −1 a 1, passo de {p}.',
              'Row = color that reacts. Column = color that influences. Green attracts, red repels. Values from −1 to 1, step {p}.',
              { p: num(0.05, 2) },
            )}
          </p>
          <div className="quadro-rolagem">
            <div className="quadro-grade-grande" style={cabecalho}>
              <span />
              {colunas.map((j) => (
                <Bolinha key={`c${j}`} cor={j} />
              ))}
              {colunas.map((i) => (
                <Fragment key={`l${i}`}>
                  <Bolinha cor={i} />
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
                        value={v.toFixed(2)}
                        aria-label={rotulo(i, j, v)}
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
