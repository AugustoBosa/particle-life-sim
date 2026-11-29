import { useEffect, useState } from 'react'
import { Box, Orbit } from 'lucide-react'
import { tr } from './i18n'
import { SeletorIdioma } from './components/SeletorIdioma'
import { Inicio } from './screens/Inicio'
import { Guia } from './screens/Guia'
import { Simulador } from './screens/Simulador'
import { dims } from './useSimulador'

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
  // 2D ↔ 3D recarrega a página (o renderer é outro); mantém a configuração do link
  const outroModo = (dims === 3 ? location.pathname : location.pathname + '?3d') + '#/sim'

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
          <a className="nav-botao" href={outroModo} title={dims === 3 ? tr('Voltar para 2D', 'Back to 2D') : tr('Abrir em 3D', 'Open in 3D')}>
            <Box className="ico" aria-hidden="true" />
            {dims === 3 ? '2D' : '3D'}
          </a>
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
