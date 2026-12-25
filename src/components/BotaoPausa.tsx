import { Pause, Play } from 'lucide-react'
import { tr } from '../i18n'

// Pausa das simulações do Início e do Guia.
export function BotaoPausa({ pausado, aoMudar }: { pausado: boolean; aoMudar: (v: boolean) => void }) {
  const Icone = pausado ? Play : Pause
  return (
    <button type="button" className="btn btn-fantasma" onClick={() => aoMudar(!pausado)}>
      <Icone className="ico" aria-hidden="true" />
      <span>{pausado ? tr('Continuar', 'Resume') : tr('Pausar', 'Pause')}</span>
    </button>
  )
}
