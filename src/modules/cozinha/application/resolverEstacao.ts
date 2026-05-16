/**
 * Caso de uso puro: dado o catálogo de estações ativas e os metadados
 * (categoria, nome do item), devolve o ID da estação responsável.
 * Sem I/O, sem React.
 */

import type { EstacaoMeta } from "../types/kds.types";

export function resolverEstacaoFallback(
  estacoes: EstacaoMeta[],
  categoria: string | null | undefined,
  nome: string,
): string {
  const texto = `${categoria ?? ""} ${nome}`.toLowerCase();

  for (const e of estacoes) {
    if (texto.includes(e.nome.toLowerCase())) return e.id;
  }

  if (/(salad|verde|entrada)/.test(texto)) {
    const m = estacoes.find((e) => /salad/i.test(e.nome));
    if (m) return m.id;
  }
  if (/(bebid|drink|bar|suco|cerv|vinh|refri|agua|água)/.test(texto)) {
    const m = estacoes.find((e) => /bar|bebid/i.test(e.nome));
    if (m) return m.id;
  }

  return estacoes[0]?.id ?? "";
}

/**
 * Resolve estação preferindo o vínculo direto (produtos.estacao_id) e
 * caindo no heurístico se a referência for inválida ou inexistente.
 */
export function resolverEstacaoDoItem(args: {
  estacoes: EstacaoMeta[];
  estacaoDireta: string | null | undefined;
  categoria: string | null | undefined;
  nome: string;
}): string {
  const { estacoes, estacaoDireta, categoria, nome } = args;
  if (estacaoDireta && estacoes.some((e) => e.id === estacaoDireta)) {
    return estacaoDireta;
  }
  return resolverEstacaoFallback(estacoes, categoria, nome);
}