import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/contexts/AdminContext";
import { formatBRL } from "@/lib/format";
import { registrarAuditoria } from "@/lib/auditoria";
import { Image, MoreVertical, Plus, Loader2, X, Trash2, Pencil, Upload } from "lucide-react";
import { SectionSkeleton } from "@/components/admin/SectionSkeleton";

export const Route = createFileRoute("/$slug/admin/cardapio")({
  component: CardapioPage,
});

type Categoria = { id: string; nome: string };
type Estacao = { id: string; nome: string };
type Produto = {
  id: string;
  nome: string;
  descricao: string | null;
  preco: number;
  imagem_url: string | null;
  ativo: boolean;
  destaque: boolean;
  vendidos_hoje: number;
  categoria_id: string | null;
  estacao_id: string | null;
};

function CardapioPage() {
  const { tenant } = useAdmin();
  const [produtos, setProdutos] = useState<Produto[] | null>(null);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [estacoes, setEstacoes] = useState<Estacao[]>([]);
  const [editando, setEditando] = useState<Produto | "novo" | null>(null);
  const [menu, setMenu] = useState<string | null>(null);

  async function load() {
    if (!tenant?.id) return;
    const [pRes, cRes, eRes] = await Promise.all([
      supabase.from("produtos").select("*").eq("tenant_id", tenant.id).order("nome"),
      supabase.from("categorias").select("id,nome").eq("tenant_id", tenant.id).order("ordem"),
      supabase.from("estacoes").select("id,nome").eq("tenant_id", tenant.id).eq("ativo", true).order("ordem"),
    ]);
    setProdutos((pRes.data as Produto[]) ?? []);
    setCategorias((cRes.data as Categoria[]) ?? []);
    setEstacoes((eRes.data as Estacao[]) ?? []);
  }

  useEffect(() => {
    load();
  }, [tenant?.id]);

  async function toggleAtivo(p: Produto) {
    setProdutos((arr) => arr?.map((x) => (x.id === p.id ? { ...x, ativo: !x.ativo } : x)) ?? null);
    await supabase.from("produtos").update({ ativo: !p.ativo }).eq("id", p.id);
    if (tenant?.id) {
      await registrarAuditoria({
        tenantId: tenant.id,
        acao: "produto.editar",
        alvoTipo: "produto",
        alvoId: p.id,
        detalhes: { nome: p.nome, campo: "ativo", de: p.ativo, para: !p.ativo },
      });
    }
  }

  async function remover(p: Produto) {
    if (!confirm(`Remover "${p.nome}"?`)) return;
    await supabase.from("produtos").delete().eq("id", p.id);
    if (tenant?.id) {
      await registrarAuditoria({
        tenantId: tenant.id,
        acao: "produto.remover",
        alvoTipo: "produto",
        alvoId: p.id,
        detalhes: { nome: p.nome, preco: p.preco, categoria_id: p.categoria_id },
      });
    }
    setMenu(null);
    load();
  }

  if (!produtos) {
    return <SectionSkeleton variant="list" rows={6} />;
  }

  const catName = (id: string | null) => categorias.find((c) => c.id === id)?.nome ?? "Sem categoria";

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="font-display text-xl">Itens do cardápio</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            <span className="font-mono tabular">{produtos.length}</span> {produtos.length === 1 ? "item" : "itens"}
          </p>
        </div>
        <button
          onClick={() => setEditando("novo")}
          className="h-11 px-4 rounded-xl bg-brasa text-brasa-foreground font-semibold inline-flex items-center gap-2 hover:bg-brasa/90 active:scale-[0.97] transition-all"
        >
          <Plus size={18} strokeWidth={2.5} /> Novo item
        </button>
      </div>

      <div className="space-y-2">
        {produtos.length === 0 ? (
          <div className="bg-surface rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
            Nenhum item ainda. Clique em "Novo item" para começar.
          </div>
        ) : (
          produtos.map((p) => (
            <div
              key={p.id}
              className="bg-surface rounded-2xl shadow-warm-sm p-3 flex items-center gap-4"
            >
              <div className="w-14 h-14 rounded-xl bg-muted overflow-hidden flex items-center justify-center shrink-0">
                {p.imagem_url ? (
                  <img src={p.imagem_url} alt={p.nome} className="w-full h-full object-cover" />
                ) : (
                  <Image size={20} className="text-muted-foreground" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="font-display text-[17px] font-bold leading-tight truncate">{p.nome}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {catName(p.categoria_id)} · {p.vendidos_hoje} vendido{p.vendidos_hoje !== 1 ? "s" : ""} hoje
                </p>
              </div>

              <div className="font-display font-bold tabular text-lg">
                <span className="text-xs text-muted-foreground mr-0.5 align-baseline">R$</span>
                {Number(p.preco).toFixed(2).replace(".", ",")}
              </div>

              <button
                onClick={() => toggleAtivo(p)}
                className={[
                  "relative w-11 h-6 rounded-full transition-colors",
                  p.ativo ? "bg-brasa" : "bg-stone-300",
                ].join(" ")}
                aria-label={p.ativo ? "Desativar" : "Ativar"}
              >
                <span
                  className={[
                    "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all",
                    p.ativo ? "left-[22px]" : "left-0.5",
                  ].join(" ")}
                />
              </button>

              <div className="relative">
                <button
                  onClick={() => setMenu(menu === p.id ? null : p.id)}
                  className="h-10 w-10 inline-flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground"
                >
                  <MoreVertical size={18} />
                </button>
                {menu === p.id && (
                  <div
                    className="absolute right-0 top-11 z-10 w-40 bg-surface rounded-xl shadow-warm-lg border border-border py-1"
                    onMouseLeave={() => setMenu(null)}
                  >
                    <button
                      onClick={() => {
                        setEditando(p);
                        setMenu(null);
                      }}
                      className="w-full px-3 py-2 text-sm text-left hover:bg-muted inline-flex items-center gap-2"
                    >
                      <Pencil size={14} /> Editar
                    </button>
                    <button
                      onClick={() => remover(p)}
                      className="w-full px-3 py-2 text-sm text-left hover:bg-muted text-error inline-flex items-center gap-2"
                    >
                      <Trash2 size={14} /> Remover
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {editando && tenant && (
        <ProdutoModal
          produto={editando === "novo" ? null : editando}
          categorias={categorias}
          estacoes={estacoes}
          tenantId={tenant.id}
          onClose={() => setEditando(null)}
          onSaved={() => {
            setEditando(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function ProdutoModal({
  produto,
  categorias,
  estacoes,
  tenantId,
  onClose,
  onSaved,
}: {
  produto: Produto | null;
  categorias: Categoria[];
  estacoes: Estacao[];
  tenantId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [nome, setNome] = useState(produto?.nome ?? "");
  const [descricao, setDescricao] = useState(produto?.descricao ?? "");
  const [preco, setPreco] = useState(produto ? String(produto.preco).replace(".", ",") : "");
  const [imagem, setImagem] = useState(produto?.imagem_url ?? "");
  const [categoriaId, setCategoriaId] = useState(produto?.categoria_id ?? categorias[0]?.id ?? "");
  const [estacaoId, setEstacaoId] = useState(produto?.estacao_id ?? "");
  const [destaque, setDestaque] = useState(produto?.destaque ?? false);
  const [ativo, setAtivo] = useState(produto?.ativo ?? true);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setBusy(true);
    const precoNum = Number(preco.replace(",", "."));
    if (Number.isNaN(precoNum) || precoNum < 0) {
      setErro("Preço inválido");
      setBusy(false);
      return;
    }
    const payload = {
      tenant_id: tenantId,
      nome: nome.trim(),
      descricao: descricao.trim() || null,
      preco: precoNum,
      imagem_url: imagem.trim() || null,
      categoria_id: categoriaId || null,
      estacao_id: estacaoId || null,
      destaque,
      ativo,
    };
    const res = produto
      ? await supabase.from("produtos").update(payload).eq("id", produto.id)
      : await supabase.from("produtos").insert(payload);
    setBusy(false);
    if (res.error) {
      setErro(res.error.message);
      return;
    }
    if (produto) {
      const diff: Record<string, { de: unknown; para: unknown }> = {};
      const campos: Array<keyof typeof payload> = [
        "nome", "descricao", "preco", "imagem_url",
        "categoria_id", "estacao_id", "destaque", "ativo",
      ];
      for (const k of campos) {
        const antes = (produto as unknown as Record<string, unknown>)[k] ?? null;
        const depois = (payload as Record<string, unknown>)[k] ?? null;
        if (antes !== depois) diff[k] = { de: antes, para: depois };
      }
      if (Object.keys(diff).length > 0) {
        await registrarAuditoria({
          tenantId,
          acao: "produto.editar",
          alvoTipo: "produto",
          alvoId: produto.id,
          detalhes: { nome: produto.nome, alteracoes: diff },
        });
      }
    }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-40 bg-inverse/60 backdrop-blur-sm flex items-center justify-center px-4" onClick={onClose}>
      <form
        onSubmit={salvar}
        className="w-full max-w-lg bg-surface rounded-2xl shadow-warm-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-4 border-b border-border flex items-center">
          <h3 className="font-display text-lg">{produto ? "Editar item" : "Novo item"}</h3>
          <button type="button" onClick={onClose} className="ml-auto h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground">
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
          <Field label="Nome">
            <input required value={nome} onChange={(e) => setNome(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Categoria">
            <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} className={inputCls}>
              <option value="">Sem categoria</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Estação (KDS)">
            <select value={estacaoId} onChange={(e) => setEstacaoId(e.target.value)} className={inputCls}>
              <option value="">Automática</option>
              {estacoes.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Descrição">
            <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={3} className={`${inputCls} h-auto py-2 resize-none`} />
          </Field>
          <Field label="Preço (R$)">
            <input required value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="0,00" className={`${inputCls} font-mono tabular max-w-[180px]`} />
          </Field>
          <Field label="Foto do item">
            <ImageUploader value={imagem} onChange={setImagem} tenantId={tenantId} />
          </Field>
          <div className="flex items-center gap-6 pt-2">
            <Toggle label="Destaque" value={destaque} onChange={setDestaque} />
            <Toggle label="Ativo" value={ativo} onChange={setAtivo} />
          </div>
          {erro && <div className="text-sm text-error bg-error/10 rounded-lg px-3 py-2">{erro}</div>}
        </div>

        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-2 bg-canvas/40">
          <button type="button" onClick={onClose} className="h-11 px-4 rounded-xl text-sm font-medium border border-border hover:bg-muted">
            Cancelar
          </button>
          <button type="submit" disabled={busy} className="h-11 px-5 rounded-xl text-sm font-semibold bg-brasa text-brasa-foreground hover:bg-brasa/90 active:scale-[0.97] transition-all inline-flex items-center gap-2">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Salvar
          </button>
        </div>
      </form>
    </div>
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
      <span className={`relative w-10 h-5.5 rounded-full transition-colors ${value ? "bg-brasa" : "bg-stone-300"}`} style={{ height: "22px", width: "40px" }}>
        <span
          className="absolute top-0.5 w-[18px] h-[18px] bg-white rounded-full shadow transition-all"
          style={{ left: value ? "20px" : "2px" }}
        />
      </span>
      <span className="text-sm font-medium">{label}</span>
    </button>
  );
}

function ImageUploader({
  value,
  onChange,
  tenantId,
}: {
  value: string;
  onChange: (url: string) => void;
  tenantId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleFile(file: File) {
    setErro(null);
    if (!file.type.startsWith("image/")) {
      setErro("Selecione uma imagem.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErro("Imagem deve ter até 5MB.");
      return;
    }
    setBusy(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${tenantId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("produtos").upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type,
    });
    if (error) {
      setErro(error.message);
      setBusy(false);
      return;
    }
    const { data } = supabase.storage.from("produtos").getPublicUrl(path);
    onChange(data.publicUrl);
    setBusy(false);
  }

  return (
    <div className="flex items-center gap-3">
      <div className="w-20 h-20 rounded-xl bg-canvas border border-border overflow-hidden flex items-center justify-center shrink-0">
        {value ? (
          <img src={value} alt="Foto do item" className="w-full h-full object-cover" />
        ) : (
          <Image size={20} className="text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 space-y-1.5">
        <label className="inline-flex items-center gap-2 h-10 px-3 rounded-xl border border-border bg-canvas hover:bg-muted cursor-pointer text-sm font-medium">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload size={16} />}
          {busy ? "Enviando…" : value ? "Trocar foto" : "Enviar foto"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = "";
            }}
          />
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="block text-xs text-muted-foreground hover:text-error"
          >
            Remover foto
          </button>
        )}
        {erro && <p className="text-xs text-error">{erro}</p>}
        <p className="text-[11px] text-muted-foreground">PNG ou JPG, até 5MB.</p>
      </div>
    </div>
  );
}
