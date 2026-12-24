import { useEffect, useRef, type CanvasHTMLAttributes } from 'react'
import { createSim } from '../sim2d.js'

export type Sim2D = ReturnType<typeof createSim>

// Simulação 2D em canvas que preenche o elemento pai (o pai define o tamanho).
// Mudar `matrix` ou `colors` aplica na simulação viva; `onSim` entrega o objeto para controle direto.
export type MiniSimProps = {
  matrix?: ArrayLike<number>
  colors?: number
  count?: number
  rMax?: number
  dot?: number
  trail?: number
  decorative?: boolean
  paused?: boolean
  velocidade?: number
  colisao?: boolean
  tamanhoReal?: boolean // desenha cada partícula com o diâmetro da colisão
  canvas?: CanvasHTMLAttributes<HTMLCanvasElement> // eventos e papel, quando a simulação é interativa
  onSim?: (sim: Sim2D) => void
  className?: string
  label?: string
}

export function MiniSim({ matrix, colors = 4, count = 600, rMax, dot, trail, decorative = true, paused, velocidade = 1, colisao = false, tamanhoReal, canvas, onSim, className = '', label }: MiniSimProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sim = useRef<Sim2D | null>(null)

  useEffect(() => {
    const s = createSim(ref.current!, { count, colors, rMax, dot, trail, decorative, tamanhoReal, matrix: matrix ? Float32Array.from(matrix) : undefined })
    sim.current = s
    if (paused !== undefined) s.params.paused = paused
    Object.assign(s.params, { velocidade, colisao })
    onSim?.(s)
    return () => s.dispose()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recria só quando muda a quantidade
  }, [count])

  useEffect(() => {
    const s = sim.current
    if (!s || !matrix) return
    if (s.params.colors !== colors) s.setColors(colors, Float32Array.from(matrix))
    else s.setMatrix(Float32Array.from(matrix))
  }, [matrix, colors])

  useEffect(() => {
    if (sim.current && paused !== undefined) sim.current.params.paused = paused
  }, [paused])
  useEffect(() => {
    if (sim.current) Object.assign(sim.current.params, { velocidade, colisao })
  }, [velocidade, colisao])

  return <canvas ref={ref} className={`mini-sim ${className}`} role="img" aria-label={label} {...canvas} />
}
