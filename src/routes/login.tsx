import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Mail, ArrowRight } from "lucide-react";
import { rotaPorPapel } from "@/lib/tenant-guard";
import { registrarAuditoria } from "@/lib/auditoria";
import { z } from "zod";

const ROLES_VALIDOS = ["admin", "caixa", "cozinha", "garcom", "master"];
const LAST_TENANT_KEY = "ultimoTenantSlug";

const credentialsSchema = z.object({
  email: z.string().trim().email("E-mail inválido").max(160),
  senha: z.string().min(6, "Senha muito curta").max(72),
});
const emailSchema = z.string().trim().email("E-mail inválido").max(160);

type Vinculo = {
  papel: string;
  tenant_id: string | null;
  tenant_slug: string | null;
  tenant_nome: string | null;
  tenant_logo: string | null;
};

export const Route = createFileRoute("/login")({
  component: LoginUniversal,
  head: () => ({
    meta: [
      { title: "Entrar — ComandaNaMão" },
      { name: "description", content: "Acesse o painel do seu restaurante." },
    ],
  }),
});

async function carregarVinculos(email: string): Promise<Vinculo[]> {
  const { data, error } = await supabase
    .from("usuarios")
    .select("papel, tenant_id, tenants:tenant_id ( id, slug, nome, logo_url )")
    .eq("email", email);
  if (error || !data) return [];
  return data
    .filter((u) => ROLES_VALIDOS.includes(u.papel))
    .map((u) => {
      const t = (u as { tenants: { slug: string; nome: string; logo_url: string | null } | null }).tenants;
      return {
        papel: u.papel,
        tenant_id: u.tenant_id,
        tenant_slug: t?.slug ?? null,
        tenant_nome: t?.nome ?? null,
        tenant_logo: t?.logo_url ?? null,
      };
    });
}

