# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + TypeScript + Vite (escolha do usuário: "adotar framework"; React porque o projeto irmão "rodante" já usa e o i18n dele é reaproveitado). Física continua em JS puro na CPU (`physics.js`), render com Three.js. Hospedado no GitHub Pages (`base: './'`).

## Users

Três públicos, todos primários:
- **Curiosos** que chegam por um link e querem entender em segundos e brincar sem saber física.
- **Educação**: professores e alunos usando em aula para ver emergência e auto-organização acontecendo.
- **Entusiastas** de vida artificial / particle life que querem ajustar a matriz e os parâmetros e compartilhar configurações.

Uso em PC e celular.

## Product Purpose

Simulador de *particle life* no navegador, em 2D e 3D. Partículas de 2 a 8 cores se atraem ou se repelem segundo uma matriz de regras N×N; dessas regras locais simples surgem padrões que parecem vivos (aglomerados, cobras, órbitas). O produto existe para mostrar **emergência**: comportamento complexo e organizado nascendo de regras simples. Sucesso = a pessoa vê o padrão surgir, entende por que surgiu e mexe na regra para ver outro.

## Positioning

A regra é visível e editável: a matriz de atração está na tela e cada clique muda o "ecossistema" na hora. O app explica a ideia de emergência com simulações vivas, não só um vídeo ou uma imagem.

## Operating Context

- Navegador de PC (mouse, tela larga) e celular (toque, retrato).
- Link compartilhável grava a configuração no `#` da URL; quem abre vê o mesmo padrão.
- Modo 3D na mesma página (`?3d`), câmera orbital.

## Capabilities and Constraints

- Controles: partículas (500–20000), cores (2–8), raio, atrito (meia-vida), força, rastro (0–0.9), brilho, toque diminui, pausar, passo, resetar, randomizar matriz, presets (aglomerados, cobras, órbitas), copiar link, 2D/3D.
- Matriz: linha = cor que reage, coluna = cor que influencia; valores −1..1; clique +0,2, botão direito −0,2.
- Desempenho: 5k partículas a ≥ 50 FPS na CPU; acima disso fica lento (WebGPU é fase futura).
- Idiomas: pt, en, es, fr, de, it (mesma lista do projeto "rodante").
- Telas: início, "o que é particle life / emergência" (texto + mini-simulações vivas), simulador.
- Layout sempre usa a tela inteira; no PC nunca uma coluna central estreita.

## Evidence on Hand

Nenhum depoimento, número de usuários ou imprensa. Não inventar.

## Product Principles

1. A simulação é a protagonista; a interface serve a ela.
2. Mostrar antes de explicar: todo conceito vem com uma simulação rodando.
3. A regra é sempre visível e mexível.
4. Igualmente bom no celular e no PC.

## Accessibility & Inclusion

Controles acessíveis por teclado (inclusive a matriz), contraste AA, respeitar `prefers-reduced-motion` nas mini-simulações decorativas.
