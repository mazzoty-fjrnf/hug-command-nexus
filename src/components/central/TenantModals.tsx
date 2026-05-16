import { useEffect, useState } from "react";
import { useAuthedServerFn } from "@/lib/useAuthedServerFn";
import { X, Loader2 } from "lucide-react";
import { createTenantWithAdmin, updateTenant, listPlanos } from "@/lib/central.functions";
import { slugify } from "@/lib/format";

type PlanoOption = { slug: string; nome: string; ativo: boolean };

const PWD_RULES: { test: (s: string) => boolean; msg: string }[] = [
  { test: (s) => s.length >= 8, msg: "mínimo 8 caracteres" },
  { test: (s) => /[a-z]/.test(s), msg: "uma letra minúscula" },
  { test: (s) => /[A-Z]/.test(s), msg: "uma letra maiúscula" },
  { test: (s) => /[0-9]/.test(s), msg: "um número" },
  { test: (s) => /[!@#$%^&*()_+\-=\[\]{};':"|<>?,./`~]/.test(s), msg: "um caractere especial" },
];

function validarSenha(s: string): string | null {
  const faltam = PWD_RULES.filter((r) => !r.test(s)).map((r) => r.msg);
  if (!faltam.length) return null;
  return `A senha precisa de: ${faltam.join(", ")}.`;
}

export function NovoTenantModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (info?: { nome: string; slug: string; admin_email: string }) => void;
}) {
  const create = useAuthedServerFn(createTenantWithAdmin);
  const fetchPlanos = useAuthedServerFn(listPlanos);
  const [planos, setPlanos] = useState<PlanoOption[]>([]);
  const [nome, setNome] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [plano, setPlano] = useState<string>("completo");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPwd, setAdminPwd] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetchPlanos({}).then((p) => {
      const list = (p as PlanoOption[]).filter((x) => x.ativo);
      setPlanos(list);
      if (list.length && !list.find((x) => x.slug === plano)) setPlano(list[0].slug);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, fetchPlanos]);

  useEffect(() => {
    if (!slugTouched) setSlug(slugify(nome));
  }, [nome, slugTouched]);

  useEffect(() => {
    if (!open) {
      setNome("");
      setSlug("");
      setSlugTouched(false);
      setPlano("completo");
      setAdminEmail("");
      setAdminPwd("");
      setErro(null);
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    const pwdErro = validarSenha(adminPwd);
    if (pwdErro) {
      setErro(pwdErro);
      return;
    }
    setLoading(true);
    try {
      await create({
        data: { nome, slug, plano, admin_email: adminEmail, admin_password: adminPwd },
      });
      onSaved({ nome, slug, admin_email: adminEmail });
      onClose();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao criar restaurante");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ModalShell title="Novo restaurante" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Nome do restaurante">
          <input
            required
            maxLength={80}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={inputCls}
          />
        </Field>
        <Field label="Slug" hint="Usado em subdomínios e URLs">
          <input
            required
            maxLength={40}
            value={slug}
            onChange={(e) => {
              setSlug(slugify(e.target.value));
              setSlugTouched(true);
            }}
            className={`${inputCls} font-mono`}
          />
        </Field>
        <Field label="Plano inicial">
          <select
            value={plano}
            onChange={(e) => setPlano(e.target.value)}
            className={inputCls}
          >
            {planos.map((p) => (
              <option key={p.slug} value={p.slug}>{p.nome}</option>
            ))}
          </select>
        </Field>
        <Field label="E-mail do admin">
          <input
            type="email"
            required
            maxLength={255}
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            className={inputCls}
          />
        </Field>
        <Field
          label="Senha inicial do admin"
          hint="Mínimo 8 caracteres com maiúscula, minúscula, número e símbolo"
        >
          <input
            type="text"
            required
            minLength={8}
            maxLength={72}
            value={adminPwd}
            onChange={(e) => setAdminPwd(e.target.value)}
            className={`${inputCls} font-mono`}
          />
        </Field>

        {erro && (
          <div className="text-sm text-error bg-error/10 border border-error/20 rounded-lg px-3 py-2">
            {erro}
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancelar
          </button>
          <button type="submit" disabled={loading} className={btnPrimary}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar restaurante"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function EditarTenantModal({
  open,
  tenant,
  onClose,
  onSaved,
}: {
  open: boolean;
  tenant: { id: string; nome: string; slug: string; plano: string; admin_email: string | null } | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const update = useAuthedServerFn(updateTenant);
  const fetchPlanos = useAuthedServerFn(listPlanos);
  const [planos, setPlanos] = useState<PlanoOption[]>([]);
  const [nome, setNome] = useState("");
  const [plano, setPlano] = useState<string>("completo");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      fetchPlanos({}).then((p) => setPlanos((p as PlanoOption[]).filter((x) => x.ativo)));
    }
  }, [open, fetchPlanos]);

  useEffect(() => {
    if (tenant) {
      setNome(tenant.nome);
      setPlano(tenant.plano);
      setErro(null);
    }
  }, [tenant]);

  if (!open || !tenant) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await update({ data: { id: tenant!.id, nome, plano } });
      onSaved();
      onClose();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao salvar");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ModalShell title="Editar restaurante" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Nome">
          <input
            required
            maxLength={80}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={inputCls}
          />
        </Field>
        <Field label="Slug (não editável)">
          <input disabled value={tenant.slug} className={`${inputCls} font-mono opacity-60`} />
        </Field>
        <Field label="Plano">
          <select value={plano} onChange={(e) => setPlano(e.target.value)} className={inputCls}>
            {planos.map((p) => (
              <option key={p.slug} value={p.slug}>{p.nome}</option>
            ))}
            {!planos.find((p) => p.slug === plano) && (
              <option value={plano}>{plano}</option>
            )}
          </select>
        </Field>
        <Field label="E-mail do admin (não editável)">
          <input
            disabled
            value={tenant.admin_email ?? "—"}
            className={`${inputCls} font-mono opacity-60`}
          />
        </Field>

        {erro && (
          <div className="text-sm text-error bg-error/10 border border-error/20 rounded-lg px-3 py-2">
            {erro}
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onClose} className={btnSecondary}>
            Cancelar
          </button>
          <button type="submit" disabled={loading} className={btnPrimary}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Salvar"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// ----- Helpers de UI -----
const inputCls =
  "w-full h-11 px-3 rounded-xl bg-canvas border border-border focus:border-brasa focus:outline-none focus:ring-2 focus:ring-brasa/20 text-foreground";

const btnPrimary =
  "flex-1 h-11 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium transition-all active:scale-[0.97] disabled:opacity-50 flex items-center justify-center";

const btnSecondary =
  "flex-1 h-11 rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground font-medium transition-colors";

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground mb-1.5">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ModalShell({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-inverse/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-2xl shadow-warm-lg w-full max-w-md p-6 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-xl">{title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
