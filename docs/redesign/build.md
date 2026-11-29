# Construção — direção escolhida: E1 (padrão escuro + fiação) com ajustes do usuário

Referência visual: `mockups/e1-fiacao-painel.html` (abrir em `npm run dev` → `/mockups/e1-fiacao-painel.html`). Reaproveite layout, espaçamentos e CSS dele, adaptando para React.

## Ajustes pedidos pelo usuário (obrigatórios)
1. **Rótulos da fiação legíveis** — já resolvido em `src/components/Fiacao.tsx` (rótulo fora do laço + contorno). Use sempre esse componente.
2. **Presets mostram o comportamento** (mini-sim viva) e, **ao passar o mouse/focar, mostram a fiação** do preset por cima. Há mais presets agora (`src/presets.js`: 8). Para não ocupar a coluna, **carrossel** horizontal (scroll-snap + botões anterior/próximo).
3. **Quadro de forças** (tabela N×N) no painel: **só cores** (verde/vermelho com intensidade, sem números). Botão **expandir** abre a versão grande com **valores**, e nela cada célula é **editável** (campo numérico −1..1 com passo 0,05, além do clique ±0,2).
4. **Seções do painel lateral colapsáveis** (cabeçalho-botão com `aria-expanded`, chevron).
5. **Guia** ("Como funciona"): manter animações, mini-sims e fiação de cada bloco; e uma **animação de força × distância**: zoom em DUAS partículas, a distância entre elas varia, um **gráfico da força em tempo real** com um marcador na distância atual; durante a explicação **troca as cores e o valor da regra** (atração forte, repulsão, neutra…).

## Peças prontas (não reescreva; leia antes)
- `src/styles.css` — tokens (`--bg`, `--surface`, `--accent`, `--pos`, `--neg`, `--font`, `--nav-h`, `--gutter`…), nav, `.btn .btn-primario .btn-fantasma`, slider (`input[type=range]` com `style={{'--p': '40%'}}`), chave (`.chave` + `.trilho`), `kbd`, `.aviso`.
- `src/i18n.ts` — **todo texto visível passa por `tr('português', 'English')`** (literais diretos, nada de variável no lugar das strings; valores com `{marcador}` + vars). `num(n, casas)` formata números no idioma.
- `src/cores.ts` — `CORES`, `nomeCor(k)`, `ATRAI`, `REPELE`, `FRACA`, `FUNDO`, `clamp1`.
- `src/components/Fiacao.tsx` — diagrama (props: matrix, colors, editable, subtract, onEdit(i,j,delta), animate, labels, onInfo). `fmt(v)` formata regra (+0,40).
- `src/components/MiniSim.tsx` — sim 2D em canvas que preenche o pai (props: matrix, colors, count, rMax, dot, trail, decorative, paused, onSim, label).
- `src/useSimulador.ts` — simulação principal Three.js: `const { params, acoes, versao } = useSimulador(canvasRef)`; `acoes`: reset, randomize, preset(nome), definir(chave, valor), editar(i,j,delta), fixar(i,j,valor), alternarPausa, passo, compartilhar(). `NOMES_PRESETS`, `dims`.
- `src/presets.js` — `PRESETS[nome](n)`; nomes: aglomerados, cobras, orbitas, caca, celulas, espirais, cristais, nuvem.
- `src/physics.js` — `force(r, a)` e `BETA` (curva de força; r = distância/raio).
- Ícones: `lucide-react` (já instalado). Nada de emoji.

## Regras
- PC usa a tela inteira (nada de coluna central estreita). Celular ≤ 600px sem scroll horizontal.
- Proibido: rótulo pequeno acima de título (eyebrow), numeração 01/02/03, texto com gradiente, borda esquerda colorida grossa, sombra dura sem blur.
- Acessível: foco visível, botões reais, `aria-label` em controles só com ícone, `prefers-reduced-motion` respeitado.
- CSS de cada tela em arquivo ao lado (`Tela.css`), importado pelo `.tsx`. Classes em português, prefixadas pela tela para não colidir.
- TypeScript estrito: `npx tsc -p .` precisa passar.
