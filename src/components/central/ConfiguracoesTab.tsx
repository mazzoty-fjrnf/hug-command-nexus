import { useEffect, useState, useCallback } from "react";
import { useAuthedServerFn } from "@/lib/useAuthedServerFn";
import {
  Settings,
  Users,
  Package,
  ScrollText,
  Loader2,
  Plus,
  Trash2,
  Save,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  ChevronRight,
} from "lucide-react";
import {
  getPlataformaConfig,
  updatePlataformaConfig,
  listPlanos,
  updatePlano,
  createPlano,
  deletePlano,
  reorderPlanos,
  listAddons,
  updateAddon,
  createAddon,
  deleteAddon,
  reorderAddons,
  listMasters,
  inviteMaster,
  removeMaster,
  listAuditoria,
  listErrosGlobais,
} from "@/lib/central.functions";
import { formatBRL } from "@/lib/format";

type SubAba = "masters" | "plataforma" | "planos" | "auditoria";

const FEATURES_DISPONIVEIS = [
  { slug: "pdv", nome: "PDV" },
  { slug: "balcao", nome: "Balcão" },
  { slug: "mesa", nome: "Mesas e comandas" },
  { slug: "garcom", nome: "Garçom" },
  { slug: "kds", nome: "KDS (cozinha)" },
  { slug: "delivery", nome: "Delivery" },
  { slug: "impressao_termica", nome: "Impressão térmica" },
  { slug: "relatorios_avancados", nome: "Relatórios avançados" },
  { slug: "nota_fiscal", nome: "Nota fiscal NFC-e" },
];

