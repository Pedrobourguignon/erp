import { roundMoney } from "@erp/validators";

/** Percentual → reais, em centavos, nunca acima da base nem negativo. */
export function discountFromPercent(base: number, percent: number): number {
  const safeBase = Math.max(Number(base) || 0, 0);
  const safePercent = Math.min(Math.max(Number(percent) || 0, 0), 100);
  return Math.min(roundMoney((safeBase * safePercent) / 100), roundMoney(safeBase));
}

/** Reais → percentual da base, com até 2 casas. */
export function percentFromDiscount(base: number, discount: number): number {
  const safeBase = Number(base) || 0;
  if (safeBase <= 0) {return 0;}
  return Math.round(((Number(discount) || 0) / safeBase) * 10000) / 100;
}

/** Lê o que o usuário digitou no campo de %, aceitando vírgula. Limita a 0–100. */
export function parsePercent(raw: string): number {
  const value = Number.parseFloat(raw.replace(",", "."));
  if (!Number.isFinite(value) || value < 0) {return 0;}
  return Math.min(value, 100);
}
