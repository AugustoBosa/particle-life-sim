# Particle Life Sim: simulador de vida artificial online
[![en](https://img.shields.io/badge/lang-en-red.svg)](README.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](README.pt-br.md)

Simulador de *particle life* no navegador, em 2D e 3D. Partículas de até 8 cores se atraem ou se
repelem segundo uma matriz de regras, e disso surgem padrões que parecem vivos.

> **Status:** redesenhado em 2026-11: React + TypeScript, três telas, seis idiomas. Detalhes do visual em [DESIGN.md](DESIGN.md).

**Abrir:** https://augustobosa.github.io/particle-life-sim/ · **3D:** https://augustobosa.github.io/particle-life-sim/?3d

## Telas

- **Início** (`#/`): simulação viva de fundo e o diagrama de regras, editável.
- **Como funciona** (`#/guia`): o que é particle life e emergência, com mini-simulações, fiação, mini tabelas de regras e a animação de força × distância. No bloco "A tabela de regras" a tabela é clicável: clique numa célula (+0,2; botão direito −0,2) e veja a simulação mudar; **Restaurar** volta ao original.
- **Simulador** (`#/sim`): simulação em tela cheia e painel lateral. O painel se esconde para a direita (botão ao lado dele); no celular, é uma gaveta inferior.

Idiomas: português, inglês, espanhol, francês, alemão e italiano (seletor na barra do topo; detecta o do navegador).

## Como usar o simulador

- **Regras** (fiação): cada cor é um nó; o fio de A para B diz como A reage a B. Verde atrai, vermelho repele, mais grosso = mais forte.
  Clique num fio: +0,2. Botão direito: −0,2. No celular, ligue **"Toque diminui"** para o toque tirar 0,2.
- **Quadro de forças**: a mesma tabela só em cores; **Expandir** mostra os valores e deixa digitar cada um (−1 a 1).
- **Comportamentos**: carrossel com 8 padrões prontos (aglomerados, cobras, órbitas, caça, células, espirais, cristais, nuvem), cada um com uma descrição curta. Passe o mouse para ver a fiação; clique para aplicar. Setas do teclado e Home/End navegam entre os cartões. **Cristais** usa semente: a prévia é exatamente o que é aplicado, e o botão de sortear no cartão gera outro cristal.
- **Ajustes**: partículas, cores (2–8), raio, atrito (meia-vida), força, rastro, brilho.
- **Controles**: pausar, passo, resetar, sortear regras, copiar link (a configuração vai na URL; links antigos `#c=…` continuam abrindo).
- **Atalhos**: espaço pausa, → passo, R reseta, M sorteia, 1–8 aplicam os comportamentos.
- **2D / 3D**: seletor no canto superior esquerdo do simulador. No 3D, arrastar gira, scroll ou pinça dá zoom; **Câmera** volta à vista inicial.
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

## Documentação

- [DESIGN.md](DESIGN.md) e [PRODUCT.md](PRODUCT.md): visual e produto.
- [docs/brainstorm.md](docs/brainstorm.md): spec, decisões, física, estado atual, problemas conhecidos e histórico.

Stack: Vite, React, TypeScript, Three.js. Física em JS puro na CPU, com grid espacial.
