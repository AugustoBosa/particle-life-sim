# Direções visuais — mock-ups para escolha

Seed impeccable: `1a588c8b` (mode experience). Lista própria ordenada por ressonância:
1. Lâmina de microscópio (histologia) · 2. Carta celeste gravada · 3. Cartaz suíço · 4. Caderno de campo de naturalista ·
5. Papel milimetrado de laboratório · 6. Placa de Petri / ágar · **7. Impressão risográfica de livro didático** ← sorteada.

Veredito dos challengers sorteados:
- **Circuito homem-máquina** (linhas de sinal em grade): *competitivo* (ganha em clareza: a matriz vira um diagrama de fiação onde verde = atrai, vermelho = repele). Vira a direção C.
- Zine desenhado à mão: *recusado*. Disciplina doada à A: **cada conceito tem uma anotação desenhada apontando a coisa viva** (seta + rótulo sobre a mini-sim).
- Teletexto: *recusado*. Disciplina doada: **atalhos de teclado** (1/2/3 presets, espaço pausa, R reseta, M randomiza) visíveis no painel.
- Catálogo de brinquedos: *recusado*. Disciplina doada: **presets como grade densa de borda a borda**, cada célula com uma mini-prévia viva, não um select.
- Calendário de conserva / neon: *recusados*, sem doação.

---

## Regras comuns a TODOS os mock-ups

- Um arquivo HTML só, em `mockups/<nome>.html`, com `<style>` e `<script type="module">` inline. Pode importar `./sim2d.js` (helper pronto: `createSim`, `PRESETS`, `randomMatrix`). Leia `mockups/sim2d.js` antes.
- Fontes via Google Fonts `<link>` (só no mock-up; o app final vai hospedar as fontes).
- **Três telas** no mesmo arquivo, trocadas por navegação real (hash `#inicio`, `#sobre`, `#sim`; JS mostra uma `<section>` por vez). Nav sempre visível.
  - **Início**: simulação viva ocupando a tela toda + título "Particle Life" + frase curta ("Regras simples. Comportamento vivo.") + ações "Abrir simulador" e "O que é isto?" + seletor de idioma + link 3D.
  - **Sobre** (o que é particle life e emergência): 4 blocos — *Partículas e cores*, *A matriz de regras*, *Atrair e repelir* (curva de força: repele muito de perto, depois atrai/repele conforme a matriz, zero longe), *Emergência* (aglomerados, cobras, órbitas surgem sem ninguém programá-los). Cada bloco tem texto curto (máx. 60 palavras) + uma mini-sim viva (canvas com `createSim`, 300–600 partículas, `decorative: true`). PC: texto e sim lado a lado, alternando lados, usando a largura toda. Celular: empilhado.
  - **Simulador**: sim em tela cheia (canvas cobrindo tudo) + painel com TODOS os controles: partículas (500–20000), cores (2–8), raio, atrito, força, rastro, brilho, toque diminui, pausar, passo, resetar, randomizar matriz, presets (aglomerados, cobras, órbitas) como grade de prévias, copiar link, 2D/3D, + editor de matriz N×N clicável (clique +0,2, botão direito −0,2) desenhado na linguagem da direção. Controles precisam funcionar de verdade contra `sim.params` / métodos do helper (rastro/brilho/3D/copiar podem ser só visuais).
- **Tela inteira sempre.** PC (≥ 1024px): nada de coluna central estreita; grids de largura total, painel lateral fixo no simulador. Celular (≤ 600px): painel do simulador vira gaveta inferior (abre/fecha), nav compacta, nada transborda na horizontal.
- Seletor de idioma visível com: Português, English, Español, Français, Deutsch, Italiano (só visual; textos em pt-BR).
- Ícones: SVG próprio, traço único e consistente. Nada de emoji/unicode como ícone.
- Proibido: rótulo pequeno acima de título (eyebrow/kicker), números de seção 01/02/03, texto em gradiente, glass decorativo, borda esquerda colorida grossa em cards, cards iguais de ícone+título+texto como estrutura, sombra dura sem blur.
- Contraste AA. Foco de teclado visível e com a cor da direção. Estilizar `::selection`, scrollbar, `accent-color`/sliders.
- `prefers-reduced-motion`: mini-sims decorativas começam pausadas (o helper faz isso com `decorative: true`).
- Paleta de partículas: exatamente as 8 cores da ficha, na ordem dada.

