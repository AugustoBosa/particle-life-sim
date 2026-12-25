import { useEffect, useRef, useState } from 'react'
import { Accessibility } from 'lucide-react'
import { acesso, definirAcesso } from '../acesso'
import { daltonico, definirDaltonico } from '../cores'
import { tr } from '../i18n'
import './MenuAcesso.css'

// Acessibilidade ao lado do idioma, em todas as telas: vale no app inteiro e fica salvo.
export function MenuAcesso() {
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => !raiz.current?.contains(e.target as Node) && setAberto(false)
    addEventListener('pointerdown', fora)
    return () => removeEventListener('pointerdown', fora)
  }, [aberto])

  const nome = tr('Acessibilidade', 'Accessibility')
  const opcoes: [boolean, (v: boolean) => void, string, string][] = [
    [daltonico, definirDaltonico, tr('Modo daltônico', 'Color blind mode'), tr('Cores mais fáceis de diferenciar, melhor com até 6', 'Colors that are easier to tell apart, best with up to 6')],
    [acesso.contraste, (v) => definirAcesso('contraste', v), tr('Mais contraste', 'More contrast'), tr('Painéis opacos e contornos fortes', 'Opaque panels and strong outlines')],
    [acesso.movimento, (v) => definirAcesso('movimento', v), tr('Menos movimento', 'Less motion'), tr('Início e simulador começam pausados', 'Home and simulator start paused')],
  ]
  return (
    <div
      className="acesso"
      ref={raiz}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && aberto) {
          setAberto(false)
          botao.current?.focus()
        }
      }}
    >
      <button ref={botao} type="button" className="idioma-botao" aria-expanded={aberto} aria-label={nome} title={nome} onClick={() => setAberto(!aberto)}>
        <Accessibility className="ico" aria-hidden="true" />
      </button>
      {aberto && (
        <div className="acesso-lista" role="group" aria-label={nome}>
          {opcoes.map(([ligado, definir, titulo, dica]) => (
            <button key={titulo} type="button" role="switch" aria-checked={ligado} className="chave" onClick={() => definir(!ligado)}>
              <span>
                {titulo}
                <small>{dica}</small>
              </span>
              <span className="trilho" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
