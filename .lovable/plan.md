## Operações de caixa — separação por perfil

Decisão chave: **caixa opera turno, admin gerencia financeiro**. Reforço/Sangria ficam no PDV (rotina do operador), Despesa migra para o painel admin (responsabilidade do dono), junto com histórico, KPIs e exportação.

---

### 1. PDV — substituir `CaixaModal` por `OperacoesSheet` (2 cards)

`src/routes/$slug.pdv.tsx`: remover o `CaixaModal` inline (linhas ~1310–1390) e o botão "Caixa" passa a abrir o novo sheet.

**Novo componente** `src/modules/caixa/components/OperacoesSheet.tsx` (vaul Drawer):
- 2 cards lado a lado (`grid-cols-2`, h-32): `Reforço` (ArrowDownToLine, success) · `Sangria` (ArrowUpFromLine, destructive)
- Nota discreta `text-muted-foreground text-xs`: "Despesas ficam no painel admin."
- Ao tocar → empilha a tela de valor dentro do mesmo Drawer (substitui conteúdo, mantém handle)

**Tela de valor** `src/modules/caixa/components/ValorNumpad.tsx` (reusável PDV + admin):
- Display: `font-mono text-5xl` "R$ 0,00" (acumula centavos: tecla 1 → 0,01; 1,2,3 → 1,23)
- Numpad 3×4, botões `h-12` (PDV) / `h-14` (admin), `motion-safe:active:scale-[0.97]` 80ms
- Layout `[1][2][3] [4][5][6] [7][8][9] [⌫][0][OK]`
- Textarea motivo opcional (2 linhas) — vira obrigatório quando prop `motivoObrigatorio`
- Slot de chips opcional acima do motivo (usado pela Despesa)
- Botão OK na cor da operação; desabilita se `valor <= 0` ou validação pendente
- Submit: fecha otimisticamente → insert via service → toast; rollback + reabrir em erro

---

### 2. Admin — nova rota `/$slug/admin/caixa`

`src/routes/$slug.admin.caixa.tsx` (guard `["admin"]`, herda do `_admin` que já bloqueia caixa/garçom).

`src/components/admin/AdminSidebar.tsx`: novo item `{ to: "/$slug/admin/caixa", icon: Wallet, label: "Caixa" }` antes de Relatórios.

**Layout da página:**
- **KPIs (3 cards)** Bricolage tabular: `Saldo do período` (sucesso se ≥ 0, erro se negativo) · `Entradas` (text-success) · `Saídas` (text-destructive)
- **Toolbar**:
  - Chips de período: `Hoje · 7 dias · 30 dias · Período` (último abre dois `<input type=date>` lado a lado)
  - Select tipo: `Todos · Reforço · Sangria · Despesa`
  - Busca debounced 300ms por motivo (`useDebouncedValue`)
  - Botão primário "Nova operação" (brasa) → abre `OperacoesSheet` versão admin com 3 cards (inclui Despesa)
  - Botão secundário "Exportar CSV" (outline, Download icon)
- **Tabela** `Data/hora · Operação · Categoria · Motivo · Valor · Usuário`:
  - Badges: Reforço `bg-success/15 text-success`, Sangria `bg-destructive/15 text-destructive`, Despesa `bg-warning/15 text-warning`
  - Valor `font-mono tabular-nums`, sinal `+` verde / `−` vermelho
  - Empty state via `EmptyState` (icon Wallet)
  - Skeleton durante carregamento

---

### 3. Sheet de despesa (só admin)

Mesmo `OperacoesSheet`, mas variante `mode="admin"` mostra 3 cards. Tocar **Despesa** → `ValorNumpad` com:
- Chips de categoria (obrigatório): `Fornecedor · Insumos · Gás/Energia · Limpeza · Manutenção · Outros` — exportados de `domain.ts` como `CATEGORIAS_DESPESA`
- Motivo obrigatório (textarea 2 linhas)
- Confirmar habilita só com `valor > 0 && categoria && motivo.trim()`
- Insert com `tipo: "saida"` + `categoria` + `motivo`

---

### 4. Migration

```sql
ALTER TABLE public.movimentacoes_caixa
  ADD COLUMN categoria text;

ALTER TABLE public.movimentacoes_caixa
  ADD CONSTRAINT movimentacoes_caixa_categoria_len
  CHECK (categoria IS NULL OR char_length(categoria) <= 40);

CREATE INDEX IF NOT EXISTS idx_mov_caixa_tenant_criado
  ON public.movimentacoes_caixa (tenant_id, criado_em DESC);
```

RLS atual (`mov_caixa_auth`) já cobre a nova coluna — sem alterações.

---

### 5. Backend / service

`src/modules/caixa/types/caixa.types.ts`: adicionar `categoria?: string | null` em `MovimentacaoInput`.

`src/modules/caixa/services/caixa.service.ts`: repassar `categoria` no insert; manter auditoria de sangria/suprimento e adicionar auditoria para despesa (`acao: "caixa.fechar"` com `detalhes.subtipo: "despesa"`).

`src/modules/caixa/domain.ts`: exportar
```ts
export const CATEGORIAS_DESPESA = [
  "Fornecedor","Insumos","Gás/Energia","Limpeza","Manutenção","Outros"
] as const;
```

Novo hook `src/modules/caixa/hooks/useMovimentacoes.ts`: lista por período/tipo/busca + cálculo de KPIs derivados (saldo/entradas/saídas) + realtime via canal existente.

Util `src/modules/caixa/utils/exportCsv.ts`: gera Blob com BOM `\uFEFF`, separador `;`, valores BRL formatados, faz download via `<a download>`.

---

### 6. Tokens e regras visuais (obrigatório)

- Cores: só tokens (`text-success`, `bg-destructive/15`, `text-warning`, `bg-brasa`, etc.) — zero hex em componentes
- Ícones: apenas Lucide stroke 2 (`Wallet, ArrowDownToLine, ArrowUpFromLine, Receipt, Download, Search, Calendar, Delete`)
- Fontes: `font-mono` em valores e horários, `font-sans` (DM Sans) em labels, `font-display` (Bricolage) em KPIs
- Animação: `vaul` padrão + `motion-safe:active:scale-[0.97]` 80ms no numpad
- Currency: sempre `R$ 1.234,56` via `formatBRL`
- Targets ≥ 44px (numpad PDV h-12 ≈ 48; admin h-14)

---

### Arquivos tocados (resumo)

**Novos:**
- `src/modules/caixa/components/OperacoesSheet.tsx`
- `src/modules/caixa/components/ValorNumpad.tsx`
- `src/modules/caixa/components/CategoriaChips.tsx`
- `src/modules/caixa/hooks/useMovimentacoes.ts`
- `src/modules/caixa/utils/exportCsv.ts`
- `src/routes/$slug.admin.caixa.tsx`

**Editados:**
- `src/routes/$slug.pdv.tsx` (remove `CaixaModal`, usa `OperacoesSheet mode="pdv"`)
- `src/components/admin/AdminSidebar.tsx` (item Caixa)
- `src/modules/caixa/services/caixa.service.ts` (`categoria` + auditoria despesa)
- `src/modules/caixa/types/caixa.types.ts` (`categoria`)
- `src/modules/caixa/domain.ts` (`CATEGORIAS_DESPESA`)
- `src/modules/caixa/index.ts` (reexports)

**Migration:** 1 (coluna + check + index).

---

### Fora de escopo (confirmado)
Fiado / pré-pago · fechamento mensal / DRE · foto de comprovante · múltiplos caixas simultâneos.