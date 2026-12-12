# Particle Life Sim
[![en](https://img.shields.io/badge/lang-en-red.svg)](README.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](README.pt-br.md)

**Regras simples. Comportamento vivo.**

Um simulador de vida artificial que roda no navegador. Partículas de cores diferentes se atraem ou se repelem segundo uma tabela de regras. Ninguém programa "cobra", "célula" ou "órbita". Mesmo assim, essas formas surgem sozinhas, só dessas regras locais. É **emergência**: comportamento complexo e organizado nascendo de regras simples.

**▶ Abrir:** https://augustobosa.github.io/particle-life-sim/ · **3D:** https://augustobosa.github.io/particle-life-sim/?3d

## Experimente em 30 segundos

1. Abra o **Simulador** e passe pelos **Comportamentos**: são 10 padrões prontos, como cobras, órbitas, células, cristais e lagartas.
2. Clique num fio da **fiação**: cada fio é uma regra ("A é atraído por B"). Verde atrai, vermelho repele. O padrão muda na hora.
3. Arraste o mouse sobre as partículas: o botão esquerdo puxa, o direito empurra.
4. Em **Como funciona** há a explicação passo a passo, com mini-simulações ao vivo.

Funciona no PC e no celular, em português, inglês, espanhol, francês, alemão e italiano.

## O que tem

- **Três telas:** Início (simulação de fundo e regras editáveis), Como funciona (guia com mini-simulações e a animação de força × distância) e Simulador (tela cheia com painel).
- **2D e 3D:** no 3D, arrastar gira a câmera e Shift + arrastar puxa as partículas. No celular, o botão Girar/Empurrar troca o gesto.
- **Até 1.000.000 de partículas** com WebGPU. Sem WebGPU, o limite é 10.000 na CPU.
- **Regras editáveis:** pela fiação ou pela tabela de forças (valores de −1 a 1). Clique soma 0,2, botão direito subtrai. No celular, "Toque inverte" troca o sinal.
- **Ajustes:** partículas, cores (2 a 8), raio, atrito, força, rastro e brilho.
- **Compartilhar:** "Copiar link" grava as regras e os ajustes na URL. "Salvar imagem" baixa um PNG.
- **Atalhos:**
  - Espaço pausa, → avança um passo.
  - R reseta, M sorteia as regras.
  - 1–9 e 0 aplicam os comportamentos.

## Como funciona (técnico)

### A física

Cada partícula tem posição, velocidade e cor. Para cada par de partículas a uma distância menor que o raio `rMax`, a força depende de `r = distância / rMax` e da regra `a = matriz[corA][corB]` (de −1 a 1):

```
r < β        →  r/β − 1                          (repulsão universal de perto, β = 0,3)
β ≤ r < 1    →  a · (1 − |2r − 1 − β| / (1 − β))  (atração ou repulsão da regra)
r ≥ 1        →  0
```

A cada passo, `v = v · atrito + F · rMax · força · dt` e depois `p += v · dt`. O espaço é um toro: quem sai por um lado entra pelo outro, e as distâncias usam a imagem mínima. São 60 passos por segundo, iguais em telas de 60, 120 ou 144 Hz.

**Densidade automática.** Acima de 10.000 partículas o raio efetivo encolhe para `rMax · (10000/n)^(1/dims)`. Assim cada partícula continua com o mesmo número de vizinhas que tinha com 10.000. Sem isso, 1 milhão de partículas viraria uma massa só e travaria. O resultado são mais estruturas, só que menores.

### Dois motores, mesma física

| | GPU (padrão quando há WebGPU) | CPU (reserva) |
|---|---|---|
| Código | `src/gpu/sim.js` (WGSL) e `src/gpu/render.js` | `src/physics.js` e `src/render.js` (Three.js/WebGL) |
| Limite | 1.000.000 de partículas | 10.000 |
| Vizinhança | Grid por contagem, em 5 dispatches por passo: limpar → contar (`atomicAdd` por célula) → somar (prefix sum) → espalhar (reordena as partículas por célula) → força (células de meio raio) | Grid espacial com cópias das posições ordenadas por célula |
| Render | Quads instanciados que leem o storage buffer direto, sem cópia de volta para a CPU | `THREE.Points` |

- `?cpu` na URL força o motor de CPU.
- Os dois motores dão o mesmo resultado: `src/gpu/checar.js` compara 3 passos da GPU com a CPU (300 partículas, 2D e 3D, com e sem ponteiro), com diferença de ~5e-8.
- O desenho é do mesmo jeito nos dois motores:
  - 2D: câmera ortográfica, e só as cópias visíveis do toro são desenhadas, para preencher a tela sem distorcer.
  - 3D: câmera em perspectiva, OrbitControls, cubo de arame e névoa de profundidade.
  - O rastro é feito com uma textura que esmaece a cada quadro.
  - O brilho usa mistura aditiva.

### Desempenho medido

Medido num Intel Iris Xe (GPU integrada), em 2D, a 60 passos por segundo. Os tempos vêm dos timestamps da GPU (`src/gpu/medir.js`).

| Partículas | Nuvem (FPS) | Cobras (FPS) |
|---|---|---|
| 10.000 | 60 | 60 |
| 50.000 | 60 | 35 |
| 100.000 | 60 | 21 |
| 250.000 | 36 | 8 |
| 500.000 | 19 | 4 |
| 1.000.000 | 10 | 2 |

O gargalo é a física. Padrões que amontoam partículas, como Cobras, têm muito mais vizinhas por partícula. Placas dedicadas vão mais longe.

### Interface

- React 19 + TypeScript + Vite, com hash router (`#/`, `#/guia`, `#/sim`).
- A **fiação** é um SVG próprio: cada cor é um nó, e cada fio é uma regra com espessura proporcional à força.
- O **i18n** é próprio: `tr('texto em pt', 'text in en')` no código e catálogos `src/locales/{de,es,fr,it}.ts` indexados pela frase em inglês. Um teste falha se faltar alguma tradução.
- O **link compartilhável** codifica cores, raio, atrito, força e matriz no `#` da URL. Os valores são validados e limitados, porque o link pode vir de qualquer pessoa.

### Estrutura

```
src/
├── screens/           Inicio, Guia, Simulador
├── components/        Fiacao, QuadroForcas, CarrosselPresets, ForcaDistancia, MiniSim, Secao, SeletorIdioma
├── useSimulador.ts    escolha GPU/CPU, loop de passo fixo, ponteiro, ações do painel
├── physics.js         física de CPU (e referência para a GPU)
├── render.js          render WebGL do motor de CPU
├── camera.js          câmera compartilhada pelos dois renders (2D/3D, tela → mundo)
├── gpu/               física e render WebGPU; checar.js e medir.js são ferramentas de dev
├── sim2d.js           mini-simulações do Início e do Guia
├── presets.js         os 10 comportamentos
├── share.js           link compartilhável
└── i18n.ts, locales/  traduções
```

### Testes

```bash
npm test   # node --test (física, presets, comportamento, link) + vitest (traduções)
```

- **Física:** curva de força, atração e repulsão, wrap no toro, ponteiro, e comparação com força bruta em 2D e 3D.
- **Comportamento:** simula cada preset com semente fixa e confere a "assinatura" do padrão: agrupamento, alongamento, rotação, mistura e velocidade. Assim, uma mudança na física que estrague "Cobras" é pega pelo teste.

## Rodar local

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

## Publicar

GitHub Pages, via GitHub Actions (`.github/workflows/deploy.yml`). O deploy é manual: depois do push, rode `npm run deploy`, que executa `gh workflow run Deploy --ref main`.

## Status

Concluído em dezembro de 2026. Ideias sem prioridade: VR/WebXR e medir o desempenho em 3D e em placas dedicadas.