---

## A — Risografia de livro didático (direção sorteada, lidera)

**Tese:** a simulação impressa em risografia: cada espécie é uma tinta de cor pura sobre papel, e onde partículas se sobrepõem as tintas se misturam (multiply), como na impressão real. Recusa o "preto com neon" de todo simulador.

**Cena física:** sala de aula clara ou celular à luz do dia → **fundo claro**.

**Paleta**
- Papel: `#E9E8E3` (cinza reciclado frio, NÃO creme). Papel mais escuro para painéis: `#DCDAD3`.
- Tinta preta de texto: `#1D1D1B`.
- Tintas riso (partículas, nesta ordem): rosa fluorescente `#FF48B0`, azul médio `#0078BF`, amarelo `#FFE800`, verde `#00A95C`, laranja `#FF6C2F`, roxo `#765BA7`, teal `#00838A`, vermelho-tijolo `#C8102E`.
- Ação primária: bloco chapado `#0078BF` com texto papel; secundária: contorno preto 2px.

**Material:** papel + tinta. Partículas com `blend: 'multiply'`, `alpha: 0.85`, `dot: 2.4`. Título "PARTICLE LIFE" impresso duas vezes sobrepostas (rosa e azul, `mix-blend-mode: multiply`, deslocadas 3–4px) = registro fora de esquadro da riso. Sem texturas CSS de ruído.

**Tipo:** display **"Anybody"** (largura 120–150, peso 800–900, caixa alta) ; texto **"Atkinson Hyperlegible"** 17–18px. Números dos sliders em tabular-nums.

**Início (PC):** sim viva cobre 100% da viewport. Título gigante (até 6rem… use `clamp(3rem, 9vw, 9rem)` limitado a não quebrar) sangrando pela largura no terço inferior esquerdo, sobreimpresso rosa/azul. À direita, um bloco "ficha" em papel escuro com a frase, os 2 botões e uma mini-matriz 6×6 viva (as mesmas regras da sim de fundo). Nav no topo: marca à esquerda, Início · Sobre · Simulador · idioma · 3D à direita.
**Sobre:** cada bloco = faixa de largura total; sim de um lado (≈55%), texto do outro, alternando. **Anotação desenhada** (doação do zine): uma seta SVG simples em tinta rosa apontando para algo na mini-sim com um rótulo curto ("estas se atraem").
**Simulador (PC):** sim em tela cheia; painel fixo à direita (≈360px) como ficha impressa: matriz grande no topo (células = quadrados de tinta; positivo = tinta verde sólida proporcional, negativo = tinta rosa, cabeçalhos = gotas da tinta da espécie), sliders com trilho preto fino e polegar quadrado de tinta, presets como grade 3 colunas de mini-prévias vivas, atalhos de teclado listados.
**Celular:** nav vira barra superior compacta; painel = gaveta inferior com alça.
**Risco honesto:** multiply em fundo claro deixa o brilho (aditivo) sem sentido → no app, "brilho" vira "sobreposição de tinta".

---

## B — Lâmina de microscópio (pick do impeccable, topo da minha lista)

**Tese:** olhar pela ocular: as partículas são células coradas numa lâmina sobre uma mesa de luz. Emergência = vida aparecendo no campo do microscópio. Risco: é a metáfora "vida" mais óbvia.

**Cena física:** mesa de luz de laboratório, claro e frio → **fundo claro**.

**Paleta**
- Mesa de luz: `#EEF2F5`; vidro/lâmina: `#F8FAFB`; borda de vidro `#C9D3DB`.
- Texto: `#1F2A33`; secundário `#4E5D6A`.
- Corantes (partículas, nesta ordem): hematoxilina `#4B2C6F`, eosina `#E0668C`, magenta `#B0246E`, azul de metileno `#2F5DA8`, safranina `#B3213B`, verde-luz `#5E9E52`, laranja G `#D98324`, iodo `#7A5230`.
- Ação primária: `#4B2C6F` com texto branco.

