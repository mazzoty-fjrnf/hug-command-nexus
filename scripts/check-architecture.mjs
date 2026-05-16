#!/usr/bin/env node
/**
 * Guard de arquitetura modular por domínio.
 *
 * Regras checadas (falha com exit 1 em qualquer violação):
 *  1. Módulos em src/modules/<dominio>/ não podem importar de outros módulos
 *     diretamente — devem usar a fachada `@/modules/<outro>` (index.ts).
 *  2. src/shared/** não pode importar de src/modules/** nem src/app/**.
 *  3. src/infrastructure/** não pode importar de src/modules/**, src/shared/**
 *     ou src/app/**.
 *  4. Nada fora de src/integrations/** pode importar @/integrations/supabase/client
 *     diretamente — usar @/infrastructure/supabase. (server/* e *.functions.ts
 *     ficam isentos pois precisam do client server.)
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const SRC = join(ROOT, "src");

const violations = [];
const warnings = [];

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const s = statSync(p);
    if (s.isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(p);
  }
  return out;
}

const importRe = /(?:import|export)\s+(?:[^"']*?from\s+)?["']([^"']+)["']/g;

function importsOf(file) {
  const src = readFileSync(file, "utf8");
  const out = [];
  let m;
  while ((m = importRe.exec(src))) out.push(m[1]);
  return out;
}

function rel(p) {
  return relative(ROOT, p).split(sep).join("/");
}

for (const file of walk(SRC)) {
  const r = rel(file);
  const imps = importsOf(file);

  // Regra 1: cross-module deep imports
  const moduleMatch = r.match(/^src\/modules\/([^/]+)\//);
  if (moduleMatch) {
    const self = moduleMatch[1];
    for (const imp of imps) {
      const cm = imp.match(/^@\/modules\/([^/]+)\/(.+)$/);
      if (cm && cm[1] !== self) {
        violations.push(
          `${r}: cross-module deep import "${imp}" — use "@/modules/${cm[1]}" (fachada).`,
        );
      }
    }
  }

  // Regra 2: shared não importa de modules/app
  if (r.startsWith("src/shared/")) {
    for (const imp of imps) {
      if (/^@\/(modules|app)\//.test(imp)) {
        violations.push(`${r}: shared não pode importar "${imp}".`);
      }
    }
  }

  // Regra 3: infrastructure não importa de modules/shared/app
  if (r.startsWith("src/infrastructure/")) {
    for (const imp of imps) {
      if (/^@\/(modules|app|shared)\//.test(imp)) {
        violations.push(`${r}: infrastructure não pode importar "${imp}".`);
      }
    }
  }

  // Regra 4: ninguém fora de integrations/ ou *.functions.ts/*.server.ts
  // importa @/integrations/supabase/client diretamente.
  const isServerFile =
    /\.(functions|server)\.tsx?$/.test(r) ||
    r.startsWith("src/integrations/") ||
    r.startsWith("src/infrastructure/supabase/");
  if (!isServerFile) {
    for (const imp of imps) {
      if (imp === "@/integrations/supabase/client") {
        warnings.push(
          `${r}: prefira "@/infrastructure/supabase" em vez de "@/integrations/supabase/client" (legado tolerado).`,
        );
      }
    }
  }
}

if (warnings.length) {
  console.warn(`\n[arch:check] ${warnings.length} aviso(s) de legado:`);
  for (const w of warnings.slice(0, 10)) console.warn("  · " + w);
  if (warnings.length > 10) console.warn(`  · …e mais ${warnings.length - 10}.`);
}

if (violations.length) {
  console.error("\n[arch:check] Violações da arquitetura modular:\n");
  for (const v of violations) console.error("  - " + v);
  console.error(`\nTotal: ${violations.length} violação(ões).\n`);
  process.exit(1);
}

console.log("[arch:check] OK — arquitetura modular respeitada.");