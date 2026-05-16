import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "sonner";
import { TelaMesas } from "@/components/garcom/TelaMesas";
import { TelaComanda } from "@/components/garcom/TelaComanda";
import { carregarMesas, type MesaConfig } from "@/lib/garcom-mesas";
import { HEX, minsSince, type Mesa, type PedidoMesa, type Sessao } from "@/components/garcom/types";
import { requireTenantAndRole } from "@/lib/tenant-guard";

export const Route = createFileRoute("/$slug/garcom")({
  beforeLoad: ({ params }) => requireTenantAndRole(params.slug, ["garcom", "admin"]),
  component: GarcomApp,
});

function GarcomApp() {
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [mesasConfig, setMesasConfig] = useState<MesaConfig[] | null>(null);
  const [pedidosAtivos, setPedidosAtivos] = useState<PedidoMesa[]>([]);
  const [areaAtiva, setAreaAtiva] = useState<string | null>(null);
  const [mesaAberta, setMesaAberta] = useState<Mesa | null>(null);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return;
      const { data: u } = await supabase
        .from("usuarios")
        .select("id,tenant_id,nome,email,papel")
        .eq("email", s.session.user.email!)
        .maybeSingle();
      if (!u) return;
      let tenantId = u.tenant_id as string | null;
      // master sem tenant: usa o tenant demo para visualizar o garçom
      if (!tenantId) {
        const { data: t } = await supabase
          .from("tenants")
          .select("id")
          .eq("slug", "demo")
          .maybeSingle();
        tenantId = (t?.id as string) ?? null;
      }
      if (!tenantId) return;
      setSessao({
        userId: u.id,
        tenantId,
        nome: u.nome ?? u.email?.split("@")[0] ?? "Garçom",
      });
    })();
  }, []);

  // mesas configuradas
  useEffect(() => {
    if (!sessao) return;
    (async () => {
      const lista = await carregarMesas(sessao.tenantId);
      setMesasConfig(lista);
    })();
  }, [sessao]);

  // pedidos ativos + realtime
  useEffect(() => {
    if (!sessao) return;
    let cancelled = false;
    const carregar = async () => {
      const { data } = await supabase
        .from("pedidos")
        .select("id,mesa_numero,status,criado_em")
        .eq("tenant_id", sessao.tenantId)
        .eq("modo", "mesa")
        .in("status", ["novo", "preparo", "pronto", "conta"]);
      if (!cancelled) setPedidosAtivos((data as PedidoMesa[]) ?? []);
    };
    carregar();
    const ch = supabase
      .channel("garcom-mesas")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pedidos", filter: `tenant_id=eq.${sessao.tenantId}` },
        () => carregar(),
      )
      .subscribe();
    const t = setInterval(carregar, 30_000);
    return () => {
      cancelled = true;
      clearInterval(t);
      supabase.removeChannel(ch);
    };
  }, [sessao]);

  const areas = useMemo(() => {
    if (!mesasConfig) return [];
    return Array.from(new Set(mesasConfig.map((m) => m.area)));
  }, [mesasConfig]);

  // define área ativa default
  useEffect(() => {
    if (!areaAtiva && areas.length > 0) setAreaAtiva(areas[0]);
  }, [areas, areaAtiva]);

  const mesasArea: Mesa[] = useMemo(() => {
    if (!mesasConfig || !areaAtiva) return [];
    return mesasConfig
      .filter((m) => m.area === areaAtiva)
      .map<Mesa>((m) => {
        const ativo = pedidosAtivos.find((p) => p.mesa_numero === String(m.numero));
        if (!ativo) return { numero: m.numero, area: m.area, status: "livre" };
        return {
          numero: m.numero,
          area: m.area,
          status: ativo.status === "conta" ? "conta" : "ocupada",
          pedidoId: ativo.id,
          abertaHa: minsSince(ativo.criado_em),
        };
      });
  }, [mesasConfig, areaAtiva, pedidosAtivos]);

  const resumo = useMemo(() => {
    if (!mesasConfig) return { ocupadas: 0, conta: 0, livres: 0 };
    const total = mesasConfig.length;
    const ocupadas = pedidosAtivos.filter((p) => p.status !== "conta").length;
    const conta = pedidosAtivos.filter((p) => p.status === "conta").length;
    const livres = Math.max(0, total - ocupadas - conta);
    return { ocupadas, conta, livres };
  }, [mesasConfig, pedidosAtivos]);

  const iniciais = (sessao?.nome ?? "G")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div
      className="min-h-screen w-full pb-[env(safe-area-inset-bottom)]"
      style={{ background: HEX.canvas, fontFamily: "var(--font-sans)" }}
    >
      <Toaster position="top-center" richColors />
      {!mesaAberta ? (
        <TelaMesas
          sessao={sessao}
          iniciais={iniciais}
          areas={areas}
          areaAtiva={areaAtiva}
          setAreaAtiva={setAreaAtiva}
          mesas={mesasArea}
          resumo={resumo}
          loading={mesasConfig === null}
          onAbrir={(m) => setMesaAberta(m)}
        />
      ) : (
        <TelaComanda
          sessao={sessao!}
          mesa={mesaAberta}
          onVoltar={() => setMesaAberta(null)}
          onMesaFechada={() => setMesaAberta(null)}
        />
      )}
    </div>
  );
}