function LoginUniversal() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [vinculos, setVinculos] = useState<Vinculo[] | null>(null);
  const [bootLoading, setBootLoading] = useState(true);

  // Se já está logado (ex.: voltou de magic link / OAuth), resolve direto.
  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancel) return;
      const sessEmail = data.session?.user.email;
      if (!sessEmail) {
        setBootLoading(false);
        return;
      }
      const vs = await carregarVinculos(sessEmail);
      if (cancel) return;
      if (vs.length === 0) {
        await supabase.auth.signOut();
        setErro("Esta conta não está vinculada a nenhum restaurante.");
        setBootLoading(false);
        return;
      }
      await resolverDestino(vs, "session");
    })();
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function resolverDestino(vs: Vinculo[], metodo: string) {
    // Master sempre vai pra central (mesmo com vínculos extras)
    const master = vs.find((v) => v.papel === "master");
    if (master) {
      await registrarAuditoria({
        tenantId: master.tenant_id ?? "00000000-0000-0000-0000-000000000000",
        acao: "login.success",
        detalhes: { metodo, papel: "master" },
      }).catch(() => {});
      navigate({ to: "/central" });
      return;
    }
    if (vs.length === 1) {
      const v = vs[0];
      if (!v.tenant_slug) {
        setErro("Restaurante indisponível.");
        setBootLoading(false);
        return;
      }
      try {
        localStorage.setItem(LAST_TENANT_KEY, v.tenant_slug);
      } catch {}
      await registrarAuditoria({
        tenantId: v.tenant_id!,
        acao: "login.success",
        detalhes: { metodo, papel: v.papel, tenant_slug: v.tenant_slug },
      }).catch(() => {});
      navigate(rotaPorPapel(v.tenant_slug, v.papel));
      return;
    }
    // 2+ vínculos → tenta auto-selecionar o último usado neste device
    let ultimo: string | null = null;
    try {
      ultimo = localStorage.getItem(LAST_TENANT_KEY);
    } catch {}
    if (ultimo) {
      const match = vs.find((v) => v.tenant_slug === ultimo);
      if (match && match.tenant_slug && match.tenant_id) {
        await registrarAuditoria({
          tenantId: match.tenant_id,
          acao: "login.success",
          detalhes: { metodo, papel: match.papel, tenant_slug: match.tenant_slug, auto: "ultimo_device" },
        }).catch(() => {});
        navigate(rotaPorPapel(match.tenant_slug, match.papel));
        return;
      }
    }
    // Sem último válido → mostra picker
    setVinculos(vs);
    setBootLoading(false);
  }

  async function handleSenha(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setInfo(null);
    const parsed = credentialsSchema.safeParse({ email, senha });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? "Dados inválidos");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.senha,
      });
      if (error) {
        // login.fail não persiste em DB (RLS bloqueia anônimos); só console
        // eslint-disable-next-line no-console
        console.warn("[auditoria] login.fail", { email: parsed.data.email, motivo: error.message });
        throw error;
      }
      const vs = await carregarVinculos(parsed.data.email);
      if (vs.length === 0) {
        await supabase.auth.signOut();
        throw new Error("Conta não vinculada a nenhum restaurante");
      }
      await resolverDestino(vs, "senha");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao entrar");
    } finally {
      setLoading(false);
    }
  }

  async function handleMagicLink() {
    setErro(null);
    setInfo(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setErro("Digite um e-mail válido pra receber o link.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: parsed.data,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          shouldCreateUser: false,
        },
      });
      if (error) throw error;
      setInfo(`Enviamos um link de acesso pra ${parsed.data}. Confira sua caixa de entrada.`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao enviar link");
    } finally {
      setLoading(false);
    }
  }


  function escolherTenant(v: Vinculo) {
    if (!v.tenant_slug) return;
    let anterior: string | null = null;
    try {
      anterior = localStorage.getItem(LAST_TENANT_KEY);
    } catch {}
    try {
      localStorage.setItem(LAST_TENANT_KEY, v.tenant_slug);
    } catch {}
    void registrarAuditoria({
      tenantId: v.tenant_id!,
      acao: anterior && anterior !== v.tenant_slug ? "tenant.switch" : "login.success",
      detalhes: {
        metodo: "picker",
        papel: v.papel,
        tenant_slug: v.tenant_slug,
        de: anterior,
      },
    });
    navigate(rotaPorPapel(v.tenant_slug, v.papel));
  }

  if (bootLoading) {
    return (
      <main className="min-h-screen bg-inverse text-inverse-foreground flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-white/60" />
      </main>
    );
  }

  // Picker de restaurante (multi-vínculo)
  if (vinculos && vinculos.length > 1) {
    let ultimo: string | null = null;
    try {
      ultimo = localStorage.getItem(LAST_TENANT_KEY);
    } catch {}
    const ordenados = [...vinculos].sort((a, b) => {
      if (a.tenant_slug === ultimo) return -1;
      if (b.tenant_slug === ultimo) return 1;
      return (a.tenant_nome ?? "").localeCompare(b.tenant_nome ?? "");
    });
    return (
      <main className="min-h-screen bg-inverse text-inverse-foreground flex items-center justify-center px-6">
        <div className="w-full max-w-md">
          <h1 className="font-display text-2xl text-center">Escolha o restaurante</h1>
          <p className="mt-2 text-sm text-white/50 text-center">
            Você tem acesso a {vinculos.length} restaurantes.
          </p>
          <div className="mt-8 space-y-2">
            {ordenados.map((v) => (
              <button
                key={`${v.tenant_id}-${v.papel}`}
                onClick={() => escolherTenant(v)}
                className="w-full flex items-center gap-3 p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition active:scale-[0.99]"
              >
                {v.tenant_logo ? (
                  <img src={v.tenant_logo} alt={v.tenant_nome ?? ""} className="h-10 w-10 rounded-lg object-cover" />
                ) : (
                  <div className="h-10 w-10 rounded-lg bg-brasa/20 text-brasa flex items-center justify-center font-display">
                    {(v.tenant_nome ?? "?").charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 text-left">
                  <div className="font-medium">{v.tenant_nome ?? "Restaurante"}</div>
                  <div className="text-xs text-white/40 capitalize">{v.papel}</div>
                </div>
                <ArrowRight size={18} className="text-white/40" />
              </button>
            ))}
          </div>
          <button
            onClick={async () => {
              await supabase.auth.signOut();
              setVinculos(null);
            }}
            className="mt-6 w-full text-sm text-white/40 hover:text-white/70"
          >
            Sair e usar outra conta
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-inverse text-inverse-foreground flex items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10 flex flex-col items-center">
          <img src="/brand/lockup-color-transparent.svg" alt="ComandaNaMão" className="h-12 w-auto" />
          <p className="mt-4 text-sm text-white/50">Acesse o painel do seu restaurante</p>
        </div>


        <form onSubmit={handleSenha} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-white/60 mb-1.5">E-mail</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 focus:border-brasa focus:outline-none focus:ring-2 focus:ring-brasa/30"
            />
          </div>
          <div>
            <div className="flex items-baseline justify-between mb-1.5">
              <label className="block text-xs font-medium text-white/60">Senha</label>
              <Link to="/recuperar-senha" className="text-xs text-brasa hover:underline">
                Esqueci minha senha
              </Link>
            </div>
            <input
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 focus:border-brasa focus:outline-none focus:ring-2 focus:ring-brasa/30"
            />
          </div>

          {erro && (
            <div className="text-sm text-error bg-error/10 border border-error/20 rounded-lg px-3 py-2">
              {erro}
            </div>
          )}
          {info && (
            <div className="text-sm text-success bg-success/10 border border-success/20 rounded-lg px-3 py-2">
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !senha}
            className="w-full h-12 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium transition active:scale-[0.97] disabled:opacity-50 flex items-center justify-center"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Entrar"}
          </button>

          <button
            type="button"
            onClick={handleMagicLink}
            disabled={loading || !email}
            className="w-full h-11 rounded-xl bg-transparent border border-white/15 hover:bg-white/5 text-sm font-medium transition active:scale-[0.97] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Mail size={16} /> Receber link no e-mail
          </button>
        </form>

        <p className="mt-8 text-center text-xs text-white/40">
          Ainda não tem conta?{" "}
          <a href="/" className="text-brasa font-medium">
            Conheça a ComandaNaMão
          </a>
        </p>
      </div>
    </main>
  );
}