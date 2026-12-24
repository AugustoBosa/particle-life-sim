import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Fiacao } from '../components/Fiacao'
import { MiniTabela } from '../components/QuadroForcas'
import { ForcaDistancia } from '../components/ForcaDistancia'
import { MiniSim } from '../components/MiniSim'
import { clamp1, legendaRegras } from '../cores'
import { num, tr } from '../i18n'
import { PRESETS } from '../presets.js'
import './Guia.css'

// matrizes fixas (sem sorteio): o texto de cada bloco bate com o desenho
const M_CORES = PRESETS.aglomerados(3)
const M_TABELA = Float32Array.of(0.8, -0.5, 0.3, 0.2, 0.6, -0.9, -0.7, 0.4, 0.5) // valor inicial, editável no bloco da tabela
const M_PADROES = [PRESETS.aglomerados(4), PRESETS.cobras(4), PRESETS.orbitas(4)]

export function Guia() {
  const [padrao, setPadrao] = useState(0)
  const [tabela, setTabela] = useState(() => Float32Array.from(M_TABELA))
  const tabelaOriginal = tabela.every((v, k) => v === M_TABELA[k])
  const editarTabela = (i: number, j: number, delta: number) =>
    setTabela((m) => {
      const nova = Float32Array.from(m)
      nova[i * 3 + j] = clamp1(nova[i * 3 + j] + delta)
      return nova
    })
  const nomes = [tr('Aglomerados', 'Clusters'), tr('Cobras', 'Snakes'), tr('Órbitas', 'Orbits')]
  const dicas = [
    tr('Cada cor gruda na própria cor e foge das outras.', 'Each color sticks to itself and runs from the others.'),
    tr('Cada cor gruda em si e na próxima, e as filas serpenteiam.', 'Each color sticks to itself and the next, and the rows wind around.'),
    tr('Cada cor atrai a próxima e repele a anterior: os grupos giram.', 'Each color attracts the next and repels the previous: the groups spin.'),
  ]

  return (
    <section className="guia">
      <header className="guia-intro">
        <h1>{tr('O que é Particle Life', 'What is Particle Life')}</h1>
        <p>
          {tr(
            'Um jogo de regras locais. Cada partícula só percebe as vizinhas perto dela e aplica uma regra simples a elas. O que aparece em grande escala, como grupos, cobras e órbitas, é emergência: ninguém programou esses padrões, eles surgem sozinhos.',
            'A game of local rules. Each particle only senses the neighbors close to it and applies one simple rule to them. What shows up at large scale, like clusters, snakes and orbits, is emergence: nobody programmed those patterns, they appear on their own.',
          )}
        </p>
      </header>

      <article className="guia-bloco">
        <div className="guia-txt">
          <h2>{tr('Partículas e cores', 'Particles and colors')}</h2>
          <p>
            {tr(
              'Cada partícula tem uma cor. Aqui são três cores. Na fiação, cada cor é um nó, e cada fio mostra como uma cor reage a outra. {l}',
              'Each particle has a color. Here there are three colors. In the wiring, each color is a node, and each wire shows how one color reacts to another. {l}',
              { l: legendaRegras() },
            )}
          </p>
        </div>
        <div className="guia-vis">
          <figure className="guia-mini">
            <div className="guia-quadro">
              <MiniSim matrix={M_CORES} colors={3} count={500} label={tr('Simulação ao vivo com 3 cores', 'Live simulation with 3 colors')} />
            </div>
            <figcaption>{tr('{n} partículas, ao vivo', '{n} particles, live', { n: num(500) })}</figcaption>
          </figure>
          <div className="guia-fiacao">
            <Fiacao matrix={M_CORES} colors={3} />
            <MiniTabela matrix={M_CORES} colors={3} />
          </div>
        </div>
      </article>

      <article className="guia-bloco inverso">
        <div className="guia-txt">
          <h2>{tr('A tabela de regras', 'The rule table')}</h2>
          <p>
            {tr(
              'Todas as regras cabem numa tabela. A linha é a cor que reage; a coluna é a cor que influencia. Valor positivo atrai, negativo repele, e zero não faz nada. Quanto maior o valor, mais forte a regra.',
              'All the rules fit in a table. The row is the color that reacts; the column is the color that influences. A positive value attracts, a negative one repels, and zero does nothing. The bigger the value, the stronger the rule.',
            )}
          </p>
          <div className="guia-tabela-acoes">
            <p className="guia-nota">
              {tr('Clique numa célula da tabela para somar 0,2; o botão direito subtrai.', 'Click a table cell to add 0.2; right-click subtracts.')}
            </p>
            <button type="button" className="btn btn-fantasma" disabled={tabelaOriginal} onClick={() => setTabela(Float32Array.from(M_TABELA))}>
              <RotateCcw className="ico" aria-hidden="true" />
              <span>{tr('Restaurar', 'Restore')}</span>
            </button>
          </div>
        </div>
        <div className="guia-vis">
          <figure className="guia-mini">
            <div className="guia-quadro">
              <MiniSim matrix={tabela} colors={3} count={500} label={tr('Simulação ao vivo com uma tabela de regras', 'Live simulation with a rule table')} />
            </div>
            <figcaption>{tr('{n} partículas, mesma tabela', '{n} particles, same table', { n: num(500) })}</figcaption>
          </figure>
          <div className="guia-fiacao guia-tabela-editavel">
            <Fiacao matrix={tabela} colors={3} />
            <MiniTabela matrix={tabela} colors={3} onEdit={editarTabela} />
          </div>
        </div>
      </article>

      <article className="guia-bloco">
        <div className="guia-txt">
          <h2>{tr('Atrair e repelir', 'Attract and repel')}</h2>
          <p>
            {tr(
              'De muito perto, as partículas se repelem para não se sobrepor. Numa distância média, a regra decide: atrai ou repele. Longe demais, não há efeito. Veja como a mesma distância muda de sentido conforme a regra.',
              'Very close up, particles repel so they do not overlap. At a medium distance, the rule decides: attract or repel. Too far, there is no effect. See how the same distance changes direction depending on the rule.',
            )}
          </p>
        </div>
        <div className="guia-vis guia-vis-unico">
          <ForcaDistancia />
        </div>
      </article>

      <article className="guia-bloco inverso">
        <div className="guia-txt">
          <h2>{tr('Emergência', 'Emergence')}</h2>
          <p>
            {tr(
              'Nenhuma regra fala em grupos, cobras ou órbitas. Esses padrões saem da soma de milhares de interações locais. Escolha um padrão para ver a regra que o produz.',
              'No rule mentions clusters, snakes or orbits. These patterns come from the sum of thousands of local interactions. Pick a pattern to see the rule that produces it.',
            )}
          </p>
          <div className="guia-seletor" role="group" aria-label={tr('Escolher padrão', 'Choose a pattern')}>
            {nomes.map((nome, k) => (
              <button key={nome} type="button" className="btn btn-fantasma" aria-pressed={padrao === k} onClick={() => setPadrao(k)}>
                {nome}
              </button>
            ))}
          </div>
          <p className="guia-dica" aria-live="polite">
            {dicas[padrao]}
          </p>
        </div>
        <div className="guia-vis">
          <figure className="guia-mini">
            <div className="guia-quadro">
              <MiniSim
                matrix={M_PADROES[padrao]}
                colors={4}
                count={700}
                label={tr('Simulação ao vivo: {p}', 'Live simulation: {p}', { p: nomes[padrao] })}
              />
            </div>
            <figcaption>{tr('{n} partículas, {p}', '{n} particles, {p}', { n: num(700), p: nomes[padrao].toLowerCase() })}</figcaption>
          </figure>
          <div className="guia-fiacao">
            <Fiacao matrix={M_PADROES[padrao]} colors={4} />
            <MiniTabela matrix={M_PADROES[padrao]} colors={4} />
          </div>
        </div>
      </article>

      <section className="guia-fecho">
        <h2>{tr('Agora é com você', 'Your turn')}</h2>
        <p>{tr('Ajuste as regras, troque as cores e veja os padrões mudarem.', 'Tweak the rules, change the colors and watch the patterns change.')}</p>
        <a className="btn btn-primario" href="#/sim">
          {tr('Abrir simulador', 'Open simulator')}
        </a>
      </section>
    </section>
  )
}
