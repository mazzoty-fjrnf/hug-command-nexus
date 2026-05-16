import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { EstoqueItem, EstoqueMovimentacao } from "../types/estoque.types";
import { UNIDADE_LABEL } from "../types/estoque.types";

const TIPO_LABEL: Record<EstoqueMovimentacao["tipo"], string> = {
  entrada: "Entrada",
  saida: "Saída",
  ajuste_inventario: "Ajuste de inventário",
  correcao: "Correção",
};

function fmtData(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtQtd(n: number): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

function nomeArquivo(item: EstoqueItem, ext: string): string {
  const slug = item.nome
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const data = new Date().toISOString().slice(0, 10);
  return `historico-${slug || "item"}-${data}.${ext}`;
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportarHistoricoCSV(
  item: EstoqueItem,
  movs: EstoqueMovimentacao[],
) {
  const unidade = UNIDADE_LABEL[item.unidade];
  const linhas = [
    [
      "Data",
      "Tipo",
      "Quantidade",
      "Unidade",
      "Saldo anterior",
      "Saldo posterior",
      "Motivo",
    ],
    ...movs.map((m) => [
      fmtData(m.criado_em),
      TIPO_LABEL[m.tipo],
      fmtQtd(m.quantidade),
      unidade,
      fmtQtd(m.quantidade_anterior),
      fmtQtd(m.quantidade_posterior),
      (m.motivo ?? "").replace(/\s+/g, " ").trim(),
    ]),
  ];
  const csv = linhas
    .map((l) =>
      l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";"),
    )
    .join("\r\n");
  // BOM para Excel reconhecer UTF-8
  const blob = new Blob(["\ufeff" + csv], {
    type: "text/csv;charset=utf-8;",
  });
  download(blob, nomeArquivo(item, "csv"));
}

export function exportarHistoricoPDF(
  item: EstoqueItem,
  movs: EstoqueMovimentacao[],
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 40;
  const unidade = UNIDADE_LABEL[item.unidade];

  // Cabeçalho
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Histórico de movimentações", margin, margin + 4);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(60);
  doc.text(item.nome, margin, margin + 24);

  doc.setFontSize(9);
  doc.setTextColor(120);
  const meta = [
    item.codigo ? `SKU ${item.codigo}` : null,
    `Unidade: ${unidade}`,
    `Saldo atual: ${fmtQtd(item.quantidade_atual)} ${unidade}`,
    `Gerado em ${new Date().toLocaleString("pt-BR")}`,
    `${movs.length} ${movs.length === 1 ? "movimentação" : "movimentações"}`,
  ]
    .filter(Boolean)
    .join("  ·  ");
  doc.text(meta, margin, margin + 40);

  // Tabela
  autoTable(doc, {
    startY: margin + 56,
    margin: { left: margin, right: margin },
    head: [
      ["Data", "Tipo", "Qtd.", "Saldo antes", "Saldo depois", "Motivo"],
    ],
    body: movs.map((m) => [
      fmtData(m.criado_em),
      TIPO_LABEL[m.tipo],
      `${fmtQtd(m.quantidade)} ${unidade}`,
      `${fmtQtd(m.quantidade_anterior)} ${unidade}`,
      `${fmtQtd(m.quantidade_posterior)} ${unidade}`,
      m.motivo ?? "—",
    ]),
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 6,
      textColor: 30,
    },
    headStyles: {
      fillColor: [11, 11, 15],
      textColor: 255,
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [251, 248, 244] },
    columnStyles: {
      0: { cellWidth: 90 },
      1: { cellWidth: 95 },
      2: { cellWidth: 60, halign: "right" },
      3: { cellWidth: 70, halign: "right" },
      4: { cellWidth: 70, halign: "right" },
      5: { cellWidth: "auto" },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      const pageSize = doc.internal.pageSize;
      const pageHeight = pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(
        `Página ${data.pageNumber} de ${pageCount}`,
        pageSize.getWidth() - margin,
        pageHeight - 20,
        { align: "right" },
      );
      doc.text("Comanda · Estoque", margin, pageHeight - 20);
    },
  });

  doc.save(nomeArquivo(item, "pdf"));
}
