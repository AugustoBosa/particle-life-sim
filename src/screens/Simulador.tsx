import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Camera, ChevronDown, Hand, Link2, Move3d, Rotate3d, PanelRightClose, PanelRightOpen, Pause, Play, RotateCcw, ScanSearch, Shuffle, StepForward } from 'lucide-react'
import { daltonico, definirDaltonico } from '../cores'
import { num, tr } from '../i18n'
import { Fiacao } from '../components/Fiacao'
import { QuadroForcas, rotulo } from '../components/QuadroForcas'
import { CarrosselPresets, NOME } from '../components/CarrosselPresets'
import { Inspecao } from '../components/Inspecao'
import { Velocidade } from '../components/Velocidade'
import { Secao } from '../components/Secao'
import { MAX_CPU, MAX_GPU, NOMES_PRESETS, dims, useSimulador, type PresetNome } from '../useSimulador'
import { menosMovimento } from '../movimento.js'
import { DENSIDADE_REF, MAX_CORES } from '../physics.js'
import './Simulador.css'

// Campo deslizante. Sem `aoSoltar`: aplica a cada mudança (`aoMudar`).
// Com `aoSoltar`: mostra o rascunho enquanto arrasta e aplica só ao soltar (teclado ou ponteiro).
type AjusteProps = {
  nome: string
  valor: number
  min: number
  max: number
  step: number
  formato: (v: number) => string
  aoMudar?: (v: number) => void
  aoSoltar?: (v: number) => void
  log?: boolean // escala logarítmica (500 → 1.000.000); o valor é arredondado a 2 algarismos
}

// 2 algarismos significativos: 12.345 → 12.000, 487.000 → 490.000
const redondo = (v: number) => {
  const e = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1)
  return Math.round(v / e) * e
}

function Ajuste({ nome, valor, min, max, step, formato, aoMudar, aoSoltar, log }: AjusteProps) {
  const [rascunho, setRascunho] = useState<number | null>(null)
  const mostrado = rascunho ?? valor
  // com `log`, o input trabalha em log10 e o valor real é 10^x
  const de = (x: number) => (log ? Math.min(max, redondo(10 ** x)) : x)
  const para = (v: number) => (log ? Math.log10(v) : v)
  const [lo, hi] = [para(min), para(max)]
  const pct = ((para(mostrado) - lo) / (hi - lo)) * 100

  const soltar = (v: number) => {
    setRascunho(null)
    if (v !== valor) aoSoltar?.(v)
  }

  return (
    <label className="sim-ajuste">
      <span className="sim-ajuste-topo">
        <span>{nome}</span>
        {/* não é <output>: ele ficaria com o rótulo do <label> no lugar do slider */}
        <span className="num" aria-hidden="true">
          {formato(mostrado)}
        </span>
      </span>
      <input
        type="range"
        min={lo}
        max={hi}
        step={log ? 0.01 : step}
        value={para(mostrado)}
        aria-valuetext={formato(mostrado)}
        style={{ '--p': `${pct}%` } as CSSProperties}
        onChange={(e) => {
          const v = de(e.currentTarget.valueAsNumber)
          if (aoSoltar) setRascunho(v)
          else aoMudar?.(v)
        }}
        onPointerUp={(e) => aoSoltar && soltar(de(e.currentTarget.valueAsNumber))}
        onKeyUp={(e) => aoSoltar && soltar(de(e.currentTarget.valueAsNumber))}
      />
    </label>
  )
}

// atalhos de letras e números podem disparar com comandos de voz: dá para desligar
const CHAVE_ATALHOS = 'particle-life.atalhos'
function atalhosSalvos() {
  try {
    return localStorage.getItem(CHAVE_ATALHOS) !== '0'
  } catch {
    return true
  }
}

