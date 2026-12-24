import { useRef, useState } from 'react'
import { Box, Eye, Gauge, Keyboard, Link2, Palette, RotateCcw, Shuffle } from 'lucide-react'
import { Fiacao } from '../components/Fiacao'
import { MiniTabela } from '../components/QuadroForcas'
import { ForcaDistancia } from '../components/ForcaDistancia'
import { MiniSim, type Sim2D } from '../components/MiniSim'
import { MiniLab, RAIO_AREA } from '../components/MiniLab'
import { Inspecao } from '../components/Inspecao'
import { BotaoPausa } from '../components/BotaoPausa'
import { Velocidade } from '../components/Velocidade'
import { criarInspecao } from '../inspecao'
import { menosMovimento } from '../movimento.js'
import { MAX_CORES } from '../physics.js'
import { clamp1, legendaRegras } from '../cores'
import { num, tr } from '../i18n'
import { PRESETS } from '../presets.js'
import './Guia.css'

// matrizes fixas (sem sorteio): o texto de cada bloco bate com o desenho
const M_CORES = PRESETS.aglomerados(3)
const M_TABELA = Float32Array.of(0.8, -0.5, 0.3, 0.2, 0.6, -0.9, -0.7, 0.4, 0.5) // valor inicial, editável no bloco da tabela
const M_COLISAO = PRESETS.celulas(4) // sem colisão, ~85% das partículas se sobrepõem
const M_PADROES = [PRESETS.aglomerados(4), PRESETS.cobras(4), PRESETS.orbitas(4)]

