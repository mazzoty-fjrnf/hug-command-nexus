# hug-command-nexus — Regras Claude Code

## Este Repositório

Frontend React/TypeScript (Vite + Supabase) do sistema de análises.
O pipeline de análise modular vive no repositório `mazzoty-fjrnf/pipeline`.

## Arquitetura de Dois Repositórios

```
hug-command-nexus/   ← Frontend (UI, APIs, Supabase)
      |                 Exibe resultados do pipeline
      ▼
   pipeline/           ← Motor de Análise
      .claude/            Agentes, skills, hooks, memória
      contracts/          Contratos JSON entre camadas
```

## Regras para este Repositório

1. **Não implementar lógica de análise aqui** — toda análise contábil/financeira/RH fica no repo `pipeline`.
2. **Consumir outputs da Camada 6** — o frontend exibe JSONs conformes com `layer-6-consolidation.schema.json`.
3. **Sem dados sensíveis no frontend** — CPF, salários individuais e dados bancários não devem aparecer em nenhum componente.
4. **Tipagem via contratos** — os tipos TypeScript devem ser derivados dos schemas JSON do repo `pipeline/contracts/`.

## Integrações Esperadas

- Supabase: armazenar outputs do pipeline (Camadas 5, 6, 7)
- Edge Functions: invocar agentes do pipeline
- UI: exibir relatórios executivos (Camada 6) e alertas (Camada 5)

## Convenções de Código

- TypeScript strict mode habilitado
- Componentes em `src/components/`
- Hooks customizados em `src/hooks/`
- Tipos derivados dos contratos JSON em `src/types/pipeline/`
- Nunca expor dados de domínio RH em componentes públicos sem autorização explícita
