# Design

Mundo visual: **escuro + diagrama de fiação** (mock-up E1, escolhido em 2026-11-28; fusão do "padrão" D com a matriz-circuito de C — ver `docs/redesign/directions.md`). A simulação é sempre a protagonista; a regra (matriz) é mostrada como fiação viva.

## Tokens (`src/styles.css`)

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#0D1117` | fundo de tudo e da simulação |
| `--surface` / `--surface-solid` | `rgba(22,27,34,.85)` / `#161B22` | painel, caixas translúcidas |
| `--border` | `#30363D` | bordas, fio fraco, trilho |
| `--text` / `--text-2` / `--muted` | `#E6EDF3` / `#C9D1D9` / `#8B949E` | texto |
| `--accent` | `#8B7CF6` | ação primária, foco, slider |
| `--pos` / `--neg` | `#4ADE80` / `#FF5C7A` | atrai / repele (fios, quadro de forças) |
| `--font` | Inter Variable (auto-hospedada) | tudo |

Espécies (sempre nesta ordem; `src/cores.ts` e `PALETTE` em `src/render.js`):
`#FF5C7A #4ADE80 #60A5FA #FACC15 #C084FC #22D3EE #FB923C #F1F5F9` (rosa, verde, azul, amarelo, lilás, ciano, laranja, branco).

## Componentes

- **Fiação** (`components/Fiacao.tsx`): nós em círculo, fio i→j curvo, laço para i→i. Verde atrai, vermelho repele, espessura e opacidade = |valor|, |v| < 0,15 = fio cinza fino. Rótulos fora do laço com contorno da cor do fundo. Hover/foco num nó acende só os fios dele. Fios acendem em sequência ao montar (`animate`).
- **Quadro de forças** (`components/QuadroForcas.tsx`): compacto = só cores; expandido (`<dialog>`) = valores editáveis −1..1.
- **Comportamentos** (`components/CarrosselPresets.tsx`): carrossel de 2 cartões com mini-sim viva; hover mostra a fiação.
- **Seção** (`components/Secao.tsx`): cabeçalho-botão com chevron, estado salvo.
- Botões `.btn-primario` (violeta chapado) e `.btn-fantasma` (borda), raio 10px; chave `.chave`; slider com trilho preenchido por `--p`.

## Layout

- Nav fixa (60px; 104px no celular, com links em linha própria).
- PC: tela inteira sempre. Início = sim de fundo + texto à esquerda + fiação à direita. Guia = blocos de largura total alternando lados. Simulador = sim em tela cheia + painel translúcido de 380px à direita.
- Celular (≤ 600px): uma coluna; o painel do simulador vira gaveta inferior.

## Movimento

Um momento autoral: fios acendendo (stroke-dashoffset). Mini-sims decorativas pausam com `prefers-reduced-motion` e fora da tela.
