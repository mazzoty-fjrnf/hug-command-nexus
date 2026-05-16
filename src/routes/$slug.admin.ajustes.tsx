import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/contexts/AdminContext";
import { Loader2, Flame, Check, Plus, Trash2 } from "lucide-react";
import { SectionSkeleton } from "@/components/admin/SectionSkeleton";
import { ESTACAO_ICONES_LISTA, iconeEstacao } from "@/lib/estacao-icones";
import { FEATURES_DISPONIVEIS, invalidarFeatures } from "@/hooks/useFeature";
import { mascararWhatsApp, sanitizarNumeroWhatsApp } from "@/lib/whatsapp";

export const Route = createFileRoute("/$slug/admin/ajustes")({
  component: AjustesPage,
});

type Config = {
  id: string;
  tempo_estimado_minutos: number;
  tempo_rush_adicional: number;
  modo_rush_ativo: boolean;
  delivery_ativo: boolean;
  balcao_ativo: boolean;
  mesa_ativo: boolean;
  taxa_entrega: number;
  pix_recebedor: string | null;
  horario_abertura: string | null;
  horario_fechamento: string | null;
};

function AjustesPage() {
  const { tenant, reload: reloadAdmin } = useAdmin();
  const [config, setConfig] = useState<Config | null>(null);
  const [nome, setNome] = useState(tenant?.nome ?? "");
  const [logo, setLogo] = useState(tenant?.logo_url ?? "");
  const [whatsapp, setWhatsapp] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [salvo, setSalvo] = useState(false);

  useEffect(() => {
    if (!tenant?.id) return;
    setNome(tenant.nome);
    setLogo(tenant.logo_url ?? "");
    const w = (tenant as unknown as { whatsapp?: string | null }).whatsapp ?? "";
    setWhatsapp(w ? mascararWhatsApp(w) : "");
    supabase
      .from("configuracoes")
      .select("*")
      .eq("tenant_id", tenant.id)
      .maybeSingle()
      .then(async ({ data }) => {
        if (data) {
          setConfig(data as Config);
          return;
        }
        // cria default se não existir
        const { data: novo } = await supabase
          .from("configuracoes")
          .insert({ tenant_id: tenant.id })
          .select()
          .single();
        if (novo) setConfig(novo as Config);
      });
  }, [tenant?.id]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!tenant || !config) return;
    setBusy(true);
    setSalvo(false);
    const whatsappLimpo = sanitizarNumeroWhatsApp(whatsapp);
    await supabase
      .from("tenants")
      .update({
        nome,
        logo_url: logo || null,
        whatsapp: whatsappLimpo || null,
      } as never)
      .eq("id", tenant.id);
    await supabase
      .from("configuracoes")
      .update({
        tempo_estimado_minutos: config.tempo_estimado_minutos,
        tempo_rush_adicional: config.tempo_rush_adicional,
        delivery_ativo: config.delivery_ativo,
        balcao_ativo: config.balcao_ativo,
        mesa_ativo: config.mesa_ativo,
        taxa_entrega: config.taxa_entrega,
        pix_recebedor: config.pix_recebedor,
        horario_abertura: config.horario_abertura,
        horario_fechamento: config.horario_fechamento,
      })
      .eq("id", config.id);
    setBusy(false);
    setSalvo(true);
    reloadAdmin();
    setTimeout(() => setSalvo(false), 2000);
  }

  async function toggleRush() {
    if (!config) return;
    const novo = !config.modo_rush_ativo;
    setConfig({ ...config, modo_rush_ativo: novo });
    await supabase.from("configuracoes").update({ modo_rush_ativo: novo }).eq("id", config.id);
  }

  if (!config || !tenant) {
    return <SectionSkeleton variant="form" />;
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <button
        type="button"
        onClick={toggleRush}
        className={[
          "w-full rounded-2xl p-5 flex items-center gap-4 transition-all active:scale-[0.99]",
          config.modo_rush_ativo
            ? "bg-brasa text-brasa-foreground shadow-warm-md"
            : "bg-surface border border-border hover:border-brasa/40",
        ].join(" ")}
      >
        <div
          className={[
            "w-12 h-12 rounded-xl inline-flex items-center justify-center",
            config.modo_rush_ativo ? "bg-white/15" : "bg-brasa/10 text-brasa",
          ].join(" ")}
        >
          <Flame size={24} strokeWidth={2} />
        </div>
        <div className="text-left">
          <p className="font-display text-lg leading-tight">Modo Rush</p>
          <p className={`text-sm ${config.modo_rush_ativo ? "text-white/75" : "text-muted-foreground"}`}>
            {config.modo_rush_ativo
              ? `Ativo · adiciona ${config.tempo_rush_adicional} min ao tempo estimado`
              : "Toque para ativar quando estiver cheio"}
          </p>
        </div>
        <div className="ml-auto text-xs uppercase tracking-wider font-semibold">
          {config.modo_rush_ativo ? "Ativo" : "Desativado"}
        </div>
      </button>

      <form onSubmit={salvar} className="bg-surface rounded-2xl shadow-warm-sm p-6 space-y-5">
        <h3 className="font-display text-lg">Restaurante</h3>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Nome">
            <input value={nome} onChange={(e) => setNome(e.target.value)} className={inputCls} required />
          </Field>
          <Field label="Logo (URL)">
            <input value={logo} onChange={(e) => setLogo(e.target.value)} className={inputCls} placeholder="https://…" />
          </Field>
        </div>
        <div>
          <Field label="WhatsApp">
            <input
              value={whatsapp}
              onChange={(e) => setWhatsapp(mascararWhatsApp(e.target.value))}
              className={inputCls}
              placeholder="(11) 99999-9999"
              inputMode="tel"
            />
          </Field>
          <p className="text-xs text-muted-foreground mt-1">
            Número usado no botão de contato do cardápio (delivery e dúvidas). Formato: 5511999999999.
          </p>
        </div>

        <div className="border-t border-border pt-5">
          <h3 className="font-display text-lg mb-4">Operação</h3>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Tempo estimado (min)">
              <input
                type="number"
                min={0}
                value={config.tempo_estimado_minutos}
                onChange={(e) => setConfig({ ...config, tempo_estimado_minutos: Number(e.target.value) })}
                className={`${inputCls} font-mono tabular`}
              />
            </Field>
            <Field label="Adicional do modo rush (min)">
              <input
                type="number"
                min={0}
                value={config.tempo_rush_adicional}
                onChange={(e) => setConfig({ ...config, tempo_rush_adicional: Number(e.target.value) })}
                className={`${inputCls} font-mono tabular`}
              />
            </Field>
          </div>

          <div className="mt-4 flex items-center gap-6 flex-wrap">
            <Toggle
              label="Mesa"
              value={config.mesa_ativo}
              onChange={(v) => setConfig({ ...config, mesa_ativo: v })}
            />
            <Toggle
              label="Balcão"
              value={config.balcao_ativo}
              onChange={(v) => setConfig({ ...config, balcao_ativo: v })}
            />
            <Toggle
              label="Delivery"
              value={config.delivery_ativo}
              onChange={(v) => setConfig({ ...config, delivery_ativo: v })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 mt-4">
            <Field label="Taxa de entrega (R$)">
              <input
                type="number"
                step="0.01"
                min={0}
                value={config.taxa_entrega}
                onChange={(e) => setConfig({ ...config, taxa_entrega: Number(e.target.value) })}
                className={`${inputCls} font-mono tabular`}
              />
            </Field>
            <Field label="Pix recebedor">
              <input
                value={config.pix_recebedor ?? ""}
                onChange={(e) => setConfig({ ...config, pix_recebedor: e.target.value })}
                className={inputCls}
                placeholder="chave Pix do recebedor"
              />
            </Field>
            <Field label="Abertura">
              <input
                type="time"
                value={config.horario_abertura ?? ""}
                onChange={(e) => setConfig({ ...config, horario_abertura: e.target.value || null })}
                className={`${inputCls} font-mono tabular`}
              />
            </Field>
            <Field label="Fechamento">
              <input
                type="time"
                value={config.horario_fechamento ?? ""}
                onChange={(e) => setConfig({ ...config, horario_fechamento: e.target.value || null })}
                className={`${inputCls} font-mono tabular`}
              />
            </Field>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
          {salvo && (
            <span className="text-success text-sm inline-flex items-center gap-1">
              <Check size={16} /> Salvo
            </span>
          )}
          <button type="submit" disabled={busy} className="h-11 px-5 rounded-xl bg-brasa text-brasa-foreground font-semibold hover:bg-brasa/90 active:scale-[0.97] transition-all inline-flex items-center gap-2">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Salvar alterações
          </button>
        </div>
      </form>

      <EstacoesSection tenantId={tenant.id} />
      <FeaturesSection tenantId={tenant.id} />
    </div>
  );
}

