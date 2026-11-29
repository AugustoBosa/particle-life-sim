# Graph Report - particle_life_sim  (2026-11-28)

## Corpus Check
- 39 files · ~20,001 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 248 nodes · 438 edges · 14 communities (12 shown, 2 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `80fc3e6c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Product
- i18n.ts
- tr
- useSimulador.ts
- compilerOptions
- dependencies
- Simulador.tsx
- Particle Life Sim — Spec e registro do projeto
- ForcaDistancia.tsx
- devDependencies
- tr-scan.mjs
- CLAUDE.md
- index-html.md

## God Nodes (most connected - your core abstractions)
1. `tr()` - 24 edges
2. `compilerOptions` - 16 edges
3. `ForcaDistancia()` - 12 edges
4. `num()` - 11 edges
5. `Product` - 11 edges
6. `Particle Life Sim — Spec e registro do projeto` - 11 edges
7. `Fiacao()` - 8 edges
8. `fmt()` - 7 edges
9. `QuadroForcas()` - 7 edges
10. `randomMatrix()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `tr()`  [EXTRACTED]
  src/App.tsx → src/i18n.ts
- `CarrosselPresets()` --calls--> `tr()`  [EXTRACTED]
  src/components/CarrosselPresets.tsx → src/i18n.ts
- `rotulo()` --calls--> `fmt()`  [EXTRACTED]
  src/components/QuadroForcas.tsx → src/components/Fiacao.tsx
- `Fiacao()` --calls--> `nomeCor()`  [EXTRACTED]
  src/components/Fiacao.tsx → src/cores.ts
- `Fiacao()` --calls--> `tr()`  [EXTRACTED]
  src/components/Fiacao.tsx → src/i18n.ts

## Import Cycles
- None detected.

## Communities (14 total, 2 thin omitted)

### Community 0 - "Product"
Cohesion: 0.06
Nodes (28): Componentes, Design, Layout, Movimento, Tokens (`src/styles.css`), Accessibility & Inclusion, Capabilities and Constraints, Evidence on Hand (+20 more)

### Community 1 - "i18n.ts"
Cohesion: 0.11
Nodes (22): App(), href(), Tela, telaDoHash(), BANDEIRA, SeletorIdioma(), bcp47, CATALOGOS (+14 more)

### Community 2 - "tr"
Cohesion: 0.16
Nodes (22): Props, forte(), fundo(), MiniTabela(), Props, QuadroForcas(), rotulo(), ACENTO (+14 more)

### Community 3 - "useSimulador.ts"
Cohesion: 0.15
Nodes (17): MiniSim(), Props, Sim2D, BETA, createState(), randomMatrix(), step(), P (+9 more)

### Community 4 - "compilerOptions"
Cohesion: 0.08
Nodes (24): DOM, DOM.Iterable, ES2023, src, src/**/*.test.js, vite/client, compilerOptions, allowImportingTsExtensions (+16 more)

### Community 5 - "dependencies"
Cohesion: 0.09
Nodes (22): country-flag-icons, @fontsource-variable/inter, lucide-react, dependencies, country-flag-icons, @fontsource-variable/inter, lucide-react, react (+14 more)

### Community 6 - "Simulador.tsx"
Cohesion: 0.15
Nodes (13): CarrosselPresets(), NOME, Props, Fiacao(), lembrada(), lembrar(), nomeChave(), Props (+5 more)

### Community 7 - "Particle Life Sim — Spec e registro do projeto"
Cohesion: 0.12
Nodes (17): Critérios de pronto, Decisões técnicas, Depois, Em aberto (para retomar), Escopo, Estrutura, Feito, Funcionalidades (ordem sugerida) (+9 more)

### Community 8 - "ForcaDistancia.tsx"
Cohesion: 0.26
Nodes (14): fmt(), casos(), curvaPath(), distancia(), ForcaDistancia(), reduzido(), X(), Y() (+6 more)

### Community 9 - "devDependencies"
Cohesion: 0.13
Nodes (15): devDependencies, @types/react, @types/react-dom, @types/three, typescript, vite, @vitejs/plugin-react, vitest (+7 more)

### Community 10 - "tr-scan.mjs"
Cohesion: 0.36
Nodes (7): arquivos(), chaves(), desescapar(), ESC, fechaChave(), literal(), varrer()

## Knowledge Gaps
- **103 isolated node(s):** `name`, `private`, `type`, `dev`, `build` (+98 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `tr()` connect `tr` to `ForcaDistancia.tsx`, `i18n.ts`, `Simulador.tsx`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Why does `Particle Life Sim — Spec e registro do projeto` connect `Particle Life Sim — Spec e registro do projeto` to `Product`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **What connects `name`, `private`, `type` to the rest of the system?**
  _103 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Product` be split into smaller, more focused modules?**
  _Cohesion score 0.06439393939393939 - nodes in this community are weakly interconnected._
- **Should `i18n.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10804597701149425 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.08 - nodes in this community are weakly interconnected._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._