**Material:** vidro e luz. Sim com `blend: 'multiply'`, `alpha: 0.75`, `dot: 2.6`. No simulador, campo de visão **circular** grande (círculo recortado com `clip-path: circle()` sobre o canvas que ocupa a área toda, o resto da tela em tom de mesa de luz) com **retículo** (linhas finas cruzadas) e **barra de escala** no canto ("0,05 = raio"). Etiqueta de lâmina: retângulo branco com borda fina no canto, com nome do preset e nº de partículas.

**Tipo:** display **"Familjen Grotesk"** 600; texto **"Source Sans 3"**; medidas (escala, valores) em **"JetBrains Mono"** (é medição, permitido).

**Início (PC):** campo circular enorme à direita (≈80vh de diâmetro) com a sim, retículo e escala; à esquerda, título, frase e ações; a etiqueta de lâmina como seletor de preset. A mesa de luz ocupa a largura toda.
**Sobre:** cada bloco = uma "lâmina" horizontal de largura total (retângulo de vidro com etiqueta à esquerda contendo título/texto, e campo circular com a mini-sim à direita), empilhadas como numa caixa de lâminas.
**Simulador (PC):** campo circular centralizado-esquerda ocupando altura total; painel à direita ≈380px como "ficha de laboratório": matriz como placa de poços (círculos; positivo enche de verde-luz, negativo de safranina), sliders finos, presets como 3 mini-lâminas vivas.
**Celular:** campo circular com largura total no topo; painel como gaveta.
**Risco honesto:** familiar (topo da lista = onde a maioria chega); o círculo desperdiça cantos da tela no PC — compensar com painel e etiquetas usando a largura.

---

## C — Circuito homem-máquina (challenger competitivo)

**Tese:** as regras como um diagrama de fiação. Cada espécie é um nó; cada par de nós é ligado por um fio ortogonal que acende em **verde (atrai)** ou **vermelho (repele)**, com espessura = intensidade. Editar a regra é religar o circuito. Semáforo em vez de neon decorativo.

**Cena física:** painel de controle/cartaz de banda, contraste máximo → **fundo preto chapado** (decidido pela linguagem de sinal, não por categoria) com áreas em papel branco.

**Paleta**
- Preto `#0A0A0A`; papel `#F2EFE8`; cinza de fio apagado `#3A3A3A`.
- Sinais: vermelho `#E2231A` (repele, alertas), âmbar `#F6A800` (seleção/foco), verde `#00A651` (atrai).
- Partículas (nesta ordem): vermelho `#E2231A`, âmbar `#F6A800`, verde `#00A651`, papel `#F2EFE8`, azul `#0067B1`, magenta `#D6006F`, laranja `#FF6A13`, cinza `#9B9B9B`.

**Material:** esmalte chapado, sem textura nem brilho difuso. Sim com `blend: 'source-over'`, `dot: 1.8`. Linhas finas 1–2px em grade modular visível (a grade é o sistema, aqui é legítima: é um diagrama).

**Tipo:** **"Archivo"** (eixo de largura; caixa alta, tracking +0.06em para rótulos, 700–800 expandido para display); texto corrido em Archivo 400 normal.

**Início (PC):** metade esquerda papel com o título em caixa alta enorme e as ações; metade direita preta com a sim viva; um único fio vermelho atravessa a tela inteira horizontalmente unindo as metades, e o diagrama de fiação da matriz atual (nós em círculo, fios ortogonais) aparece sobreposto em escala grande, acendendo com um pulso (`stroke-dashoffset`) a cada fio quando a página carrega.
**Sobre:** grade modular de largura total; cada conceito é um "trilho" numerado por COR (não por número): o fio do bloco acende ao rolar até ele; mini-sim + diagrama de 2–3 nós.
**Simulador (PC):** sim em tela cheia preta; painel à direita ≈380px em papel: no topo o **diagrama de fiação** (SVG) como editor da matriz — clicar num fio soma +0,2, botão direito −0,2; abaixo a tabela N×N compacta equivalente; sliders como faders com trilho preto e marca âmbar; presets em grade de prévias.
**Celular:** grade cai para 1 coluna mantendo fios ortogonais; painel como gaveta.
**Risco honesto:** preto de fundo encosta no visual padrão de simulador; com 8 cores o diagrama tem 64 fios — precisa de boa legibilidade (mostrar só os mais fortes ou realçar o nó em foco).

