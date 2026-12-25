import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { ler, salvar } from '../guardado'
import './Secao.css'

// Seção colapsável do painel. `chave` identifica a seção no localStorage (o título muda com o idioma).
type Props = {
  titulo: string
  chave: string
  children: ReactNode
}

export function Secao({ titulo, chave, children }: Props) {
  const [aberta, setAberta] = useState(() => ler(`secao.${chave}`) !== '0')
  const corpo = useId()

  const alternar = () => {
    const nova = !aberta
    setAberta(nova)
    salvar(`secao.${chave}`, nova ? '1' : '0')
  }

  return (
    <section className="secao">
      <h2 className="secao-titulo">
        <button
          type="button"
          className="secao-cabeca"
          aria-expanded={aberta}
          aria-controls={aberta ? corpo : undefined}
          onClick={alternar}
        >
          <span>{titulo}</span>
          <ChevronDown className="ico secao-seta" aria-hidden="true" />
        </button>
      </h2>
      {aberta && (
        <div id={corpo} className="secao-corpo">
          {children}
        </div>
      )}
    </section>
  )
}
