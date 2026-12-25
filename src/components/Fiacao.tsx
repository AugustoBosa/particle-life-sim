import { useState, type CSSProperties } from 'react'
import { ATRAI, FUNDO, REPELE, daltonico, nomeCor, paleta } from '../cores'
import { num, tr } from '../i18n'
import './Fiacao.css'

// Diagrama de fiação: cada cor é um nó; o fio i→j mostra como a cor i reage à cor j.
// Verde atrai, vermelho repele, espessura = intensidade. Clique +0,2, botão direito −0,2.
type Props = {
  matrix: ArrayLike<number>
  colors: number
  editable?: boolean
  subtract?: boolean // "toque diminui": clique tira em vez de somar
  onEdit?: (i: number, j: number, delta: number) => void
  animate?: boolean // fios acendem em sequência ao montar (mude a key para repetir)
  labels?: boolean
  onInfo?: (texto: string) => void
  className?: string
}

const C = 320 // centro do viewBox
const LOOP = 58 // comprimento do laço da cor com ela mesma

export const fmt = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), 2)
export const rotulo = (i: number, j: number, v: number, n: number) =>
  tr('{a} reage a {b}: {v}', '{a} reacts to {b}: {v}', { a: nomeCor(i, n), b: nomeCor(j, n), v: fmt(v) })

export function Fiacao({ matrix: M, colors: n, editable, subtract, onEdit, animate, labels = true, onInfo, className = '' }: Props) {
  const [foco, setFoco] = useState<number | null>(null)
  const R = n <= 3 ? 150 : 170
  const RN = n <= 3 ? 32 : 24
  const cores = paleta(n)
  const acende = animate && !daltonico // a animação usa o mesmo tracejado que, no modo daltônico, marca quem repele
  const fino = Math.min(1, 8 / n) // muitas cores: fios mais finos para não virar um borrão
  const P = Array.from({ length: n }, (_, k) => {
    const a = -Math.PI / 2 + (2 * Math.PI * k) / n
    return { x: C + R * Math.cos(a), y: C + R * Math.sin(a), ux: Math.cos(a), uy: Math.sin(a) }
  })

  const caminho = (i: number, j: number) => {
    if (i === j) {
      const p = P[i], tx = -p.uy, ty = p.ux
      const bx = p.x + p.ux * RN, by = p.y + p.uy * RN
      const sx = bx + tx * 12, sy = by + ty * 12, ex = bx - tx * 12, ey = by - ty * 12
      return `M${sx},${sy} C${sx + p.ux * LOOP + tx * 18},${sy + p.uy * LOOP + ty * 18} ${ex + p.ux * LOOP - tx * 18},${ey + p.uy * LOOP - ty * 18} ${ex},${ey}`
    }
    const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y
    const mx = (a.x + b.x) / 2 - 0.22 * dy, my = (a.y + b.y) / 2 + 0.22 * dx
    return `M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`
  }

  const fios = []
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) fios.push({ i, j, v: M[i * n + j] })
  fios.sort((p, q) => Math.abs(p.v) - Math.abs(q.v)) // fortes por cima

  const infoNo = (k: number) => {
    let pos = 0, neg = 0
    for (let j = 0; j < n; j++) {
      const v = M[k * n + j]
      if (v > 0.15) pos++
      else if (v < -0.15) neg++
    }
    return tr('{cor}: atrai {a} e repele {r} das {n} cores.', '{cor}: attracts {a} and repels {r} of the {n} colors.', { cor: nomeCor(k, n), a: pos, r: neg, n })
  }

  const sair = () => {
    setFoco(null)
    onInfo?.('')
  }

  return (
    <svg
      className={`fiacao${foco !== null ? ' com-foco' : ''} ${className}`}
      viewBox={`-70 ${n === 3 ? -110 : -50} 780 740`} /* o triângulo ocupa mais a metade de cima */
      role="group"
      aria-label={tr('Diagrama das regras entre as cores', 'Diagram of the rules between colors')}
      onPointerLeave={sair}
    >
      <g>
        {fios.map(({ i, j, v }, k) => {
          const a = Math.abs(v), fraca = a < 0.15, tracejado = daltonico && !fraca && v < 0
          return (
            <path
              key={`${i}-${j}`}
              d={caminho(i, j)}
              pathLength={1}
              fill="none"
              strokeLinecap={tracejado ? 'butt' : 'round'}
              strokeDasharray={tracejado ? '0.05 0.03' : undefined}
              className={`fio${acende ? ' acende' : ''}${foco !== null && (foco === i || foco === j) ? ' quente' : ''}`}
              stroke={fraca ? 'var(--weak)' : v > 0 ? ATRAI : REPELE}
              strokeWidth={(fraca ? 1.5 : 2 + 9 * a) * fino}
              strokeOpacity={fraca ? 1 : 0.4 + 0.6 * a}
              style={acende ? ({ '--d': `${(k * 0.012).toFixed(3)}s` } as CSSProperties) : undefined}
            />
          )
        })}
      </g>
      <g>
        {labels && fios.map(({ i, j, v }) => (
          <path
            key={`h${i}-${j}`}
            d={caminho(i, j)}
            fill="none"
            stroke="transparent"
            strokeWidth={22}
            className={editable ? 'alvo editavel' : 'alvo'}
            onPointerEnter={() => {
              setFoco(null)
              onInfo?.(rotulo(i, j, v, n))
            }}
            onClick={() => editable && onEdit?.(i, j, subtract ? -0.2 : 0.2)}
            onContextMenu={(e) => {
              if (!editable) return
              e.preventDefault()
              onEdit?.(i, j, -0.2)
            }}
          />
        ))}
      </g>
      <g>
        {P.map((p, k) => {
          // rótulo do lado de fora do laço, com contorno na cor do fundo para ler sobre qualquer fio
          const d = R + RN + LOOP + 14
          const lx = C + p.ux * d, ly = C + p.uy * d
          return (
            <g
              key={k}
              className="no"
              tabIndex={0}
              role="img"
              aria-label={infoNo(k)}
              onPointerEnter={() => {
                setFoco(k)
                onInfo?.(infoNo(k))
              }}
              onFocus={() => {
                setFoco(k)
                onInfo?.(infoNo(k))
              }}
              onBlur={sair}
            >
              <circle cx={p.x} cy={p.y} r={RN} fill={cores[k]} stroke={FUNDO} strokeWidth={3} style={{ '--c': cores[k] } as CSSProperties} />
              {labels && (
                <text
                  x={lx}
                  y={ly + (p.uy > 0.5 ? 16 : p.uy < -0.5 ? -2 : 7)}
                  textAnchor={p.ux > 0.3 ? 'start' : p.ux < -0.3 ? 'end' : 'middle'}
                  stroke={FUNDO}
                  strokeWidth={6}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                >
                  {nomeCor(k, n)}
                </text>
              )}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
