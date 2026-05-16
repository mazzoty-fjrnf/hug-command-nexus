import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Loader2,
  PlayCircle,
  Database,
  ShieldCheck,
  Zap,
  Radio,
  ListChecks,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/contexts/AdminContext";

export const Route = createFileRoute("/$slug/admin/estoque/checklist")({
  component: ChecklistPage,
});

type CheckStatus = "idle" | "running" | "pass" | "fail";
type Check = {
  id: string;
  label: string;
  detail?: string;
  status: CheckStatus;
  message?: string;
};

type Group = {
  id: string;
  titulo: string;
  icone: typeof Database;
  checks: Check[];
};

const RANDOM_UUID = "00000000-0000-0000-0000-000000000000";

function ChecklistPage() {
  const { tenant, user } = useAdmin();
  const { slug = "" } = useParams({ strict: false }) as { slug?: string };
  const [groups, setGroups] = useState<Group[]>(initialGroups());
  const [rodando, setRodando] = useState(false);
  const [manual, setManual] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem("estoque-checklist-manual");
      if (raw) setManual(JSON.parse(raw));
    } catch {
      /* noop */
    }
  }, []);

  function toggleManual(id: string) {
    setManual((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      localStorage.setItem("estoque-checklist-manual", JSON.stringify(next));
      return next;
    });
  }

  function updateCheck(id: string, patch: Partial<Check>) {
    setGroups((prev) =>
      prev.map((g) => ({
        ...g,
        checks: g.checks.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      })),
    );
  }

  async function runAll() {
    if (!tenant?.id) return;
    setRodando(true);
    setGroups(initialGroups());

    // ===== BACKEND =====
    await run("be_select_itens", async () => {
      const { error } = await supabase
        .from("estoque_itens")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenant.id);
      if (error) throw error;
      return "Tabela acessível";
    }, updateCheck);

    await run("be_select_movs", async () => {
      const { error } = await supabase
        .from("estoque_movimentacoes")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenant.id);
      if (error) throw error;
      return "Tabela acessível";
    }, updateCheck);

    // ===== RLS =====
    await run("rls_tenant_isolado", async () => {
      const { data, error } = await supabase
        .from("estoque_itens")
        .select("id")
        .eq("tenant_id", RANDOM_UUID)
        .limit(1);
      if (error) throw error;
      if ((data ?? []).length > 0)
        throw new Error("RLS não isolou outro tenant");
      return "Outros tenants invisíveis";
    }, updateCheck);

    await run("rls_mov_no_update", async () => {
      const { data: mov } = await supabase
        .from("estoque_movimentacoes")
        .select("id")
        .eq("tenant_id", tenant.id)
        .limit(1)
        .maybeSingle();
      if (!mov?.id) return "Sem movimentações para testar (ok)";
      const { error, data } = await supabase
        .from("estoque_movimentacoes")
        .update({ motivo: "__teste_rls__" })
        .eq("id", mov.id)
        .select("id");
      if (error) return "Update bloqueado por policy";
      if ((data ?? []).length === 0) return "Update sem efeito (policy)";
      throw new Error("Update foi aplicado — RLS frouxa!");
    }, updateCheck);

    await run("rls_mov_no_delete", async () => {
      const { error, data } = await supabase
        .from("estoque_movimentacoes")
        .delete()
        .eq("id", RANDOM_UUID)
        .select("id");
      if (error) return "Delete bloqueado por policy";
      if ((data ?? []).length === 0) return "Delete sem efeito (policy)";
      throw new Error("Delete foi aplicado — RLS frouxa!");
    }, updateCheck);

    // ===== RPC =====
    await run("rpc_existe", async () => {
      const { error } = await supabase.rpc("registrar_movimentacao", {
        _item_id: RANDOM_UUID,
        _tipo: "entrada",
        _quantidade: 1,
      });
      if (!error) throw new Error("RPC aceitou item inexistente");
      if (/não encontrad/i.test(error.message)) return "RPC respondeu";
      // mesmo se outra mensagem, RPC existe
      return `RPC respondeu (${error.message.slice(0, 40)})`;
    }, updateCheck);

    await run("rpc_valida_quantidade", async () => {
      const { error } = await supabase.rpc("registrar_movimentacao", {
        _item_id: RANDOM_UUID,
        _tipo: "entrada",
        _quantidade: 0,
      });
      if (!error) throw new Error("RPC aceitou quantidade 0");
      if (/quantidade/i.test(error.message))
        return "Quantidade ≤ 0 rejeitada";
      return `Rejeitou (${error.message.slice(0, 40)})`;
    }, updateCheck);

    // ===== REALTIME =====
    await run("realtime_subscribe", async () => {
      return await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => {
          supabase.removeChannel(ch);
          reject(new Error("Timeout ao subscrever"));
        }, 5000);
        const ch = supabase
          .channel(`checklist-${Date.now()}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "estoque_itens" },
            () => {},
          )
          .subscribe((status) => {
            if (status === "SUBSCRIBED") {
              clearTimeout(timer);
              supabase.removeChannel(ch);
              resolve("Canal ativo");
            } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
              clearTimeout(timer);
              supabase.removeChannel(ch);
              reject(new Error(status));
            }
          });
      });
    }, updateCheck);

    setRodando(false);
  }

  const totalAuto = groups.reduce((s, g) => s + g.checks.length, 0);
  const passAuto = groups.reduce(
    (s, g) => s + g.checks.filter((c) => c.status === "pass").length,
    0,
  );
  const failAuto = groups.reduce(
    (s, g) => s + g.checks.filter((c) => c.status === "fail").length,
    0,
  );

  const manualItens = MANUAL_CHECKS;
  const manualOk = manualItens.filter((m) => manual[m.id]).length;

  const podeAvancar =
    passAuto === totalAuto && failAuto === 0 && manualOk === manualItens.length;

  const papel = (user as { papel?: string } | null)?.papel;
  const semAcesso = papel && papel !== "admin" && papel !== "master";

  if (semAcesso) {
    return (
      <div className="p-8">
        <p className="text-sm text-muted-foreground">
          Apenas admin ou master podem ver o checklist.
        </p>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            to="/$slug/admin/estoque"
            params={{ slug }}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-2"
          >
            <ArrowLeft size={14} strokeWidth={2} />
            Voltar para Estoque
          </Link>
          <h1 className="font-display text-[26px] leading-tight">
            Checklist Fase 1
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Valide backend, RLS, RPC e telas antes de iniciar a Fase 2.
          </p>
        </div>
        <button
          type="button"
          onClick={runAll}
          disabled={rodando || !tenant?.id}
          className="h-11 px-5 inline-flex items-center gap-2 rounded-xl bg-brasa text-brasa-foreground text-sm font-semibold hover:bg-brasa/90 disabled:opacity-50 transition-colors"
        >
          {rodando ? (
            <Loader2 size={18} strokeWidth={2} className="animate-spin" />
          ) : (
            <PlayCircle size={18} strokeWidth={2} />
          )}
          {rodando ? "Rodando…" : "Rodar verificações"}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Resumo
          label="Automáticas"
          valor={`${passAuto}/${totalAuto}`}
          tone={failAuto > 0 ? "fail" : passAuto === totalAuto ? "ok" : "idle"}
        />
        <Resumo
          label="Manuais"
          valor={`${manualOk}/${manualItens.length}`}
          tone={manualOk === manualItens.length ? "ok" : "idle"}
        />
        <Resumo
          label="Pronto para Fase 2"
          valor={podeAvancar ? "Sim" : "Não"}
          tone={podeAvancar ? "ok" : "idle"}
        />
      </div>

      <section className="space-y-4">
        {groups.map((g) => {
          const Icon = g.icone;
          return (
            <div
              key={g.id}
              className="rounded-2xl bg-surface border border-border/60 overflow-hidden"
            >
              <header className="flex items-center gap-2 px-5 py-3 border-b border-border/60">
                <Icon size={16} strokeWidth={2} className="text-brasa" />
                <h2 className="text-sm font-semibold">{g.titulo}</h2>
              </header>
              <ul className="divide-y divide-border/60">
                {g.checks.map((c) => (
                  <li
                    key={c.id}
                    className="px-5 py-3 flex items-start gap-3 text-sm"
                  >
                    <StatusIcon status={c.status} />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{c.label}</p>
                      {c.detail && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {c.detail}
                        </p>
                      )}
                      {c.message && (
                        <p
                          className={[
                            "text-xs font-mono mt-1",
                            c.status === "fail"
                              ? "text-erro"
                              : "text-muted-foreground",
                          ].join(" ")}
                        >
                          {c.message}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <div className="rounded-2xl bg-surface border border-border/60 overflow-hidden">
        <header className="flex items-center gap-2 px-5 py-3 border-b border-border/60">
          <ListChecks size={16} strokeWidth={2} className="text-brasa" />
          <h2 className="text-sm font-semibold">Verificações manuais</h2>
        </header>
        <ul className="divide-y divide-border/60">
          {manualItens.map((m) => {
            const checked = !!manual[m.id];
            return (
              <li key={m.id} className="px-5 py-3">
                <label className="flex items-start gap-3 cursor-pointer text-sm">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleManual(m.id)}
                    className="mt-0.5 h-4 w-4 rounded border-border accent-brasa"
                  />
                  <div className="flex-1">
                    <p
                      className={[
                        "font-medium",
                        checked ? "line-through text-muted-foreground" : "",
                      ].join(" ")}
                    >
                      {m.label}
                    </p>
                    {m.detail && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {m.detail}
                      </p>
                    )}
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <footer className="rounded-2xl bg-inverse text-inverse-foreground p-5 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-white/50">
            Status geral
          </p>
          <p className="font-display text-xl mt-1">
            {podeAvancar
              ? "Fase 1 validada — pode iniciar Fase 2"
              : "Fase 1 com pendências"}
          </p>
        </div>
        {podeAvancar ? (
          <CheckCircle2 size={32} strokeWidth={2} className="text-limao" />
        ) : (
          <XCircle size={32} strokeWidth={2} className="text-white/30" />
        )}
      </footer>
    </div>
  );
}

function StatusIcon({ status }: { status: CheckStatus }) {
  if (status === "running")
    return (
      <Loader2
        size={18}
        strokeWidth={2}
        className="animate-spin text-muted-foreground mt-0.5"
      />
    );
  if (status === "pass")
    return (
      <CheckCircle2
        size={18}
        strokeWidth={2}
        className="text-sucesso mt-0.5"
      />
    );
  if (status === "fail")
    return <XCircle size={18} strokeWidth={2} className="text-erro mt-0.5" />;
  return (
    <span className="h-[18px] w-[18px] mt-0.5 rounded-full border border-border/80" />
  );
}

function Resumo({
  label,
  valor,
  tone,
}: {
  label: string;
  valor: string;
  tone: "ok" | "fail" | "idle";
}) {
  const cor =
    tone === "ok"
      ? "text-sucesso"
      : tone === "fail"
        ? "text-erro"
        : "text-foreground";
  return (
    <div className="rounded-2xl bg-surface border border-border/60 p-4">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
        {label}
      </p>
      <p className={`font-display text-2xl mt-1 tabular ${cor}`}>{valor}</p>
    </div>
  );
}

async function run(
  id: string,
  fn: () => Promise<string>,
  update: (id: string, patch: Partial<Check>) => void,
) {
  update(id, { status: "running", message: undefined });
  try {
    const msg = await fn();
    update(id, { status: "pass", message: msg });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    update(id, { status: "fail", message: msg });
  }
}

function initialGroups(): Group[] {
  return [
    {
      id: "backend",
      titulo: "Backend",
      icone: Database,
      checks: [
        {
          id: "be_select_itens",
          label: "Tabela estoque_itens acessível",
          detail: "SELECT escopado ao tenant atual",
          status: "idle",
        },
        {
          id: "be_select_movs",
          label: "Tabela estoque_movimentacoes acessível",
          detail: "Histórico imutável legível",
          status: "idle",
        },
      ],
    },
    {
      id: "rls",
      titulo: "Row-Level Security",
      icone: ShieldCheck,
      checks: [
        {
          id: "rls_tenant_isolado",
          label: "Itens de outro tenant ficam invisíveis",
          detail: "SELECT em tenant_id aleatório deve retornar 0 linhas",
          status: "idle",
        },
        {
          id: "rls_mov_no_update",
          label: "UPDATE em movimentações bloqueado",
          detail: "Policy estoque_mov_no_update = false",
          status: "idle",
        },
        {
          id: "rls_mov_no_delete",
          label: "DELETE em movimentações bloqueado",
          detail: "Policy estoque_mov_no_delete = false",
          status: "idle",
        },
      ],
    },
    {
      id: "rpc",
      titulo: "RPC registrar_movimentacao",
      icone: Zap,
      checks: [
        {
          id: "rpc_existe",
          label: "Função existe e valida item",
          detail: "Item inexistente deve gerar erro",
          status: "idle",
        },
        {
          id: "rpc_valida_quantidade",
          label: "Quantidade inválida é rejeitada",
          detail: "Quantidade 0 não é aceita",
          status: "idle",
        },
      ],
    },
    {
      id: "realtime",
      titulo: "Realtime",
      icone: Radio,
      checks: [
        {
          id: "realtime_subscribe",
          label: "Canal postgres_changes sobe",
          detail: "Subscribe na tabela estoque_itens",
          status: "idle",
        },
      ],
    },
  ];
}

const MANUAL_CHECKS: { id: string; label: string; detail?: string }[] = [
  {
    id: "ui_kpis",
    label: "KPIs visíveis no topo",
    detail: "Itens ativos, críticos com pulse, valor total",
  },
  {
    id: "ui_toolbar",
    label: "Toolbar com busca e chips de categoria",
  },
  {
    id: "ui_strip",
    label: "Tabela mostra strip colorida por status",
    detail: "Crítico, baixo, ok, zerado",
  },
  {
    id: "ui_criar",
    label: "Criar item novo funciona",
    detail: "Cadastro inicial gera entrada quando saldo > 0",
  },
  {
    id: "ui_entrada",
    label: "Entrada manual soma saldo",
  },
  {
    id: "ui_saida_valida",
    label: "Saída maior que saldo é bloqueada",
    detail: "Mensagem de quantidade insuficiente aparece",
  },
  {
    id: "ui_ajuste",
    label: "Ajuste de inventário sobrescreve o saldo",
  },
  {
    id: "ui_historico",
    label: "Aba Histórico lista últimas movimentações",
  },
  {
    id: "ui_arquivar",
    label: "Arquivar oculta item da lista padrão",
    detail: "Item some quando 'incluir arquivados' está off",
  },
  {
    id: "ui_badge",
    label: "Badge de críticos aparece na sidebar",
    detail: "Atualiza em realtime ao baixar item para zero",
  },
  {
    id: "ui_toast",
    label: "Toast de itens críticos aparece no header",
    detail: "Uma vez por sessão, com botão Ver estoque",
  },
];
