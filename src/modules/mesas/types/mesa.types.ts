/**
 * Tipos centrais do domínio multicanal e mesas.
 * Esta fase é apenas contrato — nenhum runtime ativo.
 */

export type CanalPedido = "delivery" | "retirada" | "mesa" | "balcao";

/**
 * canal e origem_detalhe são independentes.
 * Exemplos:
 *   canal=mesa     + origem=qrcode
 *   canal=mesa     + origem=garcom
 *   canal=delivery + origem=ifood-import
 *   canal=delivery + origem=site
 *   canal=balcao   + origem=pdv
 */
export type OrigemDetalhe =
  | "qrcode"
  | "garcom"
  | "pdv"
  | "site"
  | "whatsapp"
  | "ifood-import"
  | (string & {});

export type MesaStatus = "livre" | "ocupada" | "reservada" | "bloqueada";

export interface Mesa {
  id: string;
  tenant_id: string;
  numero: number;
  nome: string;
  slug: string;
  qrcode_token: string;
  status: MesaStatus;
  capacidade: number;
  ativa: boolean;
  criado_em?: string;
  atualizado_em?: string;
}

/** Resultado da RPC pública get_mesa_by_token. */
export interface MesaPorToken {
  tenant_slug: string;
  tenant_id: string;
  mesa_id: string;
  mesa_numero: number;
  mesa_nome: string;
}

/** Eventos realtime — versionados (v: 1). Sem subscription nesta fase. */
export type MesaEvent =
  | { v: 1; type: "pedido.created"; pedidoId: string; mesaId: string }
  | { v: 1; type: "pedido.preparing"; pedidoId: string; mesaId: string }
  | { v: 1; type: "pedido.ready"; pedidoId: string; mesaId: string }
  | { v: 1; type: "garcom.called"; mesaId: string; motivo?: string }
  | { v: 1; type: "conta.updated"; mesaId: string; total: number };

export type MesaEventType = MesaEvent["type"];