export function Guia() {
  const [pausado, setPausado] = useState(menosMovimento)
  const [velocidade, setVelocidade] = useState(1)
  const vivo = { paused: pausado, velocidade } // vale para todas as simulações da página
  const [empurra, setEmpurra] = useState(false)
  const [colisao, setColisao] = useState(false)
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

  const avisoPausa = tr('Pausado. Aperte Continuar para ver o efeito.', 'Paused. Press Resume to see the effect.')
  const sim = location.pathname + '#/sim'
  const recursos = [
    [Box, '3D', tr('As mesmas regras dentro de um cubo. Arraste para girar a câmera.', 'The same rules inside a cube. Drag to rotate the camera.'), location.pathname + '?3d#/sim'],
    [Gauge, tr('Velocidade', 'Speed'), tr('De 0,25x, para acompanhar cada movimento, a 10x.', 'From 0.25x, to follow every move, up to 10x.'), sim],
    [Palette, tr('Até {n} cores', 'Up to {n} colors', { n: MAX_CORES }), tr('Mais cores, mais regras e padrões mais complexos.', 'More colors, more rules and more complex patterns.'), sim],
    [Eye, tr('Modo daltônico', 'Color blind mode'), tr('Cores mais fáceis de diferenciar e regras com traço e sinal.', 'Colors that are easier to tell apart, and rules with dashes and signs.'), sim],
    [Link2, tr('Link e imagem', 'Link and image'), tr('Copie um link com as suas regras ou salve um PNG.', 'Copy a link with your rules or save a PNG.'), sim],
    [Keyboard, tr('Teclado e leitor de tela', 'Keyboard and screen reader'), tr('Tudo funciona sem mouse, e cada ação é anunciada.', 'Everything works without a mouse, and each action is announced.'), sim],
  ] as const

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

      <div className="guia-barra" role="group" aria-label={tr('Controles das simulações desta página', 'Controls for the simulations on this page')}>
        <BotaoPausa pausado={pausado} aoMudar={setPausado} />
        <Velocidade valor={velocidade} aoMudar={setVelocidade} />
      </div>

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
              <MiniSim {...vivo} matrix={M_CORES} colors={3} count={500} label={tr('Simulação ao vivo com 3 cores', 'Live simulation with 3 colors')} />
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
              <MiniSim {...vivo} matrix={tabela} colors={3} count={500} label={tr('Simulação ao vivo com uma tabela de regras', 'Live simulation with a rule table')} />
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
          <ForcaDistancia pausado={pausado} />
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
                {...vivo}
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

      <article className="guia-bloco">
        <div className="guia-txt">
          <h2>{tr('Puxar e empurrar', 'Pull and push')}</h2>
          <p>
            {tr(
              'Você também pode interferir. Arraste sobre a simulação para puxar as partículas; com o botão direito, elas fogem. Quando você solta, as regras refazem os padrões.',
              'You can step in too. Drag over the simulation to pull the particles; with the right button, they run away. When you let go, the rules rebuild the patterns.',
            )}
          </p>
          <div className="guia-seletor" role="group" aria-label={tr('O que arrastar faz', 'What dragging does')}>
            <button type="button" className="btn btn-fantasma" aria-pressed={!empurra} onClick={() => setEmpurra(false)}>
              {tr('Puxar', 'Pull')}
            </button>
            <button type="button" className="btn btn-fantasma" aria-pressed={empurra} onClick={() => setEmpurra(true)}>
              {tr('Empurrar', 'Push')}
            </button>
          </div>
        </div>
        <div className="guia-vis guia-vis-unico">
          <figure className="guia-mini">
            <div className="guia-quadro">
              <MiniLab
                {...vivo}
                empurra={empurra}
                matrix={M_PADROES[0]}
                colors={4}
                count={900}
                dica={tr('Setas movem a mira. Enter puxa, Shift+Enter empurra, Esc para', 'Arrows move the crosshair. Enter pulls, Shift+Enter pushes, Esc stops')}
                label={tr('Simulação para puxar e empurrar', 'Simulation to pull and push')}
              />
            </div>
            <figcaption>{pausado ? avisoPausa : tr('Teclado: Tab até a simulação, setas movem a mira, Enter puxa.', 'Keyboard: Tab to the simulation, arrows move the crosshair, Enter pulls.')}</figcaption>
          </figure>
        </div>
      </article>

      <article className="guia-bloco inverso">
        <div className="guia-txt">
          <h2>{tr('Colisão', 'Collision')}</h2>
          <p>
            {tr(
              'Sem colisão, várias partículas podem ocupar o mesmo lugar, e os grupos viram manchas. Com a colisão ligada, cada uma ocupa seu espaço, e o padrão cresce.',
              'Without collision, several particles can sit in the same place, and groups turn into blobs. With collision on, each one takes up its own space, and the pattern grows.',
            )}
          </p>
          <button type="button" role="switch" aria-checked={colisao} className="chave" onClick={() => setColisao(!colisao)}>
            <span>{tr('Colisão', 'Collision')}</span>
            <span className="trilho" aria-hidden="true" />
          </button>
        </div>
        <div className="guia-vis guia-vis-unico">
          <figure className="guia-mini">
            <div className="guia-quadro">
              <MiniSim
                {...vivo}
                colisao={colisao}
                tamanhoReal
                trail={0}
                rMax={0.14}
                matrix={M_COLISAO}
                colors={4}
                count={400}
                label={tr('Simulação ao vivo da colisão', 'Live collision simulation')}
              />
            </div>
            <figcaption>{pausado ? avisoPausa : tr('{n} partículas, em tamanho real', '{n} particles, at true size', { n: num(400) })}</figcaption>
          </figure>
        </div>
      </article>

      <BlocoInspecionar vivo={vivo} />

      <section className="guia-recursos">
        <h2>{tr('O que mais dá para fazer', 'What else you can do')}</h2>
        <ul>
          {recursos.map(([Icone, titulo, texto, href]) => (
            <li key={titulo}>
              <a href={href}>
                <Icone className="ico" aria-hidden="true" />
                <strong>{titulo}</strong>
                <span>{texto}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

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

// Modo Inspecionar numa mini-simulação; já abre com uma partícula selecionada.
function BlocoInspecionar({ vivo }: { vivo: { paused: boolean; velocidade: number } }) {
  const mapa = useRef<HTMLCanvasElement>(null)
  const sim = useRef<Sim2D | null>(null)
  const [insp] = useState(() => Object.assign(criarInspecao(2, false), { ativo: true }))
  const sortear = () => {
    const s = sim.current!, i = s.sortear()
    if (insp.tipo === 'particula') return insp.selecionar(i)
    const { pos } = s.estado()
    insp.selecionarArea([pos[i * 2], pos[i * 2 + 1], 0], RAIO_AREA)
  }

  return (
    <article className="guia-bloco">
      <div className="guia-txt">
        <h2>{tr('Por que ela se move?', 'Why does it move?')}</h2>
        <p>
          {tr(
            'A lupa mostra uma partícula de perto. Cada vizinha dentro do círculo puxa ou empurra um pouco. A seta branca é a soma de tudo: é para lá que a partícula acelera.',
            'The magnifier shows one particle up close. Each neighbor inside the circle pulls or pushes a little. The white arrow is the sum of everything: that is where the particle accelerates.',
          )}
        </p>
        <p className="guia-nota">
          {tr('Clique em outra partícula, ou escolha Área e arraste para marcar um grupo. Pause ou diminua a velocidade para ver melhor.', 'Click another particle, or choose Area and drag to mark a group. Pause or slow down to see it better.')}
        </p>
        <div className="guia-seletor">
          <button type="button" className="btn btn-fantasma" onClick={sortear}>
            <Shuffle className="ico" aria-hidden="true" />
            <span>{tr('Escolher outra', 'Pick another')}</span>
          </button>
        </div>
      </div>
      <div className="guia-vis guia-inspecao">
        <figure className="guia-mini">
          <div className="guia-quadro">
            <MiniLab
              {...vivo}
              insp={insp}
              mapa={mapa}
              onSim={(s) => {
                sim.current = s
                insp.selecionar(s.sortear())
              }}
              matrix={M_PADROES[0]} // continua em grupos pequenos; em Cobras, tudo vira um amontoado em 1 min
              colors={4}
              count={400}
              rMax={0.1}
              dot={2.2}
              trail={0}
              dica={tr('Setas movem a mira. Enter seleciona. Mais e menos mudam o raio da área', 'Arrows move the crosshair. Enter selects. Plus and minus change the area radius')}
              label={tr('Simulação para inspecionar', 'Simulation to inspect')}
            />
          </div>
          <figcaption>{tr('{n} partículas, ao vivo', '{n} particles, live', { n: num(400) })}</figcaption>
        </figure>
        <div className="guia-painel">
          <Inspecao insp={insp} mapa={mapa} dims={2} compacta />
        </div>
      </div>
    </article>
  )
}
