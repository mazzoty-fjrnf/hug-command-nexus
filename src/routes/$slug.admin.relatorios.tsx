import { createFileRoute } from "@tanstack/react-router";
import { BarChart3 } from "lucide-react";

export const Route = createFileRoute("/$slug/admin/relatorios")({
  component: () => (
    <div className="bg-surface rounded-2xl border border-dashed border-border p-16 text-center">
      <div className="w-14 h-14 rounded-2xl bg-brasa/10 text-brasa inline-flex items-center justify-center mb-4">
        <BarChart3 size={26} strokeWidth={2} />
      </div>
      <h3 className="font-display text-xl">Relatórios</h3>
      <p className="text-sm text-muted-foreground mt-1.5 max-w-sm mx-auto">
        Em breve: faturamento por período, mix de produtos e desempenho da equipe.
      </p>
    </div>
  ),
});
