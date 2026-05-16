/**
 * Wrapper cliente das chamadas à NFe.io.
 *
 * NÃO chama a API NFe.io diretamente do navegador — delega para
 * server functions onde a chave secreta vive.
 */
import {
  consultarStatusNfceServer,
  emitirNfceServer,
  type EmitirNfceInput,
} from "./nfeio.functions";
import type { StatusNota } from "../types/fiscal.types";

export type EmitirNfceServerInput = EmitirNfceInput;

export const nfeioService = {
  /** Emite NFC-e via server function (api_key fica no servidor). */
  async emitirNfce(input: EmitirNfceInput) {
    return emitirNfceServer({ data: input });
  },

  /** Consulta status atualizado de uma nota. */
  async consultarStatus(notaId: string): Promise<{ status: StatusNota }> {
    const r = await consultarStatusNfceServer({ data: { nota_id: notaId } });
    return { status: r.status };
  },
};
