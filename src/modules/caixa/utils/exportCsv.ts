import { formatBRL } from "@/shared/format/currency";
import { operacaoDeMovimento, OPERACAO_LABEL } from "../domain";
import type { MovRow } from "../hooks/useMovimentacoes";

function csvEscape(v: string | number | null | undefined): string {
  const s = v == null ? "" : String(v);
  if (/[;"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function dataHora(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR");
}

export function exportarMovimentacoesCsv(
  rows: MovRow[],
  emailPorUsuarioId: Record<string, string> = {},
): void {
  const header = ["Data/hora", "Operação", "Categoria", "Motivo", "Valor", "Usuário"];
  const linhas = rows.map((r) => {
    const op = operacaoDeMovimento(r.tipo, r.categoria);
    const sinal = op === "reforco" ? "+" : op === "sangria" || op === "despesa" ? "−" : "";
    return [
      dataHora(r.criado_em),
      op ? OPERACAO_LABEL[op] : r.tipo,
      r.categoria ?? "",
      r.motivo ?? "",
      `${sinal} ${formatBRL(Number(r.valor))}`.trim(),
      r.usuario_id ? (emailPorUsuarioId[r.usuario_id] ?? "") : "",
    ]
      .map(csvEscape)
      .join(";");
  });

  // BOM para Excel pt-BR ler com encoding correto
  const csv = "\uFEFF" + [header.join(";"), ...linhas].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const ts = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  a.href = url;
  a.download = `caixa-${ts}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
