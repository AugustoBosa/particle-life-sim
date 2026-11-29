
<!-- regras-globais -->
## Regras globais (graph, idiomas, skill)
- **Graph (graphify):** manter `graphify-out/` sempre atualizado, **com LLM Haiku 5.5** (`claude-haiku-5-5`): extração semântica de docs por subagentes `model: haiku` e nomes de comunidades via `GRAPHIFY_CLAUDE_CLI_MODEL=claude-haiku-5-5 graphify label . --backend=claude-cli --missing-only`. Consultar o grafo antes de abrir arquivos.
- **A cada commit:** atualizar o graph (`graphify update . --force`, o hook `pre-commit` faz isso; se faltar, rodar à mão) e atualizar as traduções afetadas pela mudança (se este projeto tem tradução). Não pular com `--no-verify`.
- **Idiomas:** durante o desenvolvimento, só **pt-BR e inglês**. Depois que o projeto estiver validado e finalizado, completar os **6 idiomas** (pt, en, de, es, fr, it) no modelo do repo `../dog_chair` (`app/src/i18n.ts`, `app/src/locales/`).
- **Skill obrigatória:** invocar `one-skill-to-rule-them-all` no início de toda sessão de trabalho.
