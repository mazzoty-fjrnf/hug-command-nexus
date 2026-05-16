/**
 * src/shared — fachada de utilitários genéricos reutilizáveis.
 *
 * Regras:
 *  - Apenas reutilização genérica (formatters, validators, helpers UI).
 *  - NUNCA regra operacional de domínio (isso vive em src/modules/<dominio>).
 *  - NUNCA dependência de Supabase, tenant ou auth — use infrastructure/.
 */

export * from "./format/currency";
export * from "./utils/cn";
export * from "./validations/cpf";
export * from "./services/viacep";
export * from "./storage/cliente-storage";