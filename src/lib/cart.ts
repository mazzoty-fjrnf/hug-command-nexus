/** @deprecated — wrapper. Fonte canônica: `@/modules/cardapio`. */
export type { CartItem } from "@/modules/cardapio/types/cart.types";
export { cartTotal, cartCount } from "@/modules/cardapio/domain";
export {
  loadCart,
  saveCart,
  clearCart,
  subscribeCart,
} from "@/modules/cardapio/services/cart-storage";
