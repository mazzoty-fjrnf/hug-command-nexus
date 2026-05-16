import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../../../../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

const NOTA = read("src/modules/fiscal/components/NotaFiscalStatus.tsx");
const MODAL = read("src/modules/fiscal/components/ModalStatusNota.tsx");
const TYPES = read("src/modules/fiscal/types/fiscal.types.ts");

// Lista canônica de status, derivada do union em fiscal.types.ts.
const STATUS_KEYS = (() => {
  const m = TYPES.match(/export type StatusNota\s*=([^;]+);/);
  if (!m) throw new Error("StatusNota não encontrado em fiscal.types.ts");
  return Array.from(m[1].matchAll(/"(\w+)"/g)).map((x) => x[1]);
})();

/** Spec exata do design system para cada status. */
const STATUS_SPEC = {
  pendente: {
    label: "Aguardando envio",
    icon: "Clock",
    bg: "bg-muted",
    fg: "text-muted-foreground",
    spin: false,
  },
  processando: {
    label: "Processando na SEFAZ…",
    icon: "Loader2",
    bg: "bg-warning/15",
    fg: "text-warning",
    spin: true,
  },
  emitida: {
    label: "Nota emitida com sucesso",
    icon: "CheckCircle2",
    bg: "bg-success/15",
    fg: "text-success",
    spin: false,
  },
  cancelada: {
    label: "Nota cancelada",
    icon: "AlertTriangle",
    bg: "bg-warning/15",
    fg: "text-warning",
    spin: false,
  },
  erro: {
    label: "Erro ao emitir",
    icon: "XCircle",
    bg: "bg-destructive/15",
    fg: "text-destructive",
    spin: false,
  },
} as const;

function parseMetaBlock(key: string) {
  // Captura `key: { ... },` lidando com chaves balanceadas simples.
  const re = new RegExp(`\\b${key}:\\s*\\{([\\s\\S]*?)\\n\\s*\\}`, "m");
  return NOTA.match(re)?.[1] ?? null;
}

/**
 * Guarda visual: estes testes travam o mapeamento de status → cor/ícone
 * do design system. Se algum desses snippets mudar, a alteração precisa
 * ser intencional — atualize o teste junto com o componente.
 */
describe("NotaFiscalStatus — mapeamento de status", () => {
  it("cobre exatamente os status do union StatusNota", () => {
    const especificados = Object.keys(STATUS_SPEC).sort();
    expect(STATUS_KEYS.sort()).toEqual(especificados);
  });

  it.each(STATUS_KEYS)("META.%s existe", (key) => {
    expect(parseMetaBlock(key), `bloco META.${key} ausente`).not.toBeNull();
  });

  it.each(Object.entries(STATUS_SPEC))(
    "%s usa label, ícone, bg, fg e spin corretos",
    (key, spec) => {
      const block = parseMetaBlock(key);
      expect(block).not.toBeNull();
      const b = block!;
      expect(b, "label").toContain(`label: "${spec.label}"`);
      expect(b, "icon").toContain(`icon: ${spec.icon}`);
      expect(b, "bg").toContain(`bg: "${spec.bg}"`);
      expect(b, "fg").toContain(`fg: "${spec.fg}"`);
      if (spec.spin) {
        expect(b, "spin").toMatch(/spin:\s*true/);
      } else {
        expect(b, "sem spin").not.toMatch(/spin:\s*true/);
      }
    },
  );

  it("não usa o mesmo ícone para dois status diferentes", () => {
    const icones = Object.values(STATUS_SPEC).map((s) => s.icon);
    expect(new Set(icones).size).toBe(icones.length);
  });

  it("ícones do mapeamento são importados de lucide-react", () => {
    const importBlock = NOTA.match(
      /import\s*\{([^}]+)\}\s*from\s*"lucide-react"/,
    )?.[1];
    expect(importBlock, "import de lucide-react ausente").toBeTruthy();
    const importados = importBlock!
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const spec of Object.values(STATUS_SPEC)) {
      expect(importados, `${spec.icon} não importado`).toContain(spec.icon);
    }
  });

  it("só usa tokens semânticos (success/warning/destructive/muted) — não cores cruas", () => {
    for (const spec of Object.values(STATUS_SPEC)) {
      expect(spec.bg).toMatch(
        /^bg-(success|warning|destructive|muted)(\/\d+)?$/,
      );
      expect(spec.fg).toMatch(
        /^text-(success|warning|destructive|muted-foreground)$/,
      );
    }
  });
});

describe("NotaFiscalStatus — design system guard", () => {

  it("importa todos os ícones de lucide-react (sem libs estranhas)", () => {
    const importLine = NOTA.match(/from "lucide-react"/g);
    expect(importLine?.length).toBeGreaterThan(0);
    for (const ic of [
      "Clock",
      "Loader2",
      "CheckCircle2",
      "AlertTriangle",
      "XCircle",
      "FileText",
      "Download",
    ]) {
      expect(NOTA).toMatch(new RegExp(`\\b${ic}\\b`));
    }
  });

  it("não usa cores hardcoded (hex / rgb / classes Tailwind cruas)", () => {
    expect(NOTA).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(NOTA).not.toMatch(/\brgb\(/);
    // classes de paleta direta proibidas
    expect(NOTA).not.toMatch(
      /\b(?:bg|text|border)-(?:red|green|blue|yellow|orange|purple|pink|gray|slate|zinc|neutral|stone)-\d{2,3}\b/,
    );
  });

  it("indicador realtime usa bg-success + success-pulse", () => {
    expect(NOTA).toContain("bg-success success-pulse");
    expect(NOTA).toContain("text-success");
  });

  it("usa tipografia do tema (font-display / font-mono tabular-nums)", () => {
    expect(NOTA).toMatch(/font-display/);
    expect(NOTA).toMatch(/font-mono[^"]*tabular-nums/);
  });

  it("usa raios do tema (--radius-*) nos containers", () => {
    expect(NOTA).toMatch(/rounded-\[--radius-lg\]/);
    expect(NOTA).toMatch(/rounded-\[--radius-md\]/);
  });
});

describe("ModalStatusNota — design system guard", () => {
  it("usa Sheet do shadcn como container", () => {
    expect(MODAL).toMatch(/from "@\/components\/ui\/sheet"/);
    expect(MODAL).toContain("<Sheet");
    expect(MODAL).toContain("SheetContent");
  });

  it("aplica animação modal-in e superfícies do tema", () => {
    expect(MODAL).toContain("modal-in");
    expect(MODAL).toContain("bg-card");
    expect(MODAL).toContain("border-l border-border");
    expect(MODAL).toContain("bg-canvas");
  });

  it("título usa font-display", () => {
    expect(MODAL).toMatch(/font-display/);
  });

  it("botão de fechar usa brasa (primária) + radius do tema", () => {
    expect(MODAL).toContain("bg-brasa");
    expect(MODAL).toContain("text-brasa-foreground");
    expect(MODAL).toMatch(/rounded-\[--radius-md\]/);
  });

  it("não usa cores hardcoded (hex / rgb / paleta crua)", () => {
    expect(MODAL).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(MODAL).not.toMatch(/\brgb\(/);
    expect(MODAL).not.toMatch(
      /\b(?:bg|text|border)-(?:red|green|blue|yellow|orange|purple|pink|gray|slate|zinc|neutral|stone)-\d{2,3}\b/,
    );
  });
});