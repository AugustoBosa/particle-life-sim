# Particle Life Sim: simulador de vida artificial online
[![en](https://img.shields.io/badge/lang-en-red.svg)](README.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](README.pt-br.md)

Simulador de *particle life* no navegador, em 2D e 3D. Partículas de até 8 cores se atraem ou se
repelem segundo uma matriz de regras, e disso surgem padrões que parecem vivos.

> **Status:** redesenhado em 2026-11: React + TypeScript, três telas, seis idiomas. Detalhes do visual em [DESIGN.md](DESIGN.md).

**Abrir:** https://augustobosa.github.io/particle-life-sim/ · **3D:** https://augustobosa.github.io/particle-life-sim/?3d

## Telas

- **Início** (`#/`): simulação viva de fundo e o diagrama de regras, editável.
- **Como funciona** (`#/guia`): o que é particle life e emergência, com mini-simulações, fiação e a animação de força × distância.
- **Simulador** (`#/sim`): simulação em tela cheia e painel lateral (no celular, gaveta inferior).

Idiomas: português, inglês, espanhol, francês, alemão e italiano (seletor na barra do topo; detecta o do navegador).

## Como usar o simulador

- **Regras** (fiação): cada cor é um nó; o fio de A para B diz como A reage a B. Verde atrai, vermelho repele, mais grosso = mais forte.
  Clique num fio: +0,2. Botão direito: −0,2. No celular, ligue **"Toque diminui"** para o toque tirar 0,2.
- **Quadro de forças**: a mesma tabela só em cores; **Expandir** mostra os valores e deixa digitar cada um (−1 a 1).
- **Comportamentos**: 8 padrões prontos (aglomerados, cobras, órbitas, caça, células, espirais, cristais, nuvem). Passe o mouse para ver a fiação; clique para aplicar.
- **Ajustes**: partículas, cores (2–8), raio, atrito (meia-vida), força, rastro, brilho.
- **Controles**: pausar, passo, resetar, sortear regras, copiar link (a configuração vai na URL; links antigos `#c=…` continuam abrindo).
- **Atalhos**: espaço pausa, → passo, R reseta, M sorteia, 1–8 aplicam os comportamentos.
- **3D**: botão "3D" na barra do topo. Arrastar gira, scroll ou pinça dá zoom.
- Seções do painel abrem e fecham; o estado fica salvo.

## Rodar local

```bash
npm install
npm run dev
npm test
```

## Publicar

Push na `main` deveria rodar `.github/workflows/deploy.yml`, mas neste repo o push não está
disparando o workflow (causa desconhecida, ver [docs/brainstorm.md](docs/brainstorm.md)).
Depois do push, publique na mão:

```bash
npm run deploy
```

Configuração única no GitHub (já feita): Settings → Pages → Source = **GitHub Actions**.

## Documentação

- [DESIGN.md](DESIGN.md) e [PRODUCT.md](PRODUCT.md): visual e produto.
- [docs/redesign/](docs/redesign/): direções visuais, briefing de construção; mock-ups em `mockups/` (abrir com `npm run dev` → `/mockups/`).
- [docs/brainstorm.md](docs/brainstorm.md): spec, decisões, física, estado atual, problemas conhecidos e histórico.
- [docs/superpowers/plans/](docs/superpowers/plans/): planos de implementação do 2D e do 3D.

Stack: Vite, React, TypeScript, Three.js. Física em JS puro na CPU, com grid espacial.
