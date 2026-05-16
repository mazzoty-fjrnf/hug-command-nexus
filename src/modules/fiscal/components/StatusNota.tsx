import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Loader2,
  XCircle,
} from "lucide-react";
import { useStatusNota } from "../hooks/useStatusNota";
import type { StatusNota as StatusNotaType } from "../types/fiscal.types";

interface Props {
  nota_id: string;
}

const META: Record<
  StatusNotaType,
  { label: string; icon: typeof Clock; classe: string; spin?: boolean }
> = {
  pendente: { label: "Pendente", icon: Clock, classe: "bg-secondary text-foreground" },
  processando: {
    label: "Processando",
    icon: Loader2,
    classe: "bg-warning/15 text-warning",
    spin: true,
  },
  emitida: {
    label: "Emitida",
    icon: CheckCircle2,
    classe: "bg-success/15 text-success",
  },
  cancelada: {
    label: "Cancelada",
    icon: XCircle,
    classe: "bg-brasa/15 text-brasa",
  },
  erro: {
    label: "Erro",
    icon: AlertTriangle,
    classe: "bg-destructive/15 text-destructive",
  },
};

export function StatusNota({ nota_id }: Props) {
  const { nota, loading } = useStatusNota(nota_id);

  if (loading && !nota) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando…
      </span>
    );
  }

  if (!nota) return null;

  const meta = META[nota.status];
  const Icon = meta.icon;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium ${meta.classe}`}
        >
          <Icon className={`w-3.5 h-3.5 ${meta.spin ? "animate-spin" : ""}`} />
          {meta.label}
        </span>
        {nota.numero_nota && (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            #{nota.numero_nota}
            {nota.serie ? ` · série ${nota.serie}` : ""}
          </span>
        )}
      </div>

      {nota.status === "emitida" && (nota.pdf_url || nota.xml_url) && (
        <div className="flex items-center gap-2">
          {nota.pdf_url && (
            <a
              href={nota.pdf_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border hover:bg-secondary text-xs font-medium"
            >
              <FileText className="w-3.5 h-3.5" /> Baixar PDF
            </a>
          )}
          {nota.xml_url && (
            <a
              href={nota.xml_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border hover:bg-secondary text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" /> Baixar XML
            </a>
          )}
        </div>
      )}

      {nota.status === "erro" && nota.mensagem_erro && (
        <p className="text-xs text-destructive">{nota.mensagem_erro}</p>
      )}
    </div>
  );
}
