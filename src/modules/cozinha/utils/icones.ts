import {
  Flame,
  Salad,
  Wine,
  Coffee,
  Pizza,
  Sandwich,
  Beef,
  IceCream,
  Soup,
  CookingPot,
  Utensils,
  type LucideIcon,
} from "lucide-react";

export const ESTACAO_ICONES: Record<string, LucideIcon> = {
  flame: Flame,
  salad: Salad,
  wine: Wine,
  coffee: Coffee,
  pizza: Pizza,
  sandwich: Sandwich,
  beef: Beef,
  "ice-cream": IceCream,
  soup: Soup,
  pot: CookingPot,
  utensils: Utensils,
};

export const ESTACAO_ICONES_LISTA = Object.keys(ESTACAO_ICONES);

export function iconeEstacao(nome: string | null | undefined): LucideIcon {
  return ESTACAO_ICONES[(nome ?? "flame").toLowerCase()] ?? Flame;
}