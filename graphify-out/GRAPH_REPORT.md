# Graph Report - particle_life_sim  (2026-11-29)

## Corpus Check
- 40 files · ~21,715 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 265 nodes · 471 edges · 15 communities (13 shown, 2 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f85f5503`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Product
- i18n.ts
- tr
- Inicio.tsx
- compilerOptions
- dependencies
- useSimulador.ts
- Particle Life Sim — Spec e registro do projeto
- presets.behavior.test.js
- devDependencies
- tr-scan.mjs
- CLAUDE.md
- index-html.md
- Secao.tsx

## God Nodes (most connected - your core abstractions)
1. `tr()` - 24 edges
2. `compilerOptions` - 16 edges
3. `ForcaDistancia()` - 12 edges
4. `num()` - 11 edges
5. `Product` - 11 edges
6. `Particle Life Sim — Spec e registro do projeto` - 11 edges
7. `step()` - 9 edges
8. `Fiacao()` - 8 edges
9. `createState()` - 8 edges
10. `fmt()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `tr()`  [EXTRACTED]
  src/App.tsx → src/i18n.ts
- `CarrosselPresets()` --calls--> `tr()`  [EXTRACTED]
  src/components/CarrosselPresets.tsx → src/i18n.ts
- `SeletorIdioma()` --calls--> `tr()`  [EXTRACTED]
  src/components/SeletorIdioma.tsx → src/i18n.ts
- `Inicio()` --calls--> `tr()`  [EXTRACTED]
  src/screens/Inicio.tsx → src/i18n.ts
- `Simulador()` --calls--> `tr()`  [EXTRACTED]
  src/screens/Simulador.tsx → src/i18n.ts

## Import Cycles
- None detected.

## Communities (15 total, 2 thin omitted)

### Community 0 - "Product"
Cohesion: 0.06
Nodes (28): Componentes, Design, Layout, Movimento, Tokens (`src/styles.css`), Accessibility & Inclusion, Capabilities and Constraints, Evidence on Hand (+20 more)

### Community 1 - "i18n.ts"
Cohesion: 0.12
Nodes (20): App(), href(), Tela, telaDoHash(), BANDEIRA, SeletorIdioma(), bcp47, CATALOGOS (+12 more)

### Community 2 - "tr"
Cohesion: 0.12
Nodes (35): Fiacao(), fmt(), Props, casos(), curvaPath(), distancia(), ForcaDistancia(), reduzido() (+27 more)

### Community 3 - "Inicio.tsx"
Cohesion: 0.20
Nodes (12): MiniSim(), Props, Sim2D, clamp1(), BETA, createState(), randomMatrix(), step() (+4 more)

### Community 4 - "compilerOptions"
Cohesion: 0.08
Nodes (24): DOM, DOM.Iterable, ES2023, src, src/**/*.test.js, vite/client, compilerOptions, allowImportingTsExtensions (+16 more)

### Community 5 - "dependencies"
Cohesion: 0.09
Nodes (22): country-flag-icons, @fontsource-variable/inter, lucide-react, dependencies, country-flag-icons, @fontsource-variable/inter, lucide-react, react (+14 more)

### Community 6 - "useSimulador.ts"
Cohesion: 0.12
Nodes (18): CarrosselPresets(), DESCRICAO, NOME, Props, PRESETS, AjusteProps, Simulador(), clamp() (+10 more)

### Community 7 - "Particle Life Sim — Spec e registro do projeto"
Cohesion: 0.12
Nodes (17): Critérios de pronto, Decisões técnicas, Depois, Em aberto (para retomar), Escopo, Estrutura, Feito, Funcionalidades (ordem sugerida) (+9 more)

### Community 8 - "presets.behavior.test.js"
Cohesion: 0.21
Nodes (12): cache, elongation(), groups(), measure(), measures(), minImg(), mulberry32(), sameColorNeighborFrac() (+4 more)

### Community 9 - "devDependencies"
Cohesion: 0.13
Nodes (15): devDependencies, @types/react, @types/react-dom, @types/three, typescript, vite, @vitejs/plugin-react, vitest (+7 more)

### Community 10 - "tr-scan.mjs"
Cohesion: 0.36
Nodes (7): arquivos(), chaves(), desescapar(), ESC, fechaChave(), literal(), varrer()

### Community 14 - "Secao.tsx"
Cohesion: 0.60
Nodes (5): lembrada(), lembrar(), nomeChave(), Props, Secao()

## Knowledge Gaps
- **107 isolated node(s):** `name`, `private`, `type`, `dev`, `build` (+102 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `tr()` connect `tr` to `i18n.ts`, `Inicio.tsx`, `useSimulador.ts`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Why does `Particle Life Sim — Spec e registro do projeto` connect `Particle Life Sim — Spec e registro do projeto` to `Product`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Why does `PRESETS` connect `useSimulador.ts` to `presets.behavior.test.js`, `tr`, `Inicio.tsx`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **What connects `name`, `private`, `type` to the rest of the system?**
  _107 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Product` be split into smaller, more focused modules?**
  _Cohesion score 0.06439393939393939 - nodes in this community are weakly interconnected._
- **Should `i18n.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11904761904761904 - nodes in this community are weakly interconnected._
- **Should `tr` be split into smaller, more focused modules?**
  _Cohesion score 0.12195121951219512 - nodes in this community are weakly interconnected._