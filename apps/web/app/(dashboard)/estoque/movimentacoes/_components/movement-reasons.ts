import type { MovementReason } from "@/hooks/use-inventory";

/**
 * Motivos que cada tipo de movimentação manual aceita. "Ajuste" é o acerto
 * de estoque que não se encaixa nos outros (compra, venda, devolução, perda):
 * entra ou sai com o motivo ADJUSTMENT, o mesmo do "Ajuste de estoque" por
 * contagem.
 */
export const REASONS_BY_TYPE: Record<"ENTRY" | "EXIT", { value: MovementReason; label: string }[]> = {
  ENTRY: [
    { value: "PURCHASE", label: "Compra" },
    { value: "RETURN_CUSTOMER", label: "Devolução de cliente" },
    { value: "PRODUCTION", label: "Produção" },
    { value: "INITIAL", label: "Saldo inicial" },
    { value: "ADJUSTMENT", label: "Ajuste" },
  ],
  EXIT: [
    { value: "SALE", label: "Venda" },
    { value: "RETURN_SUPPLIER", label: "Devolução a fornecedor" },
    { value: "DAMAGE", label: "Avaria" },
    { value: "THEFT", label: "Furto/Perda" },
    { value: "ADJUSTMENT", label: "Ajuste" },
  ],
};
