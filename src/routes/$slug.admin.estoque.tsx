import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { toast } from "sonner";
import { useAdmin } from "@/contexts/AdminContext";
import { useEstoqueItens } from "@/modules/estoque/hooks/useEstoqueItens";
import {
  registrarMovimentacao,
  arquivarItem,
  editarItem,
} from "@/modules/estoque/services/estoque.service";
import {
  calcularStatus,
  type CategoriaEstoque,
  type EstoqueItem,
  type TipoMovimentacao,
  UNIDADE_LABEL,
} from "@/modules/estoque/types/estoque.types";
import { SectionSkeleton } from "@/components/admin/SectionSkeleton";
import { EstoqueKPIs } from "@/components/admin/estoque/EstoqueKPIs";
import { EstoqueToolbar } from "@/components/admin/estoque/EstoqueToolbar";
import { EstoqueTabela } from "@/components/admin/estoque/EstoqueTabela";
import { EstoqueItemDrawer } from "@/components/admin/estoque/EstoqueItemDrawer";
import {
  MovimentacaoDrawer,
  type MovimentacaoIntent,
} from "@/components/admin/estoque/MovimentacaoDrawer";

export const Route = createFileRoute("/$slug/admin/estoque")({
  component: EstoquePage,
});

function EstoquePage() {
  const { tenant } = useAdmin();
  const [incluirArquivados, setIncluirArquivados] = useState(false);
  const { itens, applyOptimistic, reload } = useEstoqueItens(tenant?.id, {
    incluirArquivados,
  });

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [categoria, setCategoria] = useState<CategoriaEstoque | "todas">("todas");
  const [apenasCriticos, setApenasCriticos] = useState(false);
  const [itemEdit, setItemEdit] = useState<EstoqueItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [movIntent, setMovIntent] = useState<MovimentacaoIntent | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim().toLowerCase()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const all = itens ?? [];
  const criticosCount = useMemo(
    () =>
      all.filter(
        (it) => it.ativo && calcularStatus(it.quantidade_atual, it.quantidade_minima) === "critico",
      ).length,
    [all],
  );

  const filtrados = useMemo(() => {
    return all.filter((it) => {
      if (categoria !== "todas" && it.categoria !== categoria) return false;
      if (debouncedQuery) {
        const nome = it.nome.toLowerCase();
        const cod = (it.codigo ?? "").toLowerCase();
        if (!nome.includes(debouncedQuery) && !cod.includes(debouncedQuery)) return false;
      }
      if (apenasCriticos) {
        const s = calcularStatus(it.quantidade_atual, it.quantidade_minima);
        if (s !== "critico" && s !== "atencao") return false;
      }
      return true;
    });
  }, [all, categoria, debouncedQuery, apenasCriticos]);

  if (!itens) return <SectionSkeleton />;
  if (!tenant) return null;

  async function handleMovimentar(args: {
    item: EstoqueItem;
    tipo: TipoMovimentacao;
    quantidade: number;
    motivo: string | null;
    novoSaldo: number;
  }) {
    const rollback = applyOptimistic(args.item.id, {
      quantidade_atual: args.novoSaldo,
      ultima_movimentacao_em: new Date().toISOString(),
    });
    try {
      await registrarMovimentacao({
        item_id: args.item.id,
        tipo: args.tipo,
        quantidade: args.quantidade,
        motivo: args.motivo,
      });
      const acao =
        args.tipo === "entrada"
          ? "Entrada registrada"
          : args.tipo === "saida"
            ? "Saída registrada"
            : args.tipo === "ajuste_inventario"
              ? "Inventário ajustado"
              : "Correção registrada";
      toast.success(`${acao}. Novo saldo: ${fmt(args.novoSaldo)} ${UNIDADE_LABEL[args.item.unidade]}`);
    } catch (err) {
      rollback();
      toast.error((err as Error).message ?? "Erro ao registrar movimentação.");
    }
  }

  async function handleArquivar(item: EstoqueItem) {
    const rollback = applyOptimistic(item.id, { ativo: false });
    try {
      await arquivarItem(item.id);
      toast.success(`${item.nome} arquivado.`);
      if (!incluirArquivados) reload();
    } catch (err) {
      rollback();
      toast.error((err as Error).message ?? "Erro ao arquivar item.");
    }
  }

  async function handleRestaurar(item: EstoqueItem) {
    const rollback = applyOptimistic(item.id, { ativo: true });
    try {
      await editarItem(item.id, { ativo: true });
      toast.success(`${item.nome} restaurado.`);
    } catch (err) {
      rollback();
      toast.error((err as Error).message ?? "Erro ao restaurar item.");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="display-l text-fg-1">Estoque</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Controle de insumos · <span className="font-mono tabular text-foreground font-semibold">{criticosCount}</span>{" "}
            {criticosCount === 1 ? "item crítico" : "itens críticos"}
          </p>
        </div>
        <ChecklistLink />
      </header>

      <EstoqueKPIs itens={all} />

      <EstoqueToolbar
        query={query}
        setQuery={setQuery}
        categoria={categoria}
        setCategoria={setCategoria}
        apenasCriticos={apenasCriticos}
        setApenasCriticos={setApenasCriticos}
        criticosCount={criticosCount}
        incluirArquivados={incluirArquivados}
        setIncluirArquivados={setIncluirArquivados}
        onNovo={() => {
          setItemEdit(null);
          setDrawerOpen(true);
        }}
      />

      <EstoqueTabela
        itens={filtrados}
        onSelect={(it) => {
          setItemEdit(it);
          setDrawerOpen(true);
        }}
        onMovimentar={(item, tipo) => setMovIntent({ item, tipo })}
        onArquivar={handleArquivar}
        onRestaurar={handleRestaurar}
      />

      <EstoqueItemDrawer
        open={drawerOpen}
        item={itemEdit}
        tenantId={tenant.id}
        onClose={() => setDrawerOpen(false)}
        onSaved={() => reload()}
        onArchive={handleArquivar}
      />

      <MovimentacaoDrawer
        intent={movIntent}
        onClose={() => setMovIntent(null)}
        onConfirm={handleMovimentar}
      />
    </div>
  );
}

function fmt(n: number) {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

function ChecklistLink() {
  const { slug = "" } = useParams({ strict: false }) as { slug?: string };
  return (
    <Link
      to="/$slug/admin/estoque/checklist"
      params={{ slug }}
      className="h-10 px-4 inline-flex items-center gap-2 rounded-xl bg-surface border border-border text-sm font-medium hover:border-brasa/40 transition-colors"
    >
      Checklist Fase 1
    </Link>
  );
}
