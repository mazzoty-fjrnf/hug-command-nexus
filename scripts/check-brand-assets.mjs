#!/usr/bin/env node
// Verifica que todos os arquivos listados em public/brand/manifest.json existam.
// Falha o build com exit code 1 se qualquer um estiver faltando ou vazio.
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const brandDir = resolve(__dirname, "..", "public", "brand");
const manifestPath = resolve(brandDir, "manifest.json");

let REQUIRED;
try {
  const raw = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (!Array.isArray(raw.assets) || raw.assets.length === 0) {
    throw new Error("campo 'assets' ausente ou vazio");
  }
  REQUIRED = raw.assets;
} catch (err) {
  console.error(`[check-brand-assets] Falha ao ler manifesto ${manifestPath}: ${err.message}`);
  process.exit(1);
}

const missing = [];
const empty = [];

for (const file of REQUIRED) {
  const full = resolve(brandDir, file);
  try {
    const s = statSync(full);
    if (!s.isFile() || s.size === 0) {
      empty.push(file);
      continue;
    }
    // Sanity: precisa começar com <svg ou <?xml
    const head = readFileSync(full, "utf8").slice(0, 200).trimStart();
    if (!head.startsWith("<svg") && !head.startsWith("<?xml")) {
      empty.push(`${file} (conteúdo inválido)`);
    }
  } catch {
    missing.push(file);
  }
}

if (missing.length || empty.length) {
  console.error("\n[check-brand-assets] Falha: arquivos de marca ausentes ou inválidos em public/brand:");
  for (const f of missing) console.error(`  - faltando: ${f}`);
  for (const f of empty) console.error(`  - vazio/inválido: ${f}`);
  process.exit(1);
}

console.log(`[check-brand-assets] OK — ${REQUIRED.length} arquivos verificados.`);
