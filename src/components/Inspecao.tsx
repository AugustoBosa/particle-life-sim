import { useEffect, useRef, useState, type RefObject } from 'react'
import { num, tr } from '../i18n'
import { ACENTO, ATRAI, legendaRegras, paleta } from '../cores'
import { corVetor, type Camada, type Inspecao as Controle, type Leitura } from '../inspecao'
import './Inspecao.css'

// Painel do modo Inspecionar: o que selecionar, a lupa e as camadas de vetores (que são também a legenda).
type Props = { insp: Controle; mapa: RefObject<HTMLCanvasElement | null>; dims: 2 | 3; compacta?: boolean } // compacta: só o essencial, para o Guia

export function Inspecao({ insp, mapa, dims, compacta }: Props) {
  const lupa = useRef<HTMLCanvasElement>(null)
  const [, redesenhar] = useState(0)
  const [leitura, setLeitura] = useState<Leitura | null>(null)
  const area = insp.tipo === 'area'
  const cor = corVetor()

  useEffect(() => {
    const cv = (insp.mapa = mapa.current)
    insp.aoLer = setLeitura
    return () => {
      insp.mapa = insp.aoLer = null
      cv?.getContext('2d')?.reset() // sair do modo apaga as setas
    }
  }, [insp, mapa])
  useEffect(() => {
    insp.lupa = lupa.current
    return () => {
      insp.lupa = null
    }
  }, [insp, insp.camadas.lupa])

  const mudar = (f: () => void) => () => {
    f()
    redesenhar((n) => n + 1)
  }
  const escolha = (nome: string, ligado: boolean, f: () => void) => (
    <button type="button" aria-pressed={ligado} onClick={mudar(f)}>
      {nome}
    </button>
  )
  const camada = (k: Camada, nome: string, cor?: string) => (
    <button key={k} type="button" role="switch" aria-checked={insp.camadas[k]} className="insp-camada" onClick={mudar(() => insp.alternar(k))}>
      <span className="insp-cor" style={cor ? { background: cor } : undefined} aria-hidden="true" />
      <span>{nome}</span>
    </button>
  )

  let texto = area
    ? tr('Arraste no mapa para marcar uma área.', 'Drag on the map to mark an area.')
    : tr('Clique numa partícula do mapa.', 'Click a particle on the map.')
  if (leitura?.estado === 'cheia') texto = tr('Área muito cheia. Selecione uma menor.', 'Too many particles in this area. Select a smaller one.')
  else if (leitura?.estado === 'ok')
    texto = area
      ? tr('{a} partículas · {v} vizinhas em média · resultante média {r}', '{a} particles · {v} neighbors on average · mean net force {r}', { a: leitura.alvos, v: leitura.vizinhas, r: num(leitura.resultante, 4) })
      : tr('{v} vizinhas ao alcance · resultante {r}', '{v} neighbors in range · net force {r}', { v: leitura.vizinhas, r: num(leitura.resultante, 4) })

  if (dims === 3 && area && leitura && leitura.estado !== 'vazio') texto += ' ' + tr('Arraste para girar; limpe para marcar outra.', 'Drag to rotate; clear to mark another one.')

  // leitor de tela: lê o resultado uma vez por seleção (o texto visível muda a cada instante)
  const [dito, setDito] = useState('')
  const pronto = !!leitura && (leitura.estado === 'cheia' || leitura.alvos > 0)
  useEffect(() => {
    setDito(pronto ? texto : '')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando a seleção muda
  }, [pronto, leitura?.vez])

  return (
    <div className="insp">
      <p className="sr" role="status">
        {dito}
      </p>
      <div className="insp-escolha" role="group" aria-label={tr('O que selecionar', 'What to select')}>
        {escolha(tr('Partícula', 'Particle'), !area, () => { insp.tipo = 'particula'; insp.limpar() })}
        {escolha(tr('Área', 'Area'), area, () => { insp.tipo = 'area'; insp.limpar() })}
      </div>
      {area && !compacta && (
        <div className="insp-escolha" role="group" aria-label={tr('Comportamento da área', 'Area behavior')}>
          {escolha(tr('Fixa no mapa', 'Fixed on the map'), !insp.segue, () => insp.seguir(false))}
          {escolha(tr('Segue as partículas', 'Follows the particles'), insp.segue, () => insp.seguir(true))}
        </div>
      )}
      {insp.camadas.lupa && <canvas ref={lupa} className="insp-lupa" role="img" aria-label={tr('Lupa: seleção ampliada com os vetores de força', 'Magnifier: enlarged selection with the force vectors')} />}
      <div className="insp-estado">
        <p className="insp-leitura">{texto}</p>
        {leitura && leitura.estado !== 'vazio' && (
          <button type="button" className="btn btn-fantasma" onClick={() => insp.limpar()}>
            {tr('Limpar seleção', 'Clear selection')}
          </button>
        )}
      </div>
      <div className="insp-camadas">
        {camada('mapa', tr('Setas no mapa', 'Arrows on the map'))}
        {camada('lupa', tr('Lupa', 'Magnifier'))}
        {camada('resultante', tr('Resultante', 'Net force'), cor.resultante)}
        {area && camada('media', tr('Resultante da área (média)', 'Net force of the area (mean)'), ACENTO)}
        {camada(area ? 'vizinhasArea' : 'vizinhas', tr('Força de cada vizinha', 'Force from each neighbor'), ATRAI)}
        {camada('ligacoes', tr('Linhas até as vizinhas', 'Lines to the neighbors'), ATRAI)}
        {camada('alcance', tr('Raio de alcance', 'Interaction radius'))}
        {camada('porCor', tr('Soma por cor', 'Sum by color'), `conic-gradient(${[...paleta(6), paleta(6)[0]].join()})`)}
        {!compacta && (
          <>
            {camada('perto', tr('Repulsão de perto', 'Close-range repulsion'), cor.perto)}
            {camada('regras', tr('Força das regras', 'Force from the rules'), cor.regras)}
            {camada('atrito', tr('Atrito', 'Friction'), cor.atrito)}
            {camada('ponteiro', tr('Mouse ou toque', 'Mouse or touch'), cor.ponteiro)}
            {camada('contato', tr('Colisão', 'Collision'), cor.contato)}
            {camada('velocidade', tr('Velocidade', 'Velocity'), cor.velocidade)}
          </>
        )}
      </div>
      <p className="insp-nota">
        {compacta ? legendaRegras() : tr(
          '{l} A resultante soma todas as forças, mesmo as escondidas. As setas de cada vizinha e da velocidade têm escala própria. A colisão mostrada é a do último passo.',
          '{l} The net force adds every force, even hidden ones. Arrows for each neighbor and for velocity use their own scale. The collision shown is from the last step.',
          { l: legendaRegras() },
        )}
      </p>
    </div>
  )
}
