import { CARRINHO_EVENT, CARRINHO_STORAGE_PREFIX } from "../domain";
import type { CartItem } from "../types/cart.types";
const KEY = (tenantId: string) => `${CARRINHO_STORAGE_PREFIX}:${tenantId}`;
export function loadCart(tenantId: string): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY(tenantId));
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch { return []; }
}
export function saveCart(tenantId: string, items: CartItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY(tenantId), JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(CARRINHO_EVENT, { detail: { tenantId } }));
}
export function clearCart(tenantId: string) { saveCart(tenantId, []); }
export function subscribeCart(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => cb();
  window.addEventListener(CARRINHO_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(CARRINHO_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
