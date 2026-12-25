import { useEffect, useState } from 'react'
import { ArrowRight, Shuffle } from 'lucide-react'
import { Fiacao } from '../components/Fiacao'
import { MiniTabela, rotulo } from '../components/QuadroForcas'
import { BotaoPausa } from '../components/BotaoPausa'
import { menosMovimento } from '../movimento.js'
import { MiniSim } from '../components/MiniSim'
import { NOME } from '../components/CarrosselPresets'
import { NOMES_PRESETS, type PresetNome } from '../useSimulador'
import { PRESETS } from '../presets.js'
import { clamp1 } from '../cores'
import { tr } from '../i18n'
import './Inicio.css'

const N = 6

export function Inicio() {
  // Lagartas continua espalhado; Cobras vira um amontoado só em segundos, e o fundo caía de 60 para 10 FPS
  const [matriz, setMatriz] = useState<Float32Array>(() => PRESETS.lagartas(N))
  const [pausado, setPausado] = useState(menosMovimento)
  const calmo = menosMovimento()
  useEffect(() => {
    if (calmo) setPausado(true)
  }, [calmo])
  const [leitura, setLeitura] = useState('')
  const [preset, setPreset] = useState<PresetNome>('lagartas')

  // cópia nova a cada edição: a MiniSim recebe a matriz nova e aplica na simulação viva
  const editar = (i: number, j: number, delta: number) => {
    const nova = Float32Array.from(matriz)
    nova[i * N + j] = clamp1(nova[i * N + j] + delta)
    setMatriz(nova)
    setLeitura(rotulo(i, j, nova[i * N + j], N))
  }

  // sorteia entre os comportamentos prontos, sem repetir o atual
  const sortear = () => {
    const outros = NOMES_PRESETS.filter((n) => n !== preset)
    const nome = outros[Math.floor(Math.random() * outros.length)]
    setPreset(nome)
    setMatriz(PRESETS[nome](N))
    setLeitura(tr('Comportamento: {p}', 'Behavior: {p}', { p: NOME[nome]() }))
  }

  return (
    <section className="inicio" aria-label={tr('Início', 'Home')}>
      <div className="inicio-sim" aria-hidden="true">
        {/* key: comportamento novo começa do zero, com todas as partículas */}
        <MiniSim key={preset} matrix={matriz} colors={N} count={3000} rMax={0.045} dot={1.6} trail={0.25} paused={pausado} label={tr('Simulação de fundo', 'Background simulation')} />
      </div>
      <div className="inicio-scrim" aria-hidden="true" />

      <div className="inicio-texto">
        <h1>Particle Life</h1>
        <p className="inicio-lead">{tr('Regras simples. Comportamento vivo.', 'Simple rules. Living behavior.')}</p>
        <p className="inicio-nota">
          {tr(
            'Partículas de cores diferentes se atraem ou se repelem por uma tabela de regras. Dessas regras surgem aglomerados, cobras e órbitas, sem que ninguém os desenhe.',
            'Particles of different colors attract or repel each other through a table of rules. Clusters, snakes and orbits emerge from these rules, without anyone drawing them.',
          )}
        </p>
        <div className="inicio-acoes">
          <a className="btn btn-primario" href="#/sim">
            {tr('Abrir simulador', 'Open simulator')}
            <ArrowRight className="ico" aria-hidden="true" />
          </a>
          <a className="btn btn-fantasma" href="#/guia">
            {tr('Como funciona?', 'How does it work?')}
          </a>
        </div>
      </div>

      <div className="inicio-caixa">
        <Fiacao matrix={matriz} colors={N} editable animate onEdit={editar} onInfo={setLeitura} className="inicio-fiacao" />
        <MiniTabela matrix={matriz} colors={N} onEdit={editar} />
        <p className="inicio-leitura" aria-live="polite">
          {leitura || tr('Passe o cursor numa cor. Clique num fio para mudar a regra.', 'Hover over a color. Click a wire to change the rule.')}
        </p>
        <div className="inicio-controles">
          <BotaoPausa pausado={pausado} aoMudar={setPausado} />
          <button type="button" className="btn btn-fantasma" onClick={sortear}>
            <Shuffle className="ico" aria-hidden="true" />
            {tr('Sortear regras', 'Shuffle rules')}
          </button>
        </div>
      </div>
    </section>
  )
}
