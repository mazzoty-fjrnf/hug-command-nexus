import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useAdmin } from "@/contexts/AdminContext";
import { usePedidos } from "@/hooks/usePedidos";
import { usePedidoTick } from "@/hooks/usePedidoTick";
import { PedidosTable } from "@/components/admin/PedidosTable";
import { SectionSkeleton } from "@/components/admin/SectionSkeleton";
import { PedidosKPIs } from "@/components/admin/pedidos/PedidosKPIs";
import {
  PedidosToolbar,
  type View,
  type QuickFilter,
} from "@/components/admin/pedidos/PedidosToolbar";
import { PedidosKanban } from "@/components/admin/pedidos/PedidosKanban";
import { PedidoDrawer } from "@/components/admin/pedidos/PedidoDrawer";
import type { PedidoRow } from "@/components/admin/PedidoModal";
import { tocarBipe, marcarInteracao, podeTocar } from "@/modules/mesas/services/notificacao-sonora";

export const Route = createFileRoute("/$slug/admin/pedidos")({
  component: PedidosPage,
});

const VIEW_KEY = "pedidos.view";
const NOVO_BADGE_MS = 10_000;

function getInitialView(): View {
  if (typeof window === "undefined") return "kanban";
  const saved = window.localStorage.getItem(VIEW_KEY);
  if (saved === "kanban" || saved === "table") return saved;
  return window.matchMedia("(min-width: 768px)").matches ? "kanban" : "table";
}

function PedidosPage() {
  const { tenant } = useAdmin();
  const { pedidos, itensCount, applyOptimistic } = usePedidos(tenant?.id, { subscribe: true });

  const [view, setViewState] = useState<View>(getInitialView);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("todos");
  const [selecionado, setSelecionado] = useState<PedidoRow | null>(null);
  const [novosIds, setNovosIds] = useState<Set<string>>(new Set());

  const now = usePedidoTick();
  const seenIdsRef = useRef<Set<string> | null>(null);

  // Habilita áudio no primeiro gesto da página
  useEffect(() => {
    const h = () => marcarInteracao();
    window.addEventListener("pointerdown", h, { once: true });
    window.addEventListener("keydown", h, { once: true });
    return () => {
      window.removeEventListener("pointerdown", h);
      window.removeEventListener("keydown", h);
    };
  }, []);

  // Persiste view
  function setView(v: View) {
    setViewState(v);
    try { window.localStorage.setItem(VIEW_KEY, v); } catch { /* ignore */ }
  }

  // Debounce da busca
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim().toLowerCase()), 200);
    return () => clearTimeout(t);
  }, [query]);

  // Detecção de novos pedidos via diff entre snapshots
  useEffect(() => {
    if (!pedidos) return;
    const ids = new Set(pedidos.map((p) => p.id));
    if (seenIdsRef.current === null) {
      seenIdsRef.current = ids;
      return;
    }
    const novos: string[] = [];
    for (const p of pedidos) {
      if (!seenIdsRef.current.has(p.id)) novos.push(p.id);
    }
    seenIdsRef.current = ids;

    if (novos.length > 0) {
      const novosPedidos = pedidos.filter((p) => novos.includes(p.id));
      novosPedidos.forEach((p) => {
        toast.success(`Novo pedido #${p.numero}`, {
          description: p.mesa_numero ? `Mesa ${p.mesa_numero}` : p.cliente_nome ?? undefined,
        });
      });
      if (podeTocar()) tocarBipe();
      setNovosIds((prev) => {
        const next = new Set(prev);
        novos.forEach((id) => next.add(id));
        return next;
      });
      novos.forEach((id) => {
        setTimeout(() => {
          setNovosIds((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
        }, NOVO_BADGE_MS);
      });
    }
  }, [pedidos]);

  const filtrados = useMemo<PedidoRow[] | null>(() => {
    if (!pedidos) return null;
    let out = pedidos as unknown as PedidoRow[];

    if (debouncedQuery) {
      out = out.filter((p) => {
        const num = String(p.numero);
        const cliente = (p.cliente_nome ?? "").toLowerCase();
        return num.includes(debouncedQuery) || cliente.includes(debouncedQuery);
      });
    }

    if (quickFilter === "atrasados") {
      out = out.filter((p) => {
        if (p.status !== "novo" && p.status !== "preparo") return false;
        const min = Math.floor((now - new Date(p.criado_em).getTime()) / 60_000);
        return min > 15;
      });
    } else if (quickFilter === "aguardando_pgto") {
      out = out.filter((p) => !p.forma_pagamento && p.status !== "cancelado");
    }

    return out;
  }, [pedidos, debouncedQuery, quickFilter, now]);

  if (!filtrados || !pedidos) return <SectionSkeleton />;

  const all = pedidos as unknown as PedidoRow[];
  const emAndamento = all.filter((p) => p.status === "novo" || p.status === "preparo").length;
  const atrasadosCount = all.filter((p) => {
    if (p.status !== "novo" && p.status !== "preparo") return false;
    return Math.floor((now - new Date(p.criado_em).getTime()) / 60_000) > 15;
  }).length;
  const prontosCount = all.filter((p) => p.status === "pronto").length;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="display-l text-fg-1">Pedidos</h1>
        <p className="mt-2 text-sm text-fg-3">
          Tempo real · <span className="font-mono tabular text-fg-2 font-semibold">{emAndamento}</span> em andamento
        </p>
      </header>

      <PedidosKPIs pedidos={all} />

      <PedidosToolbar
        query={query}
        setQuery={setQuery}
        view={view}
        setView={setView}
        quickFilter={quickFilter}
        setQuickFilter={setQuickFilter}
        atrasadosCount={atrasadosCount}
        prontosCount={prontosCount}
      />

      {view === "kanban" ? (
        <PedidosKanban
          pedidos={filtrados}
          itensCount={itensCount}
          novosIds={novosIds}
          onSelect={setSelecionado}
          applyOptimistic={applyOptimistic}
        />
      ) : (
        <PedidosTable
          pedidos={filtrados}
          itensCount={itensCount}
          onSelect={setSelecionado}
          applyOptimistic={applyOptimistic}
        />
      )}

      <PedidoDrawer
        pedido={selecionado}
        onClose={() => setSelecionado(null)}
        applyOptimistic={applyOptimistic}
      />
    </div>
  );
}