---

## Rodada 2 — fusão D + diagrama de fiação de C (pedido do usuário)

Escolha do usuário: "gostei muito do D, mas adorei a matriz diferentona do C". Base visual = **D** (paleta, Inter, partículas `lighter`, painel translúcido, tudo da seção D abaixo). Peça central = **diagrama de fiação** de C (nós = espécies, fios = regras; verde atrai, vermelho repele, espessura = intensidade; clique +0,2, botão direito −0,2; realce dos fios do nó em foco). Referências de código: `mockups/d-padrao.html` (base) e `mockups/c-circuito.html` (função do diagrama, procure `wirePath`).

No mundo D, os fios usam as cores de partícula de D: atrai `#4ADE80`, repele `#FF5C7A`, fraco `#30363D`; nós com a cor da espécie e um halo suave (sombra com blur, não neon gritante). Todas as regras comuns continuam valendo. Cada variação muda ONDE e COMO o diagrama vive:

- **E1 · Fiação no painel** — D quase intacto; no simulador, o editor da matriz no painel lateral passa a ser o diagrama (grande, largura total do painel) com a tabela N×N compacta embaixo. Início: diagrama grande translúcido flutuando à direita sobre a sim, fios acendendo com stroke-dashoffset. Sobre: cada bloco ganha um mini-diagrama de 2–3 nós ao lado da mini-sim.
- **E2 · Fiação sobre a sim (HUD)** — o diagrama sai do painel e fica sobreposto à própria simulação, num canto (PC: canto inferior esquerdo, ~360px, fundo translúcido; pode expandir para ~70% da tela com um botão). O painel lateral fica só com ajustes. Início: o diagrama é o herói centralizado-direita, maior que o título. Celular: HUD vira aba da gaveta ("Regras" | "Ajustes").
- **E3 · Três colunas (estação de trabalho)** — PC usa a largura toda em 3 zonas: esquerda (~420px) editor de regras = diagrama grande + tabela + presets como mini-diagramas; centro = sim; direita (~300px) ajustes e ações. Início: faixa larga com título à esquerda, diagrama ao centro, sim viva cobrindo o fundo. Celular: gaveta com abas.
- **E4 · Constelação** — os fios viram curvas (arcos suaves, não ortogonais) e os nós estrelas com brilho; o diagrama em círculo. Presets aparecem como mini-constelações clicáveis (o próprio diagrama do preset é a prévia). Painel lateral D com a constelação no topo. Início: constelação enorme se desenhando (dashoffset) atrás/ao lado do título, sobre a sim.

---

## D — Padrão da categoria (saída segura)

**Tese:** o simulador como todo mundo faz, bem feito: fundo escuro, partículas brilhando, painel lateral translúcido. Opção conservadora, para comparar.

**Paleta:** fundo `#0D1117`; superfície `#161B22` a 85%; borda `#30363D`; texto `#E6EDF3`; secundário `#8B949E`; acento `#8B7CF6`. Partículas: `#FF5C7A #4ADE80 #60A5FA #FACC15 #C084FC #22D3EE #FB923C #F1F5F9`.
**Material:** `blend: 'lighter'`, `dot: 1.6`, `trail: 0.25`.
**Tipo:** **"Inter"** 400/600/700.
**Início:** sim cobre a tela, título centralizado-esquerda grande, 2 botões, nav no topo.
**Sobre:** blocos texto + mini-sim lado a lado, largura total.
**Simulador:** painel à direita 340px translúcido com blur, matriz em grade de quadrados verde/vermelho, sliders padrão estilizados.
**Celular:** gaveta inferior.
**Risco honesto:** é o visual que qualquer um adivinha pela categoria.
