/**
 * @deprecated Use CheckoutRouter de "@/components/cardapio/checkout/CheckoutRouter".
 * Mantido como re-export para preservar todos os imports existentes.
 * Próxima fase: dispatch por canal (delivery / retirada / mesa / balcao).
 */
export type { FormaPagamento } from "./checkout/CheckoutRouter";
export { CheckoutRouter as CheckoutDeliverySheet } from "./checkout/CheckoutRouter";
