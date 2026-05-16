import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tenant } from "./TenantContext";

export type AdminUser = {
  id: string;
  email: string;
  nome: string | null;
  papel: string;
  tenant_id: string | null;
};

type AdminContextValue = {
  user: AdminUser | null;
  tenant: Tenant | null;
  loading: boolean;
  pedidosNovos: number;
  estoqueCriticos: number;
  marcarVistos: () => void;
  signOut: () => Promise<void>;
  reload: () => void;
};

const AdminContext = createContext<AdminContextValue>({
  user: null,
  tenant: null,
  loading: true,
  pedidosNovos: 0,
  estoqueCriticos: 0,
  marcarVistos: () => {},
  signOut: async () => {},
  reload: () => {},
});

export function useAdmin() {
  return useContext(AdminContext);
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [pedidosNovos, setPedidosNovos] = useState(0);
  const [estoqueCriticos, setEstoqueCriticos] = useState(0);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        if (!cancelled) {
          setUser(null);
          setTenant(null);
          setLoading(false);
        }
        return;
      }
      const email = sess.session.user.email!;
      const { data } = await supabase
        .from("usuarios")
        .select("id, email, nome, papel, tenant_id, tenants(*)")
        .eq("email", email)
        .maybeSingle();

      const u = data
        ? {
            id: data.id,
            email: data.email,
            nome: data.nome,
            papel: data.papel,
            tenant_id: data.tenant_id,
          }
        : null;
      const t = (data as { tenants?: Tenant | null } | null)?.tenants ?? null;

      if (!cancelled) {
        setUser(u as AdminUser | null);
        setTenant((t as Tenant) ?? null);
        setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [version]);

  // Realtime — pedidos novos
  useEffect(() => {
    if (!tenant?.id) return;
    const channel = supabase
      .channel(`pedidos-tenant-${tenant.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "pedidos", filter: `tenant_id=eq.${tenant.id}` },
        () => setPedidosNovos((n) => n + 1),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [tenant?.id]);

  // Realtime + carga inicial — itens críticos de estoque
  useEffect(() => {
    if (!tenant?.id) return;
    let cancelled = false;
    async function carregar() {
      const { data } = await supabase
        .from("estoque_itens")
        .select("quantidade_atual, quantidade_minima")
        .eq("tenant_id", tenant!.id)
        .eq("ativo", true);
      if (cancelled) return;
      const count = (data ?? []).filter((r) => {
        const a = Number(r.quantidade_atual);
        const m = Number(r.quantidade_minima);
        return a <= 0 || (m > 0 && a <= m);
      }).length;
      setEstoqueCriticos(count);
    }
    carregar();
    const ch = supabase
      .channel(`estoque-criticos-${tenant.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "estoque_itens", filter: `tenant_id=eq.${tenant.id}` },
        () => carregar(),
      )
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(ch);
    };
  }, [tenant?.id]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setTenant(null);
  }, []);

  return (
    <AdminContext.Provider
      value={{
        user,
        tenant,
        loading,
        pedidosNovos,
        estoqueCriticos,
        marcarVistos: () => setPedidosNovos(0),
        signOut,
        reload,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}
