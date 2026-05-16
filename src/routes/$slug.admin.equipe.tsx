import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/contexts/AdminContext";
import { Users, Plus, Trash2, Loader2, Check } from "lucide-react";
import { SectionSkeleton } from "@/components/admin/SectionSkeleton";
import { criarFuncionario, removerFuncionario } from "@/lib/equipe.functions";

export const Route = createFileRoute("/$slug/admin/equipe")({
  component: EquipePage,
});

type Usuario = { id: string; email: string; nome: string | null; papel: string; criado_em: string };

const PAPEL_BG: Record<string, string> = {
  admin: "bg-brasa/10 text-brasa",
  caixa: "bg-blue-50 text-blue-700",
  garcom: "bg-amber-50 text-amber-800",
  cozinha: "bg-lime-50 text-lime-800",
};

type Papel = "garcom" | "cozinha" | "caixa";

function EquipePage() {
  const { tenant } = useAdmin();
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!tenant?.id) return;
    supabase
      .from("usuarios")
      .select("id,email,nome,papel,criado_em")
      .eq("tenant_id", tenant.id)
      .order("criado_em")
      .then(({ data }) => setUsuarios((data as Usuario[]) ?? []));
  }, [tenant?.id, version]);

  const reload = () => setVersion((v) => v + 1);

  if (!usuarios) return <SectionSkeleton variant="list" rows={5} />;

  return (
    <div className="space-y-6 max-w-3xl">
      <NovoFuncionarioForm onCriado={reload} />

      {usuarios.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-dashed border-border p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-brasa/10 text-brasa inline-flex items-center justify-center mb-4">
            <Users size={26} strokeWidth={2} />
          </div>
          <h3 className="font-display text-xl">Nenhum funcionário ainda</h3>
          <p className="text-sm text-muted-foreground mt-1.5 max-w-sm mx-auto">
            Use o formulário acima para cadastrar garçons, cozinha e caixa.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {usuarios.map((u) => (
            <UsuarioRow key={u.id} u={u} onRemoved={reload} />
          ))}
        </div>
      )}
    </div>
  );
}

function UsuarioRow({ u, onRemoved }: { u: Usuario; onRemoved: () => void }) {
  const remover = useServerFn(removerFuncionario);
  const [busy, setBusy] = useState(false);
        const ini = (u.nome ?? u.email).split(/\s+/).map((s) => s[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
        const cls = PAPEL_BG[u.papel] ?? "bg-stone-100 text-stone-700";
  const podeRemover = u.papel !== "admin" && u.papel !== "master";

  async function handleRemove() {
    if (!confirm(`Remover ${u.nome ?? u.email}?`)) return;
    setBusy(true);
    try {
      await remover({ data: { id: u.id } });
      onRemoved();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erro ao remover");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-surface rounded-2xl shadow-warm-sm p-4 flex items-center gap-4">
            <div className="w-11 h-11 rounded-full bg-inverse text-inverse-foreground inline-flex items-center justify-center text-sm font-semibold">
              {ini}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{u.nome ?? u.email}</p>
              <p className="text-xs text-muted-foreground">{u.email}</p>
            </div>
            <span className={`${cls} px-2.5 h-6 inline-flex items-center rounded-full text-[11px] font-semibold uppercase tracking-wider`}>
              {u.papel}
            </span>
      {podeRemover && (
        <button
          type="button"
          onClick={handleRemove}
          disabled={busy}
          className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-error/10 text-error disabled:opacity-50"
          aria-label="Remover funcionário"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
        </button>
      )}
          </div>
        );
}

function NovoFuncionarioForm({ onCriado }: { onCriado: () => void }) {
  const criar = useServerFn(criarFuncionario);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [papel, setPapel] = useState<Papel>("garcom");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErro(null);
    setOk(false);
    try {
      await criar({ data: { nome: nome.trim(), email: email.trim(), senha, papel } });
      setNome("");
      setEmail("");
      setSenha("");
      setPapel("garcom");
      setOk(true);
      onCriado();
      setTimeout(() => setOk(false), 2500);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao cadastrar");
    } finally {
      setBusy(false);
    }
  }

  const inputCls = "w-full h-11 px-3 rounded-xl bg-canvas border border-border focus:outline-none focus:border-brasa focus:ring-2 focus:ring-brasa/20 text-sm";

  return (
    <form onSubmit={submit} className="bg-surface rounded-2xl shadow-warm-sm p-6 space-y-4">
      <div>
        <h3 className="font-display text-lg">Cadastrar funcionário</h3>
        <p className="text-sm text-muted-foreground mt-0.5">
          Crie acessos para garçom, cozinha e caixa. O funcionário entra com o e-mail e senha definidos aqui.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Nome">
          <input value={nome} onChange={(e) => setNome(e.target.value)} className={inputCls} required minLength={2} maxLength={120} />
        </Field>
        <Field label="Função">
          <select value={papel} onChange={(e) => setPapel(e.target.value as Papel)} className={inputCls}>
            <option value="garcom">Garçom</option>
            <option value="cozinha">Cozinha</option>
            <option value="caixa">Caixa</option>
          </select>
        </Field>
        <Field label="E-mail">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} required maxLength={255} />
        </Field>
        <Field label="Senha provisória">
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            className={inputCls}
            required
            minLength={8}
            maxLength={72}
            placeholder="Mín 8 · maiúscula, minúscula e número"
          />
        </Field>
      </div>

      {erro && <p className="text-sm text-error">{erro}</p>}

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
        {ok && (
          <span className="text-success text-sm inline-flex items-center gap-1">
            <Check size={16} /> Cadastrado
          </span>
        )}
        <button
          type="submit"
          disabled={busy}
          className="h-11 px-5 rounded-xl bg-brasa text-brasa-foreground font-semibold hover:bg-brasa/90 active:scale-[0.97] transition-all inline-flex items-center gap-2 disabled:opacity-60"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          Adicionar
        </button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium block mb-1.5">{label}</span>
      {children}
    </label>
  );
}
