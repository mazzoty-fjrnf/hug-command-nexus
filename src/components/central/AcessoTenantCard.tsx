import { useState } from "react";
import { X, Copy, Check } from "lucide-react";
import { tenantPaths } from "@/lib/tenant-url";

export type AcessoTenantInfo = {
  nome: string;
  slug: string;
  admin_email: string;
};

export function AcessoTenantCard({
  info,
  onClose,
}: {
  info: AcessoTenantInfo | null;
  onClose: () => void;
}) {
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!info) return null;

  const paths = tenantPaths(info.slug);

  const linhas: { key: string; label: string; valor: string }[] = [
    { key: "cardapio", label: "Cardápio", valor: paths.cardapio },
    { key: "admin", label: "Admin", valor: paths.admin },
    { key: "kds", label: "Cozinha", valor: paths.kds },
    { key: "pdv", label: "Caixa", valor: paths.pdv },
    { key: "garcom", label: "Garçom", valor: paths.garcom },
    { key: "email", label: "Login", valor: info.admin_email },
  ];

  const textoWhats =
    `*Restaurante ${info.nome}*\n\n` +
    `Cardápio: ${paths.cardapio}\n` +
    `Admin: ${paths.admin}\n` +
    `Cozinha: ${paths.kds}\n` +
    `Caixa: ${paths.pdv}\n` +
    `Garçom: ${paths.garcom}\n` +
    `Login: ${info.admin_email}`;

  async function copiarTudo() {
    try {
      await navigator.clipboard.writeText(textoWhats);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      /* ignore */
    }
  }

  async function copiarItem(key: string, valor: string) {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1500);
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-inverse/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-2xl shadow-warm-lg w-full max-w-lg p-6 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="font-display text-xl">Restaurante criado</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Acessos do <span className="font-medium text-foreground">{info.nome}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2">
          {linhas.map((l) => (
            <div
              key={l.key}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-canvas border border-border"
            >
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground w-16 shrink-0">
                {l.label}
              </span>
              <span className="font-mono text-xs text-foreground truncate flex-1">
                {l.valor}
              </span>
              <button
                onClick={() => copiarItem(l.key, l.valor)}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors shrink-0"
                title="Copiar"
              >
                {copiedKey === l.key ? (
                  <Check className="w-4 h-4 text-success" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          ))}
        </div>

        <div className="flex gap-2 pt-5">
          <button
            onClick={onClose}
            className="flex-1 h-11 rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground font-medium transition-colors"
          >
            Fechar
          </button>
          <button
            onClick={copiarTudo}
            className="flex-1 h-11 rounded-xl bg-brasa hover:bg-brasa/90 text-brasa-foreground font-medium transition-all active:scale-[0.97] flex items-center justify-center gap-2"
          >
            {copiedAll ? (
              <>
                <Check className="w-4 h-4" /> Copiado
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" /> Copiar tudo
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}