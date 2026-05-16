import type { CartItem } from "./types/cart.types";
export const CARRINHO_STORAGE_PREFIX = "comanda:cart" as const;
export const CARRINHO_EVENT = "comanda:cart:changed" as const;
export function cartTotal(items: CartItem[]): number {
  return items.reduce((sum, i) => {
    const adicionais = (i.adicionais ?? []).reduce((s, a) => s + a.preco, 0);
    return sum + (i.preco_unitario + adicionais) * i.quantidade;
  }, 0);
}
export function cartCount(items: CartItem[]): number {
  return items.reduce((s, i) => s + i.quantidade, 0);
}