export function Simulador() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // a re-renderização vem do `versao` interno do hook a cada ação; não é preciso lê-lo aqui
  const fpsRef = useRef<HTMLElement>(null)
  const mapaRef = useRef<HTMLCanvasElement>(null) // vetores do modo Inspecionar
  const miraRef = useRef<HTMLDivElement>(null)
  const { params: p, acoes, gpu, usarGpu, placa, capacidade, insp, aoPuxar } = useSimulador(canvasRef, fpsRef, miraRef)
  const [atalhos, setAtalhos] = useState(atalhosSalvos)
  // anúncio para leitor de tela; a vez alterna um espaço final para repetir a mesma frase
  const [anuncio, setAnuncio] = useState({ texto: '', vez: 0 })
  const anunciar = (texto: string) => setAnuncio((a) => ({ texto, vez: a.vez + 1 }))
  const [presetAtual, setPresetAtual] = useState<PresetNome | null>(null)
  const [info, setInfo] = useState('')
  const [aviso, setAviso] = useState('')
  const [gaveta, setGaveta] = useState(false) // celular: gaveta inferior
  const [recolhido, setRecolhido] = useState(false) // desktop: painel escondido à direita
  const timerAviso = useRef(0)

  const aplicarPreset = (nome: PresetNome, matriz?: Float32Array) => {
    acoes.preset(nome, matriz)
    setPresetAtual(nome)
    anunciar(tr('Comportamento: {p}', 'Behavior: {p}', { p: NOME[nome]() }))
  }
  const editar = (i: number, j: number, delta: number) => {
    acoes.editar(i, j, delta)
    setPresetAtual(null)
    anunciar(rotulo(i, j, p.matrix[i * p.colors + j], p.colors))
  }
  const fixar = (i: number, j: number, valor: number) => {
    acoes.fixar(i, j, valor)
    setPresetAtual(null)
  }
  const sortear = () => {
    acoes.randomize()
    anunciar(tr('Regras sorteadas', 'Rules shuffled'))
    setPresetAtual(null)
  }
  const pausar = () => {
    acoes.alternarPausa()
    anunciar(p.paused ? tr('Pausado', 'Paused') : tr('Rodando', 'Running'))
  }
  const passo = () => {
    acoes.passo()
    anunciar(tr('Avançou um passo', 'Advanced one step'))
  }
  const resetar = () => {
    acoes.reset()
    anunciar(tr('Posições reiniciadas', 'Positions reset'))
  }
  aoPuxar.current = (s) =>
    anunciar(s > 0 ? tr('Puxando', 'Pulling') : s < 0 ? tr('Empurrando', 'Pushing') : tr('Parou', 'Stopped'))
  const inspecionar = (sim: boolean) => {
    acoes.inspecionar(sim)
    anunciar(sim ? tr('Modo Inspecionar ligado', 'Inspect mode on') : tr('Modo Inspecionar desligado', 'Inspect mode off'))
    if (sim) setRecolhido(false) // as opções ficam no painel
  }
  const avisar = (texto: string, ms = 2500) => {
    setAviso(texto)
    clearTimeout(timerAviso.current)
    timerAviso.current = window.setTimeout(() => setAviso(''), ms)
  }
  const copiar = async () => {
    const ok = await acoes.compartilhar()
    avisar(ok ? tr('Link copiado', 'Link copied') : tr('Link na barra de endereço', 'Link in the address bar'))
  }
  useEffect(() => {
    if (menosMovimento()) avisar(tr('Começou pausado: seu sistema pede menos movimento', 'Started paused: your system asks for less motion'), 6000)
    return () => clearTimeout(timerAviso.current)
  }, [])

  // atalhos no window; a função é trocada a cada render, então o listener lê sempre as ações atuais
  const atalho = useRef<(e: KeyboardEvent) => void>(() => {})
  atalho.current = (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
    if (!atalhos && /^[a-z0-9]$/i.test(e.key)) return
    const alvo = e.target as HTMLElement | null
    if (alvo?.closest('input, textarea, select, [contenteditable="true"]')) return
    // dentro do carrossel, setas/Home/End movem o foco dos cartões (não passo nem outra ação)
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) && alvo?.closest('.carrossel')) return
    if (document.querySelector('dialog[open]')) return
    // espaço num botão já dispara o clique dele: não duplica
    if (e.key === ' ' && alvo?.closest('button, a')) return
    if (e.key === 'Escape' && insp.ativo) {
      if (insp.temSelecao) insp.limpar()
      else inspecionar(false)
    } else if (e.key === 'i' || e.key === 'I') {
      inspecionar(!insp.ativo)
    } else if (e.key === ' ') {
      e.preventDefault()
      pausar()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      passo()
    } else if (e.key === 'r' || e.key === 'R') {
      resetar()
    } else if (e.key === 'm' || e.key === 'M') {
      sortear()
    } else if (/^[0-9]$/.test(e.key)) {
      // 1–9 e 0 = 10º
      const nome = NOMES_PRESETS[(Number(e.key) + 9) % 10]
      if (nome) aplicarPreset(nome)
    }
  }
  useEffect(() => {
    const ouvir = (e: KeyboardEvent) => atalho.current(e)
    window.addEventListener('keydown', ouvir)
    return () => window.removeEventListener('keydown', ouvir)
  }, [])

  const dicaInspecao = tr('Selecione no mapa · Shift+arrastar puxa · Esc limpa', 'Select on the map · Shift+drag pulls · Esc clears')

  // resumo que o leitor de tela lê ao chegar no mapa
  const fortes = Array.from(p.matrix, (v, k) => ({ v, i: Math.floor(k / p.colors), j: k % p.colors }))
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, 3)
  const descricao = [
    tr('{n} partículas · {c} cores · {d}', '{n} particles · {c} colors · {d}', { n: num(p.count), c: p.colors, d: dims === 3 ? '3D' : '2D' }),
    p.paused ? tr('Pausado', 'Paused') : tr('Rodando', 'Running'),
    presetAtual && tr('Comportamento: {p}', 'Behavior: {p}', { p: NOME[presetAtual]() }),
    tr('Regras mais fortes: {r}', 'Strongest rules: {r}', { r: fortes.map((f) => rotulo(f.i, f.j, f.v, p.colors)).join('; ') }),
    insp.ativo
      ? tr('Setas movem a mira. Enter seleciona. Mais e menos mudam o raio da área', 'Arrows move the crosshair. Enter selects. Plus and minus change the area radius')
      : tr('Setas movem a mira. Enter puxa, Shift+Enter empurra, Esc para', 'Arrows move the crosshair. Enter pulls, Shift+Enter pushes, Esc stops'),
    dims === 3 && tr('Shift+setas giram a câmera', 'Shift+arrows rotate the camera'),
  ]
    .filter(Boolean)
    .join('. ')

  const semGpu = !('gpu' in navigator) || (usarGpu && gpu === false)

  return (
    <section className="sim" aria-label={tr('Simulador', 'Simulator')}>
      <h1 className="sr">{tr('Simulador', 'Simulator')}</h1>
      {/* application: o leitor de tela entrega as setas e o Enter ao mapa */}
      <canvas
        key={usarGpu ? 'gpu' : 'cpu'}
        ref={canvasRef}
        className="sim-canvas"
        role="application"
        tabIndex={0}
        aria-label={tr('Mapa da simulação', 'Simulation map')}
        aria-describedby="sim-descricao"
      />
      <p id="sim-descricao" className="sr">
        {descricao}
      </p>
      <p className="sr" role="status">
        {anuncio.texto + (anuncio.vez % 2 ? '\u00a0' : '')}
      </p>
      <canvas ref={mapaRef} className="sim-vetores" aria-hidden="true" />
      <div ref={miraRef} className="sim-mira" aria-hidden="true" />
      <p className="sim-contador">
        {tr('{n} partículas · {c} cores · {d}', '{n} particles · {c} colors · {d}', {
          n: gpu === null ? '…' : num(p.count),
          c: p.colors,
          d: dims === 3 ? '3D' : '2D',
        })}
        {' · '}
        <span ref={fpsRef}>– FPS</span>
      </p>
      {/* 2D ↔ 3D recarrega a página (o renderer é outro) */}
      <nav className="sim-modo" aria-label={tr('Modo de visualização', 'View mode')}>
        <a href={location.pathname + '#/sim'} aria-current={dims === 2 ? 'page' : undefined}>
          2D
        </a>
        <a href={location.pathname + '?3d#/sim'} aria-current={dims === 3 ? 'page' : undefined}>
          3D
        </a>
      </nav>
      <button
        type="button"
        className={`btn btn-fantasma sim-recolher${recolhido ? ' recolhido' : ''}`}
        aria-expanded={!recolhido}
        aria-controls="sim-painel"
        aria-label={recolhido ? tr('Mostrar painel', 'Show panel') : tr('Esconder painel', 'Hide panel')}
        title={recolhido ? tr('Mostrar painel', 'Show panel') : tr('Esconder painel', 'Hide panel')}
        onClick={() => setRecolhido((r) => !r)}
      >
        {recolhido ? <PanelRightOpen className="ico" aria-hidden="true" /> : <PanelRightClose className="ico" aria-hidden="true" />}
      </button>
      {dims === 3 ? (
        <div className="sim-camera">
          <button type="button" className="btn btn-fantasma sim-inspecionar" aria-pressed={insp.ativo} onClick={() => inspecionar(!insp.ativo)}>
            <ScanSearch className="ico" aria-hidden="true" />
            <span>{tr('Inspecionar', 'Inspect')}</span>
          </button>
          <span>
            {insp.ativo
              ? dicaInspecao
              : p.empurrar
                ? tr('Arraste para puxar · botão direito empurra', 'Drag to pull · right button pushes')
                : tr('Arraste para girar · Shift+arrastar puxa · role para aproximar', 'Drag to rotate · Shift+drag pulls · scroll to zoom')}
          </span>
          <button
            type="button"
            className="btn btn-fantasma"
            aria-pressed={p.empurrar}
            onClick={() => acoes.definir('empurrar', !p.empurrar)}
          >
            {p.empurrar ? <Hand className="ico" aria-hidden="true" /> : <Rotate3d className="ico" aria-hidden="true" />}
            <span>{p.empurrar ? tr('Empurrar', 'Push') : tr('Girar', 'Rotate')}</span>
          </button>
          <button type="button" className="btn btn-fantasma" onClick={() => acoes.resetarCamera()}>
            <Move3d className="ico" aria-hidden="true" />
            <span>{tr('Câmera', 'Camera')}</span>
          </button>
        </div>
      ) : (
        <div className="sim-camera">
          <button type="button" className="btn btn-fantasma sim-inspecionar" aria-pressed={insp.ativo} onClick={() => inspecionar(!insp.ativo)}>
            <ScanSearch className="ico" aria-hidden="true" />
            <span>{tr('Inspecionar', 'Inspect')}</span>
          </button>
          <span>{insp.ativo ? dicaInspecao : tr('Arraste para puxar · botão direito empurra', 'Drag to pull · right button pushes')}</span>
        </div>
      )}
      <div className={`aviso${aviso ? ' on' : ''}`} role="status" aria-live="polite">
        {aviso}
      </div>

      <aside id="sim-painel" className={`sim-painel${gaveta ? ' aberta' : ''}${recolhido ? ' recolhido' : ''}`} inert={recolhido || undefined} aria-label={tr('Controles do simulador', 'Simulator controls')}>
        <button type="button" className="sim-alca" aria-expanded={gaveta} aria-controls="sim-corpo" onClick={() => setGaveta((g) => !g)}>
          <span className="sim-alca-grip" aria-hidden="true" />
          <span>{tr('Controles', 'Controls')}</span>
          <ChevronDown className="ico" aria-hidden="true" />
        </button>

        <div className="sim-painel-corpo" id="sim-corpo">
          {insp.ativo && (
            <Secao chave="inspecionar" titulo={tr('Inspecionar', 'Inspect')}>
              <Inspecao insp={insp} mapa={mapaRef} dims={dims} />
            </Secao>
          )}
          <Secao chave="controles" titulo={tr('Controles', 'Controls')}>
            <div className="sim-acoes">
              <button type="button" className="btn btn-primario sim-acao" onClick={pausar}>
                {p.paused ? <Play className="ico" aria-hidden="true" /> : <Pause className="ico" aria-hidden="true" />}
                <span>{p.paused ? tr('Continuar', 'Resume') : tr('Pausar', 'Pause')}</span>
              </button>
              <button type="button" className="btn btn-fantasma sim-acao" onClick={passo}>
                <StepForward className="ico" aria-hidden="true" />
                <span>{tr('Passo', 'Step')}</span>
              </button>
              <button type="button" className="btn btn-fantasma sim-acao" onClick={resetar}>
                <RotateCcw className="ico" aria-hidden="true" />
                <span>{tr('Resetar', 'Reset')}</span>
              </button>
              <button type="button" className="btn btn-fantasma sim-acao" onClick={sortear}>
                <Shuffle className="ico" aria-hidden="true" />
                <span>{tr('Sortear', 'Shuffle')}</span>
              </button>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={usarGpu && gpu !== false}
              disabled={semGpu}
              className="chave sim-gpu"
              onClick={() => {
                acoes.usarGpu(!usarGpu)
                anunciar(usarGpu ? tr('Usando o processador', 'Using the processor') : tr('Usando a GPU', 'Using the GPU'))
              }}
            >
              <span>
                {tr('Usar GPU', 'Use GPU')}
                <small>
                  {semGpu
                    ? tr('Indisponível: este navegador não dá acesso à placa de vídeo', 'Unavailable: this browser does not give access to the graphics card')
                    : !usarGpu
                      ? tr('Desligado: roda no processador, com até {n} partículas', 'Off: runs on the processor, with up to {n} particles', { n: num(MAX_CPU) })
                      : tr('Até {n} partículas', 'Up to {n} particles', { n: num(MAX_GPU) }) + (placa && ` · ${placa[0].toUpperCase()}${placa.slice(1)}`)}
                </small>
              </span>
              <span className="trilho" aria-hidden="true" />
            </button>
            <Velocidade valor={p.velocidade} aoMudar={(v) => acoes.definir('velocidade', v)} />
            <button type="button" className="btn btn-fantasma sim-copiar" onClick={copiar}>
              <Link2 className="ico" aria-hidden="true" />
              <span>{tr('Copiar link', 'Copy link')}</span>
            </button>
            <button type="button" className="btn btn-fantasma sim-copiar" onClick={() => acoes.captura()}>
              <Camera className="ico" aria-hidden="true" />
              <span>{tr('Salvar imagem', 'Save image')}</span>
            </button>
          </Secao>

          <Secao chave="regras" titulo={tr('Regras', 'Rules')}>
            <p className="sim-dica">
              {tr(
                'Linha: cor que reage. Coluna: cor que influencia. Clique soma 0,2 (subtrai, se "Toque inverte" estiver ligado). Botão direito subtrai 0,2.',
                'Row: color that reacts. Column: color that influences. Click adds 0.2 (subtracts if "Tap inverts" is on). Right click subtracts 0.2.',
              )}
            </p>
            <Fiacao
              className="sim-fiacao"
              matrix={p.matrix}
              colors={p.colors}
              editable
              subtract={p.subtract}
              onEdit={editar}
              onInfo={setInfo}
            />
            <p className="sim-leitura">
              {info}
            </p>
            <QuadroForcas matrix={p.matrix} colors={p.colors} subtract={p.subtract} onEdit={editar} onFix={fixar} />
          </Secao>

          <Secao chave="comportamentos" titulo={tr('Comportamentos', 'Behaviors')}>
            <CarrosselPresets colors={p.colors} ativo={presetAtual} aplicar={aplicarPreset} />
          </Secao>

          <Secao chave="ajustes" titulo={tr('Ajustes', 'Settings')}>
            <Ajuste
              nome={tr('Partículas', 'Particles')}
              valor={p.count}
              min={500}
              max={gpu ? MAX_GPU : MAX_CPU}
              step={500}
              log={!!gpu}
              formato={(v) => num(v)}
              aoSoltar={(v) => acoes.definir('count', v)}
            />
            <button type="button" role="switch" aria-checked={p.auto} className="chave sim-chave-auto" onClick={() => acoes.automatico(!p.auto)}>
              <span>
                {tr('Quantidade automática', 'Automatic amount')}
                <small>{tr('Ajusta as partículas à velocidade deste aparelho', 'Fits the particles to the speed of this device')}</small>
              </span>
              <span className="trilho" aria-hidden="true" />
            </button>
            {p.count > capacidade && (
              <p className="sim-dica">
                {tr('Acima de {n} pode ficar lento neste aparelho.', 'Above {n} it may run slowly on this device.', { n: num(capacidade) })}
              </p>
            )}
            {gpu && p.count > DENSIDADE_REF && (
              <p className="sim-dica">
                {tr(
                  'Acima de 10.000 o raio encolhe para manter a densidade: mais estruturas, menores.',
                  'Above 10,000 the radius shrinks to keep the density: more structures, smaller ones.',
                )}
              </p>
            )}
            <Ajuste
              nome={tr('Cores', 'Colors')}
              valor={p.colors}
              min={2}
              max={MAX_CORES}
              step={1}
              formato={(v) => num(v)}
              aoSoltar={(v) => {
                acoes.definir('colors', v)
                setPresetAtual(null)
              }}
            />
            <Ajuste
              nome={tr('Raio', 'Radius')}
              valor={p.rMax}
              min={0.02}
              max={0.3}
              step={0.01}
              formato={(v) => num(v, 2)}
              aoMudar={(v) => acoes.definir('rMax', v)}
            />
            <Ajuste
              nome={tr('Atrito (meia-vida)', 'Friction (half-life)')}
              valor={p.frictionHalfLife}
              min={0.005}
              max={0.2}
              step={0.005}
              formato={(v) => num(v, 3)}
              aoMudar={(v) => acoes.definir('frictionHalfLife', v)}
            />
            <Ajuste
              nome={tr('Força', 'Force')}
              valor={p.forceFactor}
              min={1}
              max={30}
              step={0.5}
              formato={(v) => num(v, 1)}
              aoMudar={(v) => acoes.definir('forceFactor', v)}
            />
            <Ajuste
              nome={tr('Rastro', 'Trail')}
              valor={p.trail}
              min={0}
              max={0.9}
              step={0.05}
              formato={(v) => num(v, 2)}
              aoMudar={(v) => acoes.definir('trail', v)}
            />

            <div className="sim-chaves">
              <button
                type="button"
                role="switch"
                aria-checked={p.colisao}
                className="chave"
                onClick={() => acoes.definir('colisao', !p.colisao)}
              >
                <span>
                  {tr('Colisão', 'Collision')}
                  <small>{tr('As partículas não se sobrepõem; alguns padrões mudam', 'Particles do not overlap; some patterns change')}</small>
                </span>
                <span className="trilho" aria-hidden="true" />
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={p.subtract}
                className="chave"
                onClick={() => acoes.definir('subtract', !p.subtract)}
              >
                <span>
                  {tr('Toque inverte', 'Tap inverts')}
                  <small>{tr('O clique na regra subtrai 0,2 e o toque na tela empurra', 'Clicking a rule subtracts 0.2 and touching the screen pushes')}</small>
                </span>
                <span className="trilho" aria-hidden="true" />
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={p.glow}
                className="chave"
                onClick={() => acoes.definir('glow', !p.glow)}
              >
                <span>
                  {tr('Brilho', 'Glow')}
                  <small>{tr('Realça as cores na tela', 'Makes the colors stand out on screen')}</small>
                </span>
                <span className="trilho" aria-hidden="true" />
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={daltonico}
                className="chave"
                onClick={() => definirDaltonico(!daltonico)}
              >
                <span>
                  {tr('Modo daltônico', 'Color blind mode')}
                  <small>{tr('Cores mais fáceis de diferenciar, melhor com até 6. Vale no app inteiro', 'Colors that are easier to tell apart, best with up to 6. Applies to the whole app')}</small>
                </span>
                <span className="trilho" aria-hidden="true" />
              </button>
            </div>
          </Secao>

          <Secao chave="atalhos" titulo={tr('Atalhos', 'Shortcuts')}>
            <button
              type="button"
              role="switch"
              aria-checked={atalhos}
              className="chave"
              onClick={() => {
                setAtalhos(!atalhos)
                try {
                  localStorage.setItem(CHAVE_ATALHOS, atalhos ? '0' : '1')
                } catch {
                  /* sem storage: vale só até recarregar */
                }
              }}
            >
              <span>
                {tr('Atalhos de letras e números', 'Letter and number shortcuts')}
                <small>{tr('Desligue se usar comandos de voz', 'Turn off if you use voice control')}</small>
              </span>
              <span className="trilho" aria-hidden="true" />
            </button>
            <p className="sim-dica">{tr('Sem mouse: chegue ao mapa com Tab e mova a mira com as setas.', 'Without a mouse: reach the map with Tab and move the crosshair with the arrows.')}</p>
            <ul className="sim-atalhos">
              <li>
                {tr('Pausar / continuar', 'Pause / resume')}
                <span className="sim-teclas">
                  <kbd>{tr('Espaço', 'Space')}</kbd>
                </span>
              </li>
              <li>
                {tr('Passo', 'Step')}
                <span className="sim-teclas">
                  <kbd aria-label={tr('seta para a direita', 'right arrow')}>→</kbd>
                </span>
              </li>
              <li>
                {tr('Resetar', 'Reset')}
                <span className="sim-teclas">
                  <kbd>R</kbd>
                </span>
              </li>
              <li>
                {tr('Sortear regras', 'Shuffle rules')}
                <span className="sim-teclas">
                  <kbd>M</kbd>
                </span>
              </li>
              <li>
                {tr('Puxar partículas', 'Pull particles')}
                <span className="sim-teclas">
                  {dims === 3 && <kbd>Shift</kbd>}
                  <kbd>{tr('arrastar', 'drag')}</kbd>
                  <kbd>Enter</kbd>
                </span>
              </li>
              <li>
                {tr('Empurrar partículas', 'Push particles')}
                <span className="sim-teclas">
                  {dims === 3 && <kbd>Shift</kbd>}
                  <kbd>{tr('botão direito', 'right button')}</kbd>
                  <kbd>Shift+Enter</kbd>
                </span>
              </li>
              {dims === 3 && (
                <li>
                  {tr('Girar e aproximar a câmera', 'Rotate and zoom the camera')}
                  <span className="sim-teclas">
                    <kbd>Shift+←→↑↓</kbd>
                    <kbd>+ −</kbd>
                  </span>
                </li>
              )}
              <li>
                {tr('Inspecionar forças', 'Inspect forces')}
                <span className="sim-teclas">
                  <kbd>I</kbd>
                </span>
              </li>
              <li>
                {tr('Presets', 'Presets')}
                <span className="sim-teclas">
                  {NOMES_PRESETS.slice(0, 10).map((_, k) => (
                    <kbd key={k}>{(k + 1) % 10}</kbd>
                  ))}
                </span>
              </li>
            </ul>
          </Secao>
        </div>
      </aside>
    </section>
  )
}