export function ConfiguracoesTab() {
  const [aba, setAba] = useState<SubAba>("masters");

  const tabs: { id: SubAba; label: string; icon: typeof Settings }[] = [
    { id: "masters", label: "Masters", icon: Users },
    { id: "plataforma", label: "Plataforma", icon: Settings },
    { id: "planos", label: "Planos & Add-ons", icon: Package },
    { id: "auditoria", label: "Auditoria & erros", icon: ScrollText },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-surface rounded-2xl shadow-warm-sm p-1.5 inline-flex gap-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const ativo = aba === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setAba(t.id)}
              className={`h-10 px-4 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors ${
                ativo
                  ? "bg-canvas text-foreground shadow-warm-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {aba === "masters" && <MastersSection />}
      {aba === "plataforma" && <PlataformaSection />}
      {aba === "planos" && <PlanosSection />}
      {aba === "auditoria" && <AuditoriaSection />}
    </div>
  );
}

// ============== MASTERS ==============
function MastersSection() {
  const fetchMasters = useAuthedServerFn(listMasters);
  const invite = useAuthedServerFn(inviteMaster);
  const remove = useAuthedServerFn(removeMaster);

  type Master = { id: string; email: string; nome: string | null; criado_em: string };
  const [masters, setMasters] = useState<Master[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ nome: "", email: "", password: "" });
  const [salvando, setSalvando] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setErro(null);
    try {
      setMasters((await fetchMasters({})) as Master[]);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao carregar");
    } finally {
      setLoading(false);
    }
  }, [fetchMasters]);

  useEffect(() => {
    reload();
  }, [reload]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      await invite({ data: form });
      setOpen(false);
      setForm({ nome: "", email: "", password: "" });
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Falha");
    } finally {
      setSalvando(false);
    }
  }

  async function handleRemove(m: Master) {
    if (!confirm(`Remover master ${m.email}?`)) return;
    try {
      await remove({ data: { id: m.id } });
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Falha");
    }
  }

  return (
    <div className="bg-surface rounded-2xl shadow-warm-md overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <h2 className="font-display text-lg">Usuários master</h2>
        <button
          onClick={() => setOpen(true)}
          className="h-11 px-4 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium flex items-center gap-2 active:scale-[0.97] transition-transform"
        >
          <Plus className="w-4 h-4" />
          Novo master
        </button>
      </div>

      {erro && <ErroBanner mensagem={erro} />}

      {loading ? (
        <LoaderRow />
      ) : masters.length === 0 ? (
        <p className="p-12 text-center text-muted-foreground text-sm">Nenhum master cadastrado.</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted-foreground bg-canvas">
            <tr>
              <th className="text-left font-medium px-6 py-3">Nome</th>
              <th className="text-left font-medium px-4 py-3">E-mail</th>
              <th className="text-left font-medium px-4 py-3">Criado em</th>
              <th className="text-right font-medium px-6 py-3">Ações</th>
            </tr>
          </thead>
          <tbody>
            {masters.map((m) => (
              <tr key={m.id} className="border-t border-border">
                <td className="px-6 py-3 font-medium">{m.nome ?? "—"}</td>
                <td className="px-4 py-3 font-mono text-xs">{m.email}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  {new Date(m.criado_em).toLocaleDateString("pt-BR")}
                </td>
                <td className="px-6 py-3 text-right">
                  <button
                    onClick={() => handleRemove(m)}
                    title="Remover"
                    className="p-2 rounded-lg text-muted-foreground hover:bg-error/10 hover:text-error transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {open && (
        <ModalShell title="Novo master" onClose={() => setOpen(false)}>
          <form onSubmit={handleInvite} className="space-y-4">
            <Field label="Nome">
              <input
                required
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="E-mail">
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Senha inicial" hint="Mínimo 8 caracteres">
              <input
                type="text"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </Field>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className={btnSecondary}>
                Cancelar
              </button>
              <button type="submit" disabled={salvando} className={btnPrimary}>
                {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar master"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </div>
  );
}

// ============== PLATAFORMA ==============
function PlataformaSection() {
  const fetchCfg = useAuthedServerFn(getPlataformaConfig);
  const updateCfg = useAuthedServerFn(updatePlataformaConfig);

  type Cfg = {
    id: string;
    nome: string;
    email_suporte: string | null;
    logo_url: string | null;
    mensagem_rodape: string | null;
  };
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    fetchCfg({})
      .then((d) => setCfg(d as Cfg))
      .catch((e) => setErro(e instanceof Error ? e.message : "Falha"))
      .finally(() => setLoading(false));
  }, [fetchCfg]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!cfg) return;
    setSalvando(true);
    setOk(false);
    try {
      await updateCfg({ data: cfg });
      setOk(true);
      setTimeout(() => setOk(false), 2500);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Falha");
    } finally {
      setSalvando(false);
    }
  }

  if (loading) return <div className="bg-surface rounded-2xl shadow-warm-sm"><LoaderRow /></div>;
  if (erro) return <ErroBanner mensagem={erro} />;
  if (!cfg) return null;

  return (
    <form onSubmit={handleSave} className="bg-surface rounded-2xl shadow-warm-md p-6 space-y-5 max-w-2xl">
      <h2 className="font-display text-lg">Identidade da plataforma</h2>

      <Field label="Nome">
        <input
          required
          value={cfg.nome}
          onChange={(e) => setCfg({ ...cfg, nome: e.target.value })}
          className={inputCls}
        />
      </Field>
      <Field label="E-mail de suporte">
        <input
          type="email"
          value={cfg.email_suporte ?? ""}
          onChange={(e) => setCfg({ ...cfg, email_suporte: e.target.value || null })}
          className={inputCls}
        />
      </Field>
      <Field label="URL do logo">
        <input
          value={cfg.logo_url ?? ""}
          onChange={(e) => setCfg({ ...cfg, logo_url: e.target.value || null })}
          placeholder="https://..."
          className={`${inputCls} font-mono`}
        />
      </Field>
      <Field label="Mensagem de rodapé">
        <textarea
          rows={2}
          value={cfg.mensagem_rodape ?? ""}
          onChange={(e) => setCfg({ ...cfg, mensagem_rodape: e.target.value || null })}
          className={`${inputCls} h-auto py-2`}
        />
      </Field>

      <div className="flex items-center gap-3 pt-2">
        <button type="submit" disabled={salvando} className={`${btnPrimary} max-w-xs`}>
          {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : (
            <><Save className="w-4 h-4 mr-2" /> Salvar</>
          )}
        </button>
        {ok && <span className="text-sm text-success">Salvo.</span>}
      </div>
    </form>
  );
}

// ============== PLANOS & ADDONS ==============
type Plano = {
  slug: string;
  nome: string;
  descricao: string | null;
  preco_mensal: number;
  preco_anual: number | null;
  features_incluidas: string[];
  destaque: boolean;
  ativo: boolean;
  ordem: number;
};
type Addon = {
  slug: string;
  nome: string;
  descricao: string | null;
  preco: number;
  unidade: string;
  ativo: boolean;
  ordem: number;
};

function PlanosSection() {
  const fetchPlanos = useAuthedServerFn(listPlanos);
  const fetchAddons = useAuthedServerFn(listAddons);
  const savePlano = useAuthedServerFn(updatePlano);
  const saveAddon = useAuthedServerFn(updateAddon);
  const newPlano = useAuthedServerFn(createPlano);
  const delPlano = useAuthedServerFn(deletePlano);
  const newAddon = useAuthedServerFn(createAddon);
  const delAddon = useAuthedServerFn(deleteAddon);
  const movePlanos = useAuthedServerFn(reorderPlanos);
  const moveAddons = useAuthedServerFn(reorderAddons);

  const [planos, setPlanos] = useState<Plano[]>([]);
  const [addons, setAddons] = useState<Addon[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [novoPlanoOpen, setNovoPlanoOpen] = useState(false);
  const [novoAddonOpen, setNovoAddonOpen] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setErro(null);
    try {
      const [p, a] = await Promise.all([fetchPlanos({}), fetchAddons({})]);
      setPlanos(p as Plano[]);
      setAddons(a as Addon[]);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha");
    } finally {
      setLoading(false);
    }
  }, [fetchPlanos, fetchAddons]);

  useEffect(() => {
    reload();
  }, [reload]);

  async function handleDeletePlano(slug: string) {
    if (!confirm(`Excluir plano "${slug}"?`)) return;
    try {
      await delPlano({ data: { slug } });
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Falha");
    }
  }

  async function handleDeleteAddon(slug: string) {
    if (!confirm(`Excluir add-on "${slug}"?`)) return;
    try {
      await delAddon({ data: { slug } });
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Falha");
    }
  }

  async function handleMovePlano(slug: string, dir: -1 | 1) {
    const idx = planos.findIndex((p) => p.slug === slug);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= planos.length) return;
    const a = planos[idx];
    const b = planos[target];
    try {
      await movePlanos({ data: { items: [
        { slug: a.slug, ordem: b.ordem },
        { slug: b.slug, ordem: a.ordem },
      ] } });
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Falha ao reordenar");
    }
  }

  async function handleMoveAddon(slug: string, dir: -1 | 1) {
    const idx = addons.findIndex((p) => p.slug === slug);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= addons.length) return;
    const a = addons[idx];
    const b = addons[target];
    try {
      await moveAddons({ data: { items: [
        { slug: a.slug, ordem: b.ordem },
        { slug: b.slug, ordem: a.ordem },
      ] } });
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Falha ao reordenar");
    }
  }

  if (loading) return <div className="bg-surface rounded-2xl shadow-warm-sm"><LoaderRow /></div>;
  if (erro) return <ErroBanner mensagem={erro} />;

  return (
    <div className="space-y-8">
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg">Planos</h2>
          <button
            onClick={() => setNovoPlanoOpen(true)}
            className="h-10 px-4 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium text-sm flex items-center gap-2 active:scale-[0.97] transition-transform"
          >
            <Plus className="w-4 h-4" />
            Novo plano
          </button>
        </div>
        {planos.length === 0 ? (
          <p className="bg-surface rounded-2xl shadow-warm-sm p-12 text-center text-sm text-muted-foreground">
            Nenhum plano cadastrado.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {planos.map((p, i) => (
              <PlanoCard
                key={p.slug}
                plano={p}
                index={i}
                total={planos.length}
                onMove={(dir) => handleMovePlano(p.slug, dir)}
                onSave={async (np) => { await savePlano({ data: np }); reload(); }}
                onDelete={() => handleDeletePlano(p.slug)}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg">Add-ons (módulos avulsos)</h2>
          <button
            onClick={() => setNovoAddonOpen(true)}
            className="h-10 px-4 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium text-sm flex items-center gap-2 active:scale-[0.97] transition-transform"
          >
            <Plus className="w-4 h-4" />
            Novo add-on
          </button>
        </div>
        {addons.length === 0 ? (
          <p className="bg-surface rounded-2xl shadow-warm-sm p-12 text-center text-sm text-muted-foreground">
            Nenhum add-on cadastrado.
          </p>
        ) : (
          <div className="bg-surface rounded-2xl shadow-warm-md overflow-hidden">
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-wider text-muted-foreground bg-canvas">
                <tr>
                  <th className="text-center font-medium px-2 py-3 w-12">Ordem</th>
                  <th className="text-left font-medium px-6 py-3">Nome</th>
                  <th className="text-left font-medium px-4 py-3">Descrição</th>
                  <th className="text-right font-medium px-4 py-3">Preço</th>
                  <th className="text-left font-medium px-4 py-3">Unidade</th>
                  <th className="text-center font-medium px-4 py-3">Ativo</th>
                  <th className="text-right font-medium px-6 py-3">Ações</th>
                </tr>
              </thead>
              <tbody>
                {addons.map((a, i) => (
                  <AddonRow
                    key={a.slug}
                    addon={a}
                    index={i}
                    total={addons.length}
                    onMove={(dir) => handleMoveAddon(a.slug, dir)}
                    onSave={async (na) => { await saveAddon({ data: na }); reload(); }}
                    onDelete={() => handleDeleteAddon(a.slug)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {novoPlanoOpen && (
        <NovoPlanoModal
          onClose={() => setNovoPlanoOpen(false)}
          onSaved={async (data) => { await newPlano({ data }); setNovoPlanoOpen(false); reload(); }}
        />
      )}
      {novoAddonOpen && (
        <NovoAddonModal
          onClose={() => setNovoAddonOpen(false)}
          onSaved={async (data) => { await newAddon({ data }); setNovoAddonOpen(false); reload(); }}
        />
      )}
    </div>
  );
}

function PlanoCard({
  plano,
  index,
  total,
  onMove,
  onSave,
  onDelete,
}: {
  plano: Plano;
  index: number;
  total: number;
  onMove: (dir: -1 | 1) => void;
  onSave: (p: Plano) => Promise<void>;
  onDelete: () => void;
}) {
  const [edit, setEdit] = useState<Plano>(plano);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const dirty = JSON.stringify(edit) !== JSON.stringify(plano);

  function toggleFeature(slug: string) {
    const has = edit.features_incluidas.includes(slug);
    setEdit({
      ...edit,
      features_incluidas: has
        ? edit.features_incluidas.filter((f) => f !== slug)
        : [...edit.features_incluidas, slug],
    });
  }

  function validar(): string | null {
    if (!edit.nome.trim()) return "Nome é obrigatório";
    if (!Number.isFinite(edit.preco_mensal) || edit.preco_mensal < 0) return "Preço mensal inválido";
    if (edit.preco_anual != null) {
      if (!Number.isFinite(edit.preco_anual) || edit.preco_anual < 0) return "Preço anual inválido";
      if (edit.preco_anual < edit.preco_mensal) return "Preço anual não pode ser menor que o mensal";
    }
    if (!Number.isInteger(edit.ordem) || edit.ordem < 0) return "Ordem deve ser um inteiro ≥ 0";
    return null;
  }

  async function handleSave() {
    const v = validar();
    if (v) { setErro(v); return; }
    setErro(null);
    setSalvando(true);
    try {
      await onSave(edit);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className={`bg-surface rounded-2xl shadow-warm-md p-5 space-y-4 ${edit.destaque ? "ring-2 ring-brasa" : ""}`}>
      <div className="flex items-center justify-between gap-2 -mt-1 -mx-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            title="Mover para cima"
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-canvas disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            title="Mover para baixo"
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-canvas disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span className="uppercase tracking-wider">Ordem</span>
          <input
            type="number"
            min={0}
            step={1}
            value={edit.ordem}
            onChange={(e) => setEdit({ ...edit, ordem: Math.max(0, parseInt(e.target.value || "0", 10)) })}
            className="w-14 h-7 px-2 rounded-md bg-canvas border border-border font-mono text-right text-xs focus:border-brasa focus:outline-none"
          />
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between gap-2">
          <input
            value={edit.nome}
            onChange={(e) => setEdit({ ...edit, nome: e.target.value })}
            className="font-display text-xl bg-transparent w-full focus:outline-none focus:bg-canvas rounded px-1 -mx-1"
          />
          <code className="text-[10px] font-mono text-muted-foreground">{edit.slug}</code>
        </div>
        <textarea
          rows={2}
          value={edit.descricao ?? ""}
          onChange={(e) => setEdit({ ...edit, descricao: e.target.value || null })}
          placeholder="Descrição"
          className="w-full text-xs text-muted-foreground bg-transparent mt-1 focus:outline-none focus:bg-canvas rounded px-1 -mx-1 resize-none"
        />
      </div>

      <div className="flex items-end gap-2">
        <div className="flex-1">
          <label className="block text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">
            R$/mês
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={edit.preco_mensal}
            onChange={(e) => setEdit({ ...edit, preco_mensal: Number(e.target.value) })}
            className="w-full h-10 px-2 rounded-lg bg-canvas border border-border font-mono text-right tabular focus:border-brasa focus:outline-none"
          />
        </div>
        <div className="flex-1">
          <label className="block text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">
            R$/ano
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={edit.preco_anual ?? ""}
            onChange={(e) => setEdit({ ...edit, preco_anual: e.target.value ? Number(e.target.value) : null })}
            className="w-full h-10 px-2 rounded-lg bg-canvas border border-border font-mono text-right tabular focus:border-brasa focus:outline-none"
          />
        </div>
      </div>

      <div>
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2">
          Features incluídas
        </p>
        <div className="space-y-1.5">
          {FEATURES_DISPONIVEIS.map((f) => (
            <label key={f.slug} className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={edit.features_incluidas.includes(f.slug)}
                onChange={() => toggleFeature(f.slug)}
                className="w-4 h-4 rounded accent-brasa"
              />
              {f.nome}
            </label>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 pt-2 border-t border-border">
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={edit.ativo}
              onChange={(e) => setEdit({ ...edit, ativo: e.target.checked })}
              className="w-4 h-4 rounded accent-brasa"
            />
            Ativo
          </label>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={edit.destaque}
              onChange={(e) => setEdit({ ...edit, destaque: e.target.checked })}
              className="w-4 h-4 rounded accent-brasa"
            />
            Destaque
          </label>
        </div>
        <button
          type="button"
          onClick={onDelete}
          title="Excluir plano"
          className="p-2 rounded-lg text-muted-foreground hover:bg-error/10 hover:text-error transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {erro && (
        <div className="text-xs text-error bg-error/10 border border-error/20 rounded-lg px-3 py-2">{erro}</div>
      )}

      {dirty && (
        <button
          onClick={handleSave}
          disabled={salvando}
          className="w-full h-10 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.97] transition-transform"
        >
          {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : (
            <><Save className="w-4 h-4" /> Salvar</>
          )}
        </button>
      )}
    </div>
  );
}

function AddonRow({
  addon,
  index,
  total,
  onMove,
  onSave,
  onDelete,
}: {
  addon: Addon;
  index: number;
  total: number;
  onMove: (dir: -1 | 1) => void;
  onSave: (a: Addon) => Promise<void>;
  onDelete: () => void;
}) {
  const [edit, setEdit] = useState<Addon>(addon);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const dirty = JSON.stringify(edit) !== JSON.stringify(addon);

  function validar(): string | null {
    if (!edit.nome.trim()) return "Nome obrigatório";
    if (!edit.unidade.trim()) return "Unidade obrigatória";
    if (!Number.isFinite(edit.preco) || edit.preco < 0) return "Preço inválido";
    if (!Number.isInteger(edit.ordem) || edit.ordem < 0) return "Ordem deve ser ≥ 0";
    return null;
  }

  async function handleSave() {
    const v = validar();
    if (v) { setErro(v); return; }
    setErro(null);
    setSalvando(true);
    try {
      await onSave(edit);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <tr className="border-t border-border">
        <td className="px-2 py-3">
          <div className="flex flex-col items-center gap-0.5">
            <button
              type="button"
              onClick={() => onMove(-1)}
              disabled={index === 0}
              title="Mover para cima"
              className="p-0.5 rounded text-muted-foreground hover:bg-canvas disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <input
              type="number"
              min={0}
              step={1}
              value={edit.ordem}
              onChange={(e) => setEdit({ ...edit, ordem: Math.max(0, parseInt(e.target.value || "0", 10)) })}
              className="w-12 h-6 px-1 rounded bg-canvas border border-border font-mono text-center text-[11px] focus:border-brasa focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onMove(1)}
              disabled={index === total - 1}
              title="Mover para baixo"
              className="p-0.5 rounded text-muted-foreground hover:bg-canvas disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </td>
        <td className="px-6 py-3">
          <input
            value={edit.nome}
            onChange={(e) => setEdit({ ...edit, nome: e.target.value })}
            className="bg-transparent font-medium focus:outline-none focus:bg-canvas rounded px-1 -mx-1 w-full"
          />
          <code className="text-[10px] font-mono text-muted-foreground">{edit.slug}</code>
        </td>
        <td className="px-4 py-3">
          <input
            value={edit.descricao ?? ""}
            onChange={(e) => setEdit({ ...edit, descricao: e.target.value || null })}
            className="bg-transparent text-xs text-muted-foreground focus:outline-none focus:bg-canvas rounded px-1 -mx-1 w-full"
          />
        </td>
        <td className="px-4 py-3 text-right">
          <input
            type="number"
            min={0}
            step="0.01"
            value={edit.preco}
            onChange={(e) => setEdit({ ...edit, preco: Number(e.target.value) })}
            className="w-24 h-9 px-2 rounded-lg bg-canvas border border-border font-mono text-right tabular focus:border-brasa focus:outline-none"
          />
        </td>
        <td className="px-4 py-3">
          <input
            value={edit.unidade}
            onChange={(e) => setEdit({ ...edit, unidade: e.target.value })}
            className="w-32 h-9 px-2 rounded-lg bg-canvas border border-border focus:border-brasa focus:outline-none text-xs"
          />
        </td>
        <td className="px-4 py-3 text-center">
          <input
            type="checkbox"
            checked={edit.ativo}
            onChange={(e) => setEdit({ ...edit, ativo: e.target.checked })}
            className="w-4 h-4 rounded accent-brasa"
          />
        </td>
        <td className="px-6 py-3 text-right">
          <div className="flex justify-end items-center gap-1">
            {dirty && (
              <button
                onClick={handleSave}
                disabled={salvando}
                className="h-9 px-3 rounded-lg bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium text-xs flex items-center gap-1.5 active:scale-[0.97] transition-transform"
              >
                {salvando ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Save className="w-3 h-3" /> Salvar</>}
              </button>
            )}
            <button
              onClick={onDelete}
              title="Excluir add-on"
              className="p-2 rounded-lg text-muted-foreground hover:bg-error/10 hover:text-error transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </td>
      </tr>
      {erro && (
        <tr className="border-t border-border bg-error/5">
          <td colSpan={7} className="px-6 py-2 text-xs text-error">{erro}</td>
        </tr>
      )}
    </>
  );
}

// ============== Modais Novo Plano / Novo Add-on ==============
type NovoPlanoData = {
  slug: string;
  nome: string;
  descricao: string | null;
  preco_mensal: number;
  preco_anual: number | null;
  features_incluidas: string[];
  destaque: boolean;
  ativo: boolean;
  ordem: number;
};

function NovoPlanoModal({ onClose, onSaved }: { onClose: () => void; onSaved: (d: NovoPlanoData) => Promise<void> }) {
  const [form, setForm] = useState<NovoPlanoData>({
    slug: "",
    nome: "",
    descricao: null,
    preco_mensal: 0,
    preco_anual: null,
    features_incluidas: [],
    destaque: false,
    ativo: true,
    ordem: 99,
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function toggleFeature(slug: string) {
    const has = form.features_incluidas.includes(slug);
    setForm({
      ...form,
      features_incluidas: has
        ? form.features_incluidas.filter((f) => f !== slug)
        : [...form.features_incluidas, slug],
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!/^[a-z0-9_-]{2,40}$/.test(form.slug)) {
      setErro("Slug inválido (2-40 caracteres: minúsculas, números, _ ou -)");
      return;
    }
    if (!form.nome.trim()) { setErro("Nome obrigatório"); return; }
    if (!Number.isFinite(form.preco_mensal) || form.preco_mensal < 0) {
      setErro("Preço mensal inválido"); return;
    }
    if (form.preco_anual != null && form.preco_anual < form.preco_mensal) {
      setErro("Preço anual não pode ser menor que o mensal"); return;
    }
    if (!Number.isInteger(form.ordem) || form.ordem < 0) {
      setErro("Ordem deve ser um inteiro ≥ 0"); return;
    }
    setSalvando(true);
    try {
      await onSaved(form);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao criar");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <ModalShell title="Novo plano" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Slug" hint="Minúsculas, números, _ ou -. Não editável depois.">
          <input
            required
            pattern="[a-z0-9_-]+"
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })}
            className={`${inputCls} font-mono`}
          />
        </Field>
        <Field label="Nome">
          <input required value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Descrição">
          <textarea
            rows={2}
            value={form.descricao ?? ""}
            onChange={(e) => setForm({ ...form, descricao: e.target.value || null })}
            className={`${inputCls} h-auto py-2`}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Preço mensal (R$)">
            <input
              type="number"
              min={0}
              step="0.01"
              required
              value={form.preco_mensal}
              onChange={(e) => setForm({ ...form, preco_mensal: Number(e.target.value) })}
              className={`${inputCls} font-mono`}
            />
          </Field>
          <Field label="Preço anual (R$)">
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.preco_anual ?? ""}
              onChange={(e) => setForm({ ...form, preco_anual: e.target.value ? Number(e.target.value) : null })}
              className={`${inputCls} font-mono`}
            />
          </Field>
        </div>
        <Field label="Ordem na listagem" hint="Menor número = aparece primeiro">
          <input
            type="number"
            min={0}
            step={1}
            value={form.ordem}
            onChange={(e) => setForm({ ...form, ordem: Math.max(0, parseInt(e.target.value || "0", 10)) })}
            className={`${inputCls} font-mono w-32`}
          />
        </Field>
        <Field label="Features incluídas">
          <div className="space-y-1.5 bg-canvas border border-border rounded-xl p-3 max-h-48 overflow-y-auto">
            {FEATURES_DISPONIVEIS.map((f) => (
              <label key={f.slug} className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.features_incluidas.includes(f.slug)}
                  onChange={() => toggleFeature(f.slug)}
                  className="w-4 h-4 rounded accent-brasa"
                />
                {f.nome}
              </label>
            ))}
          </div>
        </Field>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={form.ativo}
              onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
              className="w-4 h-4 rounded accent-brasa"
            />
            Ativo
          </label>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={form.destaque}
              onChange={(e) => setForm({ ...form, destaque: e.target.checked })}
              className="w-4 h-4 rounded accent-brasa"
            />
            Destaque
          </label>
        </div>

        {erro && (
          <div className="text-sm text-error bg-error/10 border border-error/20 rounded-lg px-3 py-2">{erro}</div>
        )}

        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className={btnSecondary}>Cancelar</button>
          <button type="submit" disabled={salvando} className={btnPrimary}>
            {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar plano"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

type NovoAddonData = {
  slug: string;
  nome: string;
  descricao: string | null;
  preco: number;
  unidade: string;
  ativo: boolean;
  ordem: number;
};

function NovoAddonModal({ onClose, onSaved }: { onClose: () => void; onSaved: (d: NovoAddonData) => Promise<void> }) {
  const [form, setForm] = useState<NovoAddonData>({
    slug: "",
    nome: "",
    descricao: null,
    preco: 0,
    unidade: "mês",
    ativo: true,
    ordem: 99,
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!/^[a-z0-9_-]{2,40}$/.test(form.slug)) {
      setErro("Slug inválido (2-40 caracteres: minúsculas, números, _ ou -)"); return;
    }
    if (!form.nome.trim()) { setErro("Nome obrigatório"); return; }
    if (!form.unidade.trim()) { setErro("Unidade obrigatória"); return; }
    if (!Number.isFinite(form.preco) || form.preco < 0) { setErro("Preço inválido"); return; }
    if (!Number.isInteger(form.ordem) || form.ordem < 0) {
      setErro("Ordem deve ser um inteiro ≥ 0"); return;
    }
    setSalvando(true);
    try {
      await onSaved(form);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao criar");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <ModalShell title="Novo add-on" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Slug" hint="Minúsculas, números, _ ou -. Não editável depois.">
          <input
            required
            pattern="[a-z0-9_-]+"
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })}
            className={`${inputCls} font-mono`}
          />
        </Field>
        <Field label="Nome">
          <input required value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Descrição">
          <textarea
            rows={2}
            value={form.descricao ?? ""}
            onChange={(e) => setForm({ ...form, descricao: e.target.value || null })}
            className={`${inputCls} h-auto py-2`}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Preço (R$)">
            <input
              type="number"
              min={0}
              step="0.01"
              required
              value={form.preco}
              onChange={(e) => setForm({ ...form, preco: Number(e.target.value) })}
              className={`${inputCls} font-mono`}
            />
          </Field>
          <Field label="Unidade" hint='Ex: "mês", "100 notas/mês"'>
            <input
              required
              value={form.unidade}
              onChange={(e) => setForm({ ...form, unidade: e.target.value })}
              className={inputCls}
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={form.ativo}
            onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
            className="w-4 h-4 rounded accent-brasa"
          />
          Ativo
        </label>
        <Field label="Ordem na listagem" hint="Menor número = aparece primeiro">
          <input
            type="number"
            min={0}
            step={1}
            value={form.ordem}
            onChange={(e) => setForm({ ...form, ordem: Math.max(0, parseInt(e.target.value || "0", 10)) })}
            className={`${inputCls} font-mono w-32`}
          />
        </Field>

        {erro && (
          <div className="text-sm text-error bg-error/10 border border-error/20 rounded-lg px-3 py-2">{erro}</div>
        )}

        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className={btnSecondary}>Cancelar</button>
          <button type="submit" disabled={salvando} className={btnPrimary}>
            {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar add-on"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// ============== AUDITORIA ==============
function AuditoriaSection() {
  const fetchAud = useAuthedServerFn(listAuditoria);
  const fetchErr = useAuthedServerFn(listErrosGlobais);

  type Audit = {
    id: string;
    ator_email: string;
    acao: string;
    alvo_tipo: string | null;
    criado_em: string;
    detalhes: Record<string, unknown> | null;
  };
  type Erro = { id: string; tenant_id: string | null; endpoint: string | null; status: number | null; mensagem: string | null; criado_em: string };

  const [aud, setAud] = useState<Audit[]>([]);
  const [erros, setErros] = useState<Erro[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandido, setExpandido] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchAud({}), fetchErr({})])
      .then(([a, e]) => {
        setAud(a as Audit[]);
        setErros(e as Erro[]);
      })
      .finally(() => setLoading(false));
  }, [fetchAud, fetchErr]);

  if (loading) return <div className="bg-surface rounded-2xl shadow-warm-sm"><LoaderRow /></div>;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <div className="bg-surface rounded-2xl shadow-warm-md overflow-hidden">
        <h2 className="font-display text-lg px-6 py-4 border-b border-border">Auditoria</h2>
        {aud.length === 0 ? (
          <p className="p-12 text-center text-muted-foreground text-sm">Nenhuma ação registrada ainda.</p>
        ) : (
          <ul className="divide-y divide-border max-h-[600px] overflow-y-auto">
            {aud.map((a) => {
              const aberto = expandido === a.id;
              const temDetalhes = a.detalhes && Object.keys(a.detalhes).length > 0;
              return (
                <li key={a.id} className="text-sm">
                  <button
                    type="button"
                    onClick={() => setExpandido(aberto ? null : a.id)}
                    className="w-full px-6 py-3 text-left hover:bg-canvas transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium flex items-center gap-1.5">
                        {temDetalhes && (
                          <ChevronRight className={`w-3.5 h-3.5 transition-transform ${aberto ? "rotate-90" : ""}`} />
                        )}
                        {a.acao}
                      </span>
                      <time className="text-xs text-muted-foreground font-mono shrink-0">
                        {new Date(a.criado_em).toLocaleString("pt-BR")}
                      </time>
                    </div>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">
                      {a.ator_email}{a.alvo_tipo ? ` · ${a.alvo_tipo}` : ""}
                    </p>
                  </button>
                  {aberto && temDetalhes && (
                    <pre className="mx-6 mb-3 p-3 bg-inverse text-canvas text-[11px] font-mono rounded-lg overflow-x-auto whitespace-pre-wrap break-all">
                      {JSON.stringify(a.detalhes, null, 2)}
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="bg-surface rounded-2xl shadow-warm-md overflow-hidden">
        <h2 className="font-display text-lg px-6 py-4 border-b border-border">Últimos erros (todos os tenants)</h2>
        {erros.length === 0 ? (
          <p className="p-12 text-center text-muted-foreground text-sm">Nenhum erro registrado.</p>
        ) : (
          <ul className="divide-y divide-border">
            {erros.map((e) => (
              <li key={e.id} className="px-6 py-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs truncate">{e.endpoint ?? "—"}</span>
                  <span className="text-xs font-mono text-error">{e.status ?? "—"}</span>
                </div>
                {e.mensagem && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{e.mensagem}</p>
                )}
                <time className="text-[10px] text-muted-foreground font-mono">
                  {new Date(e.criado_em).toLocaleString("pt-BR")}
                </time>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ============== Helpers ==============
const inputCls =
  "w-full h-11 px-3 rounded-xl bg-canvas border border-border focus:border-brasa focus:outline-none focus:ring-2 focus:ring-brasa/20 text-foreground";

const btnPrimary =
  "flex-1 h-11 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium transition-all active:scale-[0.97] disabled:opacity-50 flex items-center justify-center";

const btnSecondary =
  "flex-1 h-11 rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground font-medium transition-colors";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground mb-1.5">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ModalShell({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-inverse/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-2xl shadow-warm-lg w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-xl">{title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function LoaderRow() {
  return (
    <div className="p-12 flex justify-center text-muted-foreground">
      <Loader2 className="w-6 h-6 animate-spin" />
    </div>
  );
}

function ErroBanner({ mensagem }: { mensagem: string }) {
  return (
    <div className="m-6 flex items-start gap-2 text-sm text-error bg-error/10 border border-error/20 rounded-xl px-4 py-3">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
      <span>{mensagem}</span>
    </div>
  );
}

// Suppress unused (kept for potential future use)
void formatBRL;
