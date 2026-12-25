import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

// Menu suspenso da barra: fecha com clique fora ou Esc (que devolve o foco ao botão).
export function useMenu() {
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => !raiz.current?.contains(e.target as Node) && setAberto(false)
    addEventListener('pointerdown', fora)
    return () => removeEventListener('pointerdown', fora)
  }, [aberto])
  const teclar = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !aberto) return
    e.preventDefault() // o Esc só fecha o menu: não chega aos atalhos do simulador
    setAberto(false)
    botao.current?.focus()
  }
  return { aberto, setAberto, raiz, botao, teclar }
}
