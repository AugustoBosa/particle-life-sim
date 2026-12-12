# Particle Life Sim: simulador de vida artificial online
[![en](https://img.shields.io/badge/lang-en-red.svg)](README.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](README.pt-br.md)

Simulador de *particle life* no navegador, em 2D e 3D. Partículas de até 8 cores se atraem ou se
repelem segundo uma matriz de regras, e disso surgem padrões que parecem vivos.

> **Status:** redesenhado em 2026-11 (React + TypeScript, três telas, seis idiomas). Em 2026-12: física em WebGPU até 1 milhão de partículas, mouse/toque puxa e empurra, 10 comportamentos.

**Abrir:** https://augustobosa.github.io/particle-life-sim/ · **3D:** https://augustobosa.github.io/particle-life-sim/?3d

## Telas

- **Início** (`#/`): simulação viva de fundo e o diagrama de regras, editável.
- **Como funciona** (`#/guia`): o que é particle life e emergência, com mini-simulações, fiação, mini tabelas de regras e a animação de força × distância. No bloco "A tabela de regras" a tabela é clicável: clique numa célula (+0,2; botão direito −0,2) e veja a simulação mudar; **Restaurar** volta ao original.
- **Simulador** (`#/sim`): simulação em tela cheia e painel lateral. O painel se esconde para a direita (botão ao lado dele); no celular, é uma gaveta inferior.

Idiomas: português, inglês, espanhol, francês, alemão e italiano (seletor na barra do topo; detecta o do navegador).

## Como usar o simulador

- **Regras** (fiação): cada cor é um nó; o fio de A para B diz como A reage a B. Verde atrai, vermelho repele, mais grosso = mais forte.
  Clique num fio: +0,2. Botão direito: −0,2. No celular, ligue **"Toque inverte"** para o toque tirar 0,2.
- **Quadro de forças**: a mesma tabela só em cores; **Expandir** mostra os valores e deixa digitar cada um (−1 a 1).
- **Comportamentos**: carrossel com 10 padrões prontos (aglomerados, cobras, órbitas, caça, células, espirais, cristais, nuvem, cadeias, lagartas), cada um com uma descrição curta. Passe o mouse para ver a fiação; clique para aplicar. Setas do teclado e Home/End navegam entre os cartões. **Cristais** usa semente: a prévia é exatamente o que é aplicado, e o botão de sortear no cartão gera outro cristal.
- **Mouse e toque na simulação**: arrastar puxa as partículas, botão direito empurra. Com **"Toque inverte"** ligado, o toque empurra.
- **Ajustes**: partículas, cores (2–8), raio, atrito (meia-vida), força, rastro, brilho. Com WebGPU, o slider de partículas vai até 1.000.000 (escala logarítmica); sem WebGPU, até 10.000. Acima de 10.000 o raio encolhe para manter a densidade.
- **Controles**: pausar, passo, resetar, sortear regras, copiar link (a configuração vai na URL; links antigos `#c=…` continuam abrindo).
- **Atalhos**: espaço pausa, → passo, R reseta, M sorteia, 1–9 e 0 aplicam os comportamentos.
- **2D / 3D**: seletor no canto superior esquerdo do simulador. No 3D, arrastar gira, Shift + arrastar puxa, scroll ou pinça dá zoom; no celular, o botão **Girar/Empurrar** troca o gesto. **Câmera** volta à vista inicial.
- Seções do painel abrem e fecham; o estado fica salvo.

## Rodar local

```bash
npm install
npm run dev
npm test
```

## Publicar

O deploy é manual (decisão, 2026-11-29): o push na `main` não dispara o workflow neste repo.
Depois do push, publique na mão:

```bash
npm run deploy
```

Configuração única no GitHub (já feita): Settings → Pages → Source = **GitHub Actions**.

Stack: Vite, React, TypeScript, Three.js. Física em WebGPU (WGSL, grid espacial por contagem) quando o navegador suporta; senão, JS puro na CPU com grid espacial e render WebGL. `?cpu` na URL força o caminho de CPU.

Desempenho medido num Intel Iris Xe (2D, 60 passos/s): 60 FPS até ~100.000 partículas no padrão Nuvem e ~30.000 no Cobras; 1.000.000 roda a ~10 FPS (Nuvem) e ~2 FPS (Cobras). Placas dedicadas vão mais longe.
