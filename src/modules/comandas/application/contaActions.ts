import { atualizarPessoas, pedirContaPedidos } from "../services/comandas.service";
export async function pedirConta(comandaId: string): Promise<void> { await pedirContaPedidos(comandaId); }
export async function atualizarPessoasComanda(comandaId: string, pessoas: number): Promise<void> {
  await atualizarPessoas(comandaId, pessoas);
}
