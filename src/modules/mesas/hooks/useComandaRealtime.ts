import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ItemAoVivo = {
  id: string;
  nome: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
  observacao: string | null;
};

export type PedidoAoVivo = {
  id: string;
  numero: number;
  status: "novo" | "preparo" | "pronto" | "conta" | string;
  total: number;
  criado_em: string;
  atualizado_em: string;
  itens: ItemAoVivo[];
};

export type ComandaAoVivoData = {
  comanda: { id: string; total: number; pessoas: number; aberta_em: string; status: string } | null;
  pedidos: PedidoAoVivo[];
};

const VAZIO: ComandaAoVivoData = { comanda: null, pedidos: [] };

function diffNovos(prev: ComandaAoVivoData, next: ComandaAoVivoData): {
  novosPedidos: Set<string>;
  novosItens: Set<string>;
  statusAlterado: Set<string>;
} {
  const prevPedidos = new Map(prev.pedidos.map((p) => [p.id, p]));
  const novosPedidos = new Set<string>();
  const novosItens = new Set<string>();
  const statusAlterado = new Set<string>();
  for (const p of next.pedidos) {
    const ant = prevPedidos.get(p.id);
    if (!ant) {
      novosPedidos.add(p.id);
      for (const it of p.itens) novosItens.add(it.id);
      continue;
    }
    if (ant.status !== p.status) statusAlterado.add(p.id);
    const itensAntes = new Set(ant.itens.map((i) => i.id));
    for (const it of p.itens) {
      if (!itensAntes.has(it.id)) novosItens.add(it.id);
    }
  }
  return { novosPedidos, novosItens, statusAlterado };
}

/**
 * Carrega a comanda da mesa via RPC pública e refaz polling enquanto a aba
 * está visível. Marca itens/pedidos recém-chegados por ~2s para o componente
 * animar a entrada.
 */
export function useComandaRealtime(
  tenantId: string | null | undefined,
  mesaNumero: string | null | undefined,
  options: { intervaloVisivelMs?: number; intervaloOcultoMs?: number } = {},
) {
  const intervaloVisivel = options.intervaloVisivelMs ?? 3000;
  const intervaloOculto = options.intervaloOcultoMs ?? 20000;

  const [data, setData] = useState<ComandaAoVivoData>(VAZIO);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [destaqueAt, setDestaqueAt] = useState<number>(0);
  const novosPedidosRef = useRef<Set<string>>(new Set());
  const novosItensRef = useRef<Set<string>>(new Set());
  const statusAlteradoRef = useRef<Set<string>>(new Set());
  const dataRef = useRef<ComandaAoVivoData>(VAZIO);
  const isFirstLoadRef = useRef(true);

  const carregar = useCallback(async () => {
    if (!tenantId || !mesaNumero) return;
    try {
      const { data: rpc, error } = await supabase.rpc("get_comanda_publica", {
        _tenant: tenantId,
        _mesa_numero: String(mesaNumero),
      });
      if (error) throw error;
      const next = (rpc as ComandaAoVivoData | null) ?? VAZIO;
      const safe: ComandaAoVivoData = {
        comanda: next?.comanda ?? null,
        pedidos: next?.pedidos ?? [],
      };
      if (!isFirstLoadRef.current) {
        const diff = diffNovos(dataRef.current, safe);
        if (diff.novosPedidos.size || diff.novosItens.size || diff.statusAlterado.size) {
          diff.novosPedidos.forEach((id) => novosPedidosRef.current.add(id));
          diff.novosItens.forEach((id) => novosItensRef.current.add(id));
          diff.statusAlterado.forEach((id) => statusAlteradoRef.current.add(id));
          setDestaqueAt(Date.now());
          setTimeout(() => {
            diff.novosPedidos.forEach((id) => novosPedidosRef.current.delete(id));
            diff.novosItens.forEach((id) => novosItensRef.current.delete(id));
            diff.statusAlterado.forEach((id) => statusAlteradoRef.current.delete(id));
            setDestaqueAt((d) => d + 1);
          }, 2200);
        }
      }
      isFirstLoadRef.current = false;
      dataRef.current = safe;
      setData(safe);
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar comanda");
    } finally {
      setLoading(false);
    }
  }, [tenantId, mesaNumero]);

  useEffect(() => {
    if (!tenantId || !mesaNumero) {
      setData(VAZIO);
      setLoading(false);
      return;
    }
    setLoading(true);
    isFirstLoadRef.current = true;
    dataRef.current = VAZIO;
    carregar();
    let timer: ReturnType<typeof setInterval>;
    const start = () => {
      clearInterval(timer);
      const intervalo =
        typeof document !== "undefined" && document.visibilityState === "hidden"
          ? intervaloOculto
          : intervaloVisivel;
      timer = setInterval(carregar, intervalo);
    };
    start();
    const onVis = () => {
      if (document.visibilityState === "visible") carregar();
      start();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tenantId, mesaNumero, carregar, intervaloVisivel, intervaloOculto]);

  return {
    ...data,
    loading,
    erro,
    recarregar: carregar,
    novosPedidos: novosPedidosRef.current,
    novosItens: novosItensRef.current,
    statusAlterado: statusAlteradoRef.current,
    destaqueAt,
  };
}