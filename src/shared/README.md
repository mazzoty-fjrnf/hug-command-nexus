# src/shared

Utilitários reutilizáveis e genéricos. Independentes de domínio.

## Princípios

- **Apenas reutilização genérica**: formatters, validators, helpers de UI,
  storage local, lookups públicos.
- **NUNCA regra operacional de domínio** — isso vive em
  `src/modules/<dominio>/`.
- **NUNCA dependência de Supabase, tenant ou auth** — use
  `src/infrastructure/`.
- Sem efeitos colaterais no import. Sem segredos.

## Layout atual

```
shared/
├── format/
│   └── currency.ts        # formatBRL
├── utils/
│   └── cn.ts              # cn (clsx + tailwind-merge)
├── validations/
│   └── cpf.ts             # validarCpf, formatCpf, formatCpfWithCaret, cpfDigits
├── services/
│   └── viacep.ts          # busca CEP no ViaCEP
├── storage/
│   └── cliente-storage.ts # persistência local de cliente delivery
└── index.ts               # fachada
```

## Compatibilidade

`src/lib/*.ts` correspondentes (`format.ts`, `utils.ts`, `cpf.ts`, `viacep.ts`,
`cliente-storage.ts`) viraram wrappers que re-exportam de `@/shared/*`. Imports
antigos continuam funcionando.