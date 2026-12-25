import type { ReactNode } from 'react'

// Chave liga/desliga; os estilos estão em styles.css (.chave).
type Props = { ligada: boolean; aoMudar: () => void; titulo: string; dica?: ReactNode; disabled?: boolean; className?: string }

export function Chave({ ligada, aoMudar, titulo, dica, disabled, className = '' }: Props) {
  return (
    <button type="button" role="switch" aria-checked={ligada} disabled={disabled} className={`chave ${className}`} onClick={aoMudar}>
      <span>
        {titulo}
        {dica && <small>{dica}</small>}
      </span>
      <span className="trilho" aria-hidden="true" />
    </button>
  )
}
