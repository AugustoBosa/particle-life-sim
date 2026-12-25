import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Orbit } from 'lucide-react'
import { tr } from './i18n'
import { acesso, ouvirAcesso } from './acesso'
import { daltonico, ouvirDaltonico } from './cores'
import { MenuAcesso } from './components/MenuAcesso'
import { SeletorIdioma } from './components/SeletorIdioma'
import { Inicio } from './screens/Inicio'
import { Guia } from './screens/Guia'
import { Simulador } from './screens/Simulador'

export type Tela = 'inicio' | 'guia' | 'sim'

// Rotas por hash (GitHub Pages é estático): #/ início, #/guia, #/sim. Link antigo #c=… abre o simulador.
const telaDoHash = (h: string): Tela =>
  h.startsWith('#/guia') ? 'guia' : h.startsWith('#/sim') || /[#&]c=/.test(h) ? 'sim' : 'inicio'
const href = (t: Tela) => (t === 'inicio' ? '#/' : `#/${t}`)

export function App() {
  const [tela, setTela] = useState<Tela>(() => telaDoHash(location.hash))
  const [link, setLink] = useState(0) // link com configuração aberto nesta aba: o simulador recomeça com ela
  useSyncExternalStore(ouvirDaltonico, () => daltonico) // trocar o modo redesenha todas as telas
  useSyncExternalStore(ouvirAcesso, () => acesso)

  useEffect(() => {
    const mudou = () => {
      setTela(telaDoHash(location.hash))
      if (/[?#&]c=/.test(location.hash)) setLink((n) => n + 1)
      scrollTo(0, 0)
    }
    addEventListener('hashchange', mudou)
    return () => removeEventListener('hashchange', mudou)
  }, [])

  // ao trocar de tela, o foco vai para o conteúdo novo (no carregamento, não)
  const conteudo = useRef<HTMLElement>(null)
  const telaFocada = useRef(tela)
  useEffect(() => {
    if (telaFocada.current !== tela) conteudo.current?.focus()
    telaFocada.current = tela
  }, [tela])

  useEffect(() => {
    document.title =
      tela === 'guia' ? tr('Como funciona · Particle Life', 'How it works · Particle Life')
      : tela === 'sim' ? tr('Simulador · Particle Life', 'Simulator · Particle Life')
      : 'Particle Life'
  }, [tela])

  const links: [Tela, string][] = [
    ['inicio', tr('Início', 'Home')],
    ['guia', tr('Como funciona', 'How it works')],
    ['sim', tr('Simulador', 'Simulator')],
  ]

  return (
    <>
      <a
        className="pular btn btn-primario"
        href="#conteudo"
        onClick={(e) => {
          e.preventDefault() // o hash é a rota
          conteudo.current?.focus()
        }}
      >
        {tr('Pular para o conteúdo', 'Skip to content')}
      </a>
      <header className="nav">
        <a className="marca" href="#/">
          <Orbit className="ico" aria-hidden="true" />
          Particle Life
        </a>
        <nav className="links" aria-label={tr('Principal', 'Main')}>
          {links.map(([t, nome]) => (
            <a key={t} href={href(t)} aria-current={tela === t ? 'page' : undefined}>
              {nome}
            </a>
          ))}
        </nav>
        <div className="nav-ferramentas">
          <MenuAcesso />
          <SeletorIdioma />
        </div>
      </header>
      <main id="conteudo" ref={conteudo} tabIndex={-1} aria-label={links.find(([t]) => t === tela)![1]}>
        {tela === 'inicio' && <Inicio />}
        {tela === 'guia' && <Guia />}
        {tela === 'sim' && <Simulador key={link} />}
      </main>
    </>
  )
}
