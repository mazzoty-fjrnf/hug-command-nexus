import { Package, AlertTriangle, TrendingDown, DollarSign } from "lucide-react";
import { useMemo } from "react";
import type { EstoqueItem } from "@/modules/estoque/types/estoque.types";
import { calcularStatus } from "@/modules/estoque/types/estoque.types";
import { formatBRL } from "@/shared/format/currency";

export function EstoqueKPIs({ itens }: { itens: EstoqueItem[] }) {
  const stats = useMemo(() => {
    let total = 0;
    let criticos = 0;
    let atencao = 0;
    let valor = 0;
    let temCusto = false;
    for (const it of itens) {
      if (!it.ativo) continue;
      total++;
      const s = calcularStatus(it.quantidade_atual, it.quantidade_minima);
      if (s === "critico") criticos++;
      else if (s === "atencao") atencao++;
      if (it.custo_unitario != null) {
        temCusto = true;
        valor += it.quantidade_atual * it.custo_unitario;
      }
    }
    return { total, criticos, atencao, valor, temCusto };
  }, [itens]);

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <Kpi
        label="Itens ativos"
        value={String(stats.total)}
        icon={Package}
        tone="default"
      />
      <Kpi
        label="Críticos"
        value={String(stats.criticos)}
        icon={AlertTriangle}
        tone={stats.criticos > 0 ? "danger" : "muted"}
        pulse={stats.criticos > 0}
      />
      <Kpi
        label="Em atenção"
        value={String(stats.atencao)}
        icon={TrendingDown}
        tone={stats.atencao > 0 ? "warning" : "muted"}
      />
      {stats.temCusto ? (
        <Kpi
          label="Valor em estoque"
          value={formatBRL(stats.valor)}
          icon={DollarSign}
          tone="default"
          small
        />
      ) : (
        <Kpi
          label="Valor em estoque"
          value="—"
          icon={DollarSign}
          tone="muted"
          small
        />
      )}
    </div>
  );
}

type Tone = "default" | "danger" | "warning" | "muted";

function Kpi({
  label,
  value,
  icon: Icon,
  tone,
  pulse,
  small,
}: {
  label: string;
  value: string;
  icon: typeof Package;
  tone: Tone;
  pulse?: boolean;
  small?: boolean;
}) {
  const valueColor =
    tone === "danger"
      ? "text-destructive"
      : tone === "warning"
        ? "text-warning"
        : tone === "muted"
          ? "text-muted-foreground"
          : "text-foreground";
  const iconBg =
    tone === "danger"
      ? "bg-destructive/10 text-destructive"
      : tone === "warning"
        ? "bg-warning/10 text-warning"
        : "bg-muted text-muted-foreground";
  return (
    <div className="relative bg-surface rounded-2xl px-6 py-5 shadow-warm-sm flex flex-col gap-4 min-h-[128px]">
      <div className="flex items-start justify-between">
        <span className="eyebrow">{label}</span>
        <span
          className={[
            "inline-flex items-center justify-center w-8 h-8 rounded-xl",
            iconBg,
          ].join(" ")}
        >
          <Icon size={16} strokeWidth={2} />
          {pulse && (
            <span className="absolute top-4 right-4 block w-2 h-2 rounded-full bg-destructive brasa-pulse" />
          )}
        </span>
      </div>
      <span
        className={[
          "font-display font-bold leading-none tracking-tight tabular",
          small ? "text-[clamp(24px,2.6vw,36px)]" : "text-[clamp(40px,4.4vw,64px)]",
          valueColor,
        ].join(" ")}
      >
        {value}
      </span>
    </div>
  );
}
