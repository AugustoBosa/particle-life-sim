import { useEffect, useState } from 'react'
import { Orbit } from 'lucide-react'
import { tr } from './i18n'
import { SeletorIdioma } from './components/SeletorIdioma'
import { Inicio } from './screens/Inicio'
import { Guia } from './screens/Guia'
import { Simulador } from './screens/Simulador'

export type Tela = 'inicio' | 'guia' | 'sim'

// Rotas por hash (GitHub Pages é estático): #/ início, #/guia, #/sim. Link antigo #c=… abre o simulador.
export const telaDoHash = (h: string): Tela =>
  h.startsWith('#/guia') ? 'guia' : h.startsWith('#/sim') || /[#&]c=/.test(h) ? 'sim' : 'inicio'
export const href = (t: Tela) => (t === 'inicio' ? '#/' : `#/${t}`)

export function App() {
  const [tela, setTela] = useState<Tela>(() => telaDoHash(location.hash))

  useEffect(() => {
    const mudou = () => {
      setTela(telaDoHash(location.hash))
      scrollTo(0, 0)
    }
    addEventListener('hashchange', mudou)
    return () => removeEventListener('hashchange', mudou)
  }, [])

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
          <SeletorIdioma />
        </div>
      </header>
      <main id="conteudo">
        {tela === 'inicio' && <Inicio />}
        {tela === 'guia' && <Guia />}
        {tela === 'sim' && <Simulador />}
      </main>
    </>
  )
}
