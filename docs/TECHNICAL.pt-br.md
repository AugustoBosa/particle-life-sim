# Particle Life Sim: documentação técnica
[![en](https://img.shields.io/badge/lang-en-red.svg)](TECHNICAL.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](TECHNICAL.pt-br.md)

[Voltar ao README](../README.pt-br.md)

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

- **Três telas:** Início (simulação de fundo e regras editáveis), Como funciona (guia com mini-simulações, a animação de força × distância e blocos para puxar, ligar a colisão e inspecionar forças) e Simulador (tela cheia com painel).
- **2D e 3D:** no 3D, arrastar gira a câmera e Shift + arrastar puxa as partículas. No celular, o botão Girar/Empurrar troca o gesto.
- **Até 1.000.000 de partículas** com a GPU. O botão "Usar GPU", no simulador, troca entre a placa de vídeo e o processador (limite de 10.000) sem recarregar a página. Tudo funciona nos dois modos.
- **Regras editáveis:** pela fiação ou pela tabela de forças (valores de −1 a 1). Clique soma 0,2, botão direito subtrai. No celular, "Toque inverte" troca o sinal.
- **Inspecionar forças:** selecione uma partícula ou uma área e veja, no mapa e numa lupa, a força de cada vizinha, as somas (por cor, regras, repulsão, atrito, mouse, colisão) e a resultante. Cada camada liga e desliga. A área pode ficar fixa no mapa ou seguir as partículas.
- **Colisão (opcional):** com a chave ligada, as partículas não se sobrepõem.
- **Velocidade:** de 0,25x a 10x, no simulador. Muda quantos passos rodam por segundo, não o resultado. Se o computador não alcança a velocidade escolhida, o contador mostra a real.
- **Quantidade automática:** ao abrir, o simulador testa o aparelho por menos de 1 segundo e escolhe quantas partículas usar (até 100 mil). Se ficar pesado depois, segue com menos. Mexer no controle de partículas desliga o ajuste.
- **Pausa** no Início e no simulador.
- **Ajustes:** partículas, cores (2 a 14), raio, atrito, força, rastro, colisão e brilho.
- **Compartilhar:** "Copiar link" grava as regras e os ajustes na URL. "Salvar imagem" baixa um PNG.
- **Atalhos:**
  - Espaço pausa, → avança um passo.
  - R reseta, M sorteia as regras.
  - 1–9 e 0 aplicam os comportamentos.
  - I liga o modo Inspecionar, Esc limpa a seleção.
- **Acessibilidade:**
  - Tudo funciona só com o teclado: no mapa, as setas movem a mira, Enter puxa ou seleciona, Shift+Enter empurra e Esc para. No 3D, Shift+setas giram a câmera e + − aproximam.
  - O leitor de tela recebe um resumo da simulação e o resultado de cada ação.
  - Um menu ao lado do idioma, em todas as telas, liga o modo daltônico, mais contraste e menos movimento. Os dois últimos seguem o sistema até você escolher.
  - Os atalhos de letras e números podem ser desligados.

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

**Colisão.** Depois de mover, quem está mais perto que o diâmetro (0,1 do raio, menor se não couberem todas) é afastado, meio a meio, em 10 repetições por passo. A velocidade recebe a mesma correção, e ninguém anda mais que 0,2 diâmetro por passo, então os padrões ficam mais lentos. Em Cobras, as partículas a menos de 0,9 diâmetro da vizinha caem de mais de 80% para menos de 5%.

**Vetores do modo Inspecionar.** Todas as forças estão na mesma unidade, a mudança de velocidade por passo, e um teste confere que a soma é igual ao que o passo aplica. A exceção é a colisão: a seta mostra a correção do último passo. Na GPU, só os alvos (até 300) e quem está ao alcance deles são copiados para a CPU.

### Dois motores, mesma física

| | GPU (padrão quando há WebGPU) | CPU (reserva) |
|---|---|---|
| Código | `src/gpu/sim.js` (WGSL) e `src/gpu/render.js` | `src/physics.js` e `src/render.js` (Three.js/WebGL) |
| Limite | 1.000.000 de partículas | 10.000 |
| Vizinhança | Grid por contagem, em 5 dispatches por passo: limpar → contar (`atomicAdd` por célula) → somar (prefix sum) → espalhar (reordena as partículas por célula) → força (células de meio raio) | Grid espacial com cópias das posições ordenadas por célula |
| Render | Quads instanciados que leem o storage buffer direto, sem cópia de volta para a CPU | `THREE.Points` |

- O botão "Usar GPU" escolhe o motor. Se a placa falhar durante o uso, a simulação segue na CPU.
- Os dois motores dão o mesmo resultado: `src/gpu/checar.js` compara 3 passos da GPU com a CPU (300 partículas, 2D e 3D, com e sem ponteiro, com e sem colisão), com diferença abaixo de 1e-4.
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

Com colisão, em Cobras: 60 FPS com 10.000 partículas e 13 FPS com 100.000 (21 sem colisão). A física custa cerca de 1,8 vez mais.

### Por que 14 cores

O cálculo aguenta mais: de 8 para 14 cores, o tempo da física não muda (8,9 ms por quadro com 100.000 partículas). O limite é distinguir as cores na tela. A régua é o par mais parecido da paleta de 8: `scripts/limite-cores.mjs` procura, para cada quantidade, a paleta com o melhor "pior par", sem perder contraste com o fundo.

| Cores | Qualidade do pior par | CIEDE2000 | CIEDE2000 com brilho |
|---|---|---|---|
| 8 (paleta original) | 100% | 22,4 | 20,2 |
| 10 | 120,5% | 27,0 | 24,4 |
| 12 | 108,2% | 24,3 | 21,8 |
| 13 | 106,2% | 23,8 | 21,7 |
| **14** | **103,3%** | 23,4 | 21,0 |
| 15 | 98,6% | 22,1 | 20,1 |
| 16 | 94,6% | 21,2 | 19,2 |

A qualidade é a pior entre quatro medidas: as duas da tabela e as mesmas comparações para pontos pequenos (Stone, Szafir e Setlur, 2014). Com 15 cores, 7 buscas longas e independentes pararam em 98,6%. É uma busca, não uma prova matemática. Até 8 cores a paleta é a original; de 9 a 14, uma paleta própria (102,7%).

**Modo daltônico** (no menu Acessibilidade). Sem ele, o pior par na deuteranopia fica com 5% da separação que tem na visão comum. As paletas do modo foram buscadas para visão comum, protanopia, deuteranopia e tritanopia ao mesmo tempo (simulação de Machado et al., 2009). No pior caso, mantêm 102% com até 6 cores, 86% com até 8 e 58% com até 14. Atrai vira azul, repele vira laranja tracejado, e a tabela mostra + e −.

### Interface

- React 19 + TypeScript + Vite, com hash router (`#/`, `#/guia`, `#/sim`).
- A **fiação** é um SVG próprio: cada cor é um nó, e cada fio é uma regra com espessura proporcional à força.
- O **i18n** é próprio: `tr('texto em pt', 'text in en')` no código e catálogos `src/locales/{de,es,fr,it}.ts` indexados pela frase em inglês. Um teste falha se faltar alguma tradução.
- O **link compartilhável** codifica quantidade, cores, raio, atrito, força, rastro, brilho, colisão, velocidade e matriz no `#` da URL. Os valores são validados e limitados, porque o link pode vir de qualquer pessoa.

### Estrutura

```
src/
├── screens/           Inicio, Guia, Simulador
├── components/        Fiacao, QuadroForcas, CarrosselPresets, ForcaDistancia, MiniSim, MiniLab, Inspecao, MenuAcesso e peças menores
├── useSimulador.ts    escolha GPU/CPU, loop de passo fixo, ponteiro, ações do painel
├── acesso.ts          mais contraste e menos movimento (menu e preferência do sistema)
├── cores.ts           paletas de cores, incluindo o modo daltônico
├── guardado.ts        preferências salvas no navegador
├── capacidade.js      teste do aparelho e redução automática de partículas
├── velocidade.js      ritmo: passos por quadro em cada velocidade
├── physics.js         física de CPU (e referência para a GPU)
├── render.js          render WebGL do motor de CPU
├── camera.js          câmera compartilhada pelos dois renders (2D/3D, tela → mundo)
├── gpu/               física e render WebGPU; checar.js e medir.js são ferramentas de dev
├── vetores.js         forças de cada partícula, para o modo Inspecionar
├── inspecao.ts        seleção e desenho dos vetores (mapa e lupa)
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
- **Comportamento:** simula cada preset sempre com os mesmos sorteios e confere a "assinatura" do padrão: agrupamento, alongamento, rotação, mistura e velocidade. Assim, uma mudança na física que estrague "Cobras" é pega pelo teste.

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

Concluído em 25 de dezembro de 2026. Não há trabalho planejado.

Ideias para o futuro, inviáveis ou sem interesse no momento: VR/WebXR e uma tabela completa de desempenho em 3D e em placas dedicadas.