type Estacao = { id: string; nome: string; icone: string; ordem: number; ativo: boolean | null };

function EstacoesSection({ tenantId }: { tenantId: string }) {
  const [estacoes, setEstacoes] = useState<Estacao[] | null>(null);
  const [novoNome, setNovoNome] = useState("");
  const [novoIcone, setNovoIcone] = useState("flame");
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data } = await supabase
      .from("estacoes")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("ordem");
    setEstacoes((data as Estacao[]) ?? []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  async function adicionar(e: React.FormEvent) {
    e.preventDefault();
    if (!novoNome.trim()) return;
    setBusy(true);
    const ordem = (estacoes?.length ?? 0) + 1;
    await supabase.from("estacoes").insert({
      tenant_id: tenantId,
      nome: novoNome.trim(),
      icone: novoIcone,
      ordem,
    });
    setNovoNome("");
    setNovoIcone("flame");
    setBusy(false);
    load();
  }

  async function remover(id: string) {
    if (!confirm("Remover estação?")) return;
    await supabase.from("estacoes").delete().eq("id", id);
    load();
  }

  async function toggleAtivo(e: Estacao) {
    await supabase.from("estacoes").update({ ativo: !(e.ativo !== false) }).eq("id", e.id);
    load();
  }

  return (
    <section className="bg-surface rounded-2xl shadow-warm-sm p-6 space-y-4">
      <div>
        <h3 className="font-display text-lg">Estações da cozinha</h3>
        <p className="text-sm text-muted-foreground mt-0.5">
          Define como o KDS agrupa os pedidos por área de preparo.
        </p>
      </div>

      {!estacoes ? (
        <div className="text-sm text-muted-foreground">Carregando…</div>
      ) : estacoes.length === 0 ? (
        <div className="text-sm text-muted-foreground border border-dashed border-border rounded-xl p-6 text-center">
          Nenhuma estação cadastrada ainda.
        </div>
      ) : (
        <div className="space-y-2">
          {estacoes.map((e) => {
            const Icone = iconeEstacao(e.icone);
            const ativo = e.ativo !== false;
            return (
              <div key={e.id} className="flex items-center gap-3 p-3 rounded-xl bg-canvas border border-border">
                <div className="w-10 h-10 rounded-lg bg-brasa/10 text-brasa inline-flex items-center justify-center">
                  <Icone size={20} strokeWidth={2} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">{e.nome}</p>
                  <p className="text-xs text-muted-foreground">Ícone: {e.icone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAtivo(e)}
                  className={`text-xs px-2 py-1 rounded-md font-medium ${ativo ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
                >
                  {ativo ? "Ativa" : "Inativa"}
                </button>
                <button
                  type="button"
                  onClick={() => remover(e.id)}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-error/10 text-error"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={adicionar} className="flex flex-wrap items-end gap-2 pt-3 border-t border-border">
        <Field label="Nome">
          <input
            value={novoNome}
            onChange={(ev) => setNovoNome(ev.target.value)}
            className={inputCls + " w-48"}
            placeholder="Ex: Bar"
          />
        </Field>
        <Field label="Ícone">
          <select value={novoIcone} onChange={(ev) => setNovoIcone(ev.target.value)} className={inputCls + " w-40"}>
            {ESTACAO_ICONES_LISTA.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </Field>
        <button
          type="submit"
          disabled={busy || !novoNome.trim()}
          className="h-11 px-4 rounded-xl bg-brasa text-brasa-foreground font-semibold inline-flex items-center gap-2 hover:bg-brasa/90 active:scale-[0.97] transition-all disabled:opacity-50"
        >
          <Plus size={16} /> Adicionar
        </button>
      </form>
    </section>
  );
}

type FeatureRow = { feature: string; ativo: boolean | null };

function FeaturesSection({ tenantId }: { tenantId: string }) {
  const [features, setFeatures] = useState<Record<string, boolean> | null>(null);

  async function load() {
    const { data } = await supabase
      .from("features_tenant")
      .select("feature, ativo")
      .eq("tenant_id", tenantId);
    const map: Record<string, boolean> = {};
    (data as FeatureRow[] | null)?.forEach((r) => {
      map[r.feature] = r.ativo !== false;
    });
    setFeatures(map);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  async function toggle(key: string) {
    if (!features) return;
    const novo = !features[key];
    setFeatures({ ...features, [key]: novo });
    await supabase
      .from("features_tenant")
      .upsert(
        { tenant_id: tenantId, feature: key, ativo: novo },
        { onConflict: "tenant_id,feature" },
      );
    invalidarFeatures(tenantId);
  }

  return (
    <section className="bg-surface rounded-2xl shadow-warm-sm p-6 space-y-4">
      <div>
        <h3 className="font-display text-lg">Recursos do plano</h3>
        <p className="text-sm text-muted-foreground mt-0.5">
          Ative ou desative módulos do sistema para este restaurante.
        </p>
      </div>

      {!features ? (
        <div className="text-sm text-muted-foreground">Carregando…</div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-2">
          {FEATURES_DISPONIVEIS.map((f) => {
            const ativo = features[f.key] !== false;
            return (
              <div key={f.key} className="flex items-center gap-3 p-3 rounded-xl bg-canvas border border-border">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">{f.label}</p>
                  <p className="text-xs text-muted-foreground">{f.descricao}</p>
                </div>
                <Toggle label="" value={ativo} onChange={() => toggle(f.key)} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

const inputCls = "w-full h-11 px-3 rounded-xl bg-canvas border border-border focus:outline-none focus:border-brasa focus:ring-2 focus:ring-brasa/20 text-sm";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium block mb-1.5">{label}</span>
      {children}
    </label>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!value)} className="inline-flex items-center gap-2">
      <span
        className={`relative rounded-full transition-colors ${value ? "bg-brasa" : "bg-stone-300"}`}
        style={{ height: "22px", width: "40px" }}
      >
        <span
          className="absolute top-0.5 w-[18px] h-[18px] bg-white rounded-full shadow transition-all"
          style={{ left: value ? "20px" : "2px" }}
        />
      </span>
      <span className="text-sm font-medium">{label}</span>
    </button>
  );
}
