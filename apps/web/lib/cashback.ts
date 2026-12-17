import type { CashbackSettings, CashbackStatementEntry } from "@erp/shared-types";
import {
  CASHBACK_LIMITS,
  calculateCashbackEarned,
  cashbackDates,
  roundMoney,
} from "@erp/validators";
import { z } from "zod";

import { formatCurrency, formatDate, pluralize, todayDateKey } from "@/lib/utils";

/** Liberação e vencimento são dias da loja (a API grava o começo e o fim do dia aqui). */
const STORE_TIMEZONE = "America/Sao_Paulo";

/** O dia de um instante no fuso da loja: o vencimento às 23h59 não vira o dia seguinte. */
export function formatStoreDay(instant: string | null | undefined): string {
  if (!instant) {return "";}
  return new Date(instant).toLocaleDateString("pt-BR", {
    timeZone: STORE_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatPercent(value: number): string {
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

// ─── Resgate na venda ───────────────────────────────────────────────────

/** Total a pagar depois do cashback, nunca negativo. */
export function totalAfterCashback(total: number, cashback: unknown): number {
  return Math.max(roundMoney(total - (Number(cashback) || 0)), 0);
}

/** Por que o valor digitado não cabe nesta venda; `null` quando cabe. */
export function cashbackIssue(cashback: unknown, limit: unknown): string | null {
  const used = Number(cashback) || 0;
  const maximum = Number(limit) || 0;
  if (used <= maximum) {return null;}
  return maximum > 0
    ? `Esta venda aceita até ${formatCurrency(maximum)} de cashback`
    : "Esta venda não aceita cashback. Apague o valor para continuar";
}

// ─── Extrato ────────────────────────────────────────────────────────────

const MOVEMENT_LABELS: Record<CashbackStatementEntry["type"], string> = {
  EARNED: "Ganho na compra",
  REDEEMED: "Usado na compra",
  RESTORED: "Devolvido ao saldo",
  REVOKED: "Cancelado com a devolução",
};

export function movementLabel(type: CashbackStatementEntry["type"]): string {
  return MOVEMENT_LABELS[type];
}

/** Entrou (+) ou saiu (−) do saldo do cliente. */
export function signedAmount(entry: Pick<CashbackStatementEntry, "type" | "amount">): number {
  return entry.type === "EARNED" || entry.type === "RESTORED" ? entry.amount : -entry.amount;
}

/** O prazo do crédito: quando libera, até quando vale ou quanto venceu sem uso. */
export function creditDeadline(
  entry: Pick<CashbackStatementEntry, "type" | "creditLeft" | "availableAt" | "expiresAt">,
  now: Date = new Date()
): string {
  if (entry.type !== "EARNED" && entry.type !== "RESTORED") {return "";}
  const expires = formatStoreDay(entry.expiresAt);
  if (new Date(entry.expiresAt) < now) {
    return entry.creditLeft > 0
      ? `Venceu em ${expires} com ${formatCurrency(entry.creditLeft)} sem uso`
      : `Venceu em ${expires}`;
  }
  return new Date(entry.availableAt) > now
    ? `Libera em ${formatStoreDay(entry.availableAt)}, vale até ${expires}`
    : `Vale até ${expires}`;
}

// ─── Configurações ──────────────────────────────────────────────────────

/** "2,5" e "2.5" viram 2.5; qualquer outra coisa vira NaN e o campo recusa. */
export function parseDecimal(text: string): number {
  const value = text.trim().replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : Number.NaN;
}

const hasTwoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

interface NumberRule {
  min: number;
  max: number;
  empty: string;
  belowMin: string;
  aboveMax: string;
  integer?: boolean;
}

function numberIssue(text: string, rule: NumberRule): string | null {
  if (!text.trim()) {return rule.empty;}
  const value = parseDecimal(text);
  if (Number.isNaN(value)) {return "Digite só números";}
  if (rule.integer && !Number.isInteger(value)) {return "Informe um número inteiro de dias";}
  if (!rule.integer && !hasTwoDecimals(value)) {return "Use no máximo 2 casas decimais";}
  if (value < rule.min) {return rule.belowMin;}
  return value > rule.max ? rule.aboveMax : null;
}

const numberText = (rule: NumberRule) =>
  z.string().superRefine((text, ctx) => {
    const message = numberIssue(text, rule);
    if (message) {ctx.addIssue({ code: z.ZodIssueCode.custom, message });}
  });

const { percentage, releaseDays, validityDays, minPayableAmount, minPurchaseAmount, maxRedeemPercentage } =
  CASHBACK_LIMITS;

const redeemLimitRule: NumberRule = {
  ...maxRedeemPercentage,
  empty: "Informe o limite ou desmarque a opção",
  belowMin: "O limite precisa ser maior que zero",
  aboveMax: "O limite não pode passar de 100%",
};

export const cashbackSettingsSchema = z
  .object({
    isActive: z.boolean(),
    percentage: numberText({
      ...percentage,
      empty: "Informe a porcentagem do cashback",
      belowMin: "A porcentagem precisa ser maior que zero",
      aboveMax: "A porcentagem não pode passar de 100%",
    }),
    releaseDays: numberText({
      ...releaseDays,
      integer: true,
      empty: "Informe o prazo de devolução (0 libera na hora)",
      belowMin: "O prazo de devolução não pode ser negativo",
      aboveMax: `O prazo de devolução vai até ${releaseDays.max} dias`,
    }),
    validityDays: numberText({
      ...validityDays,
      integer: true,
      empty: "Informe por quantos dias o cashback vale",
      belowMin: "A validade é de pelo menos 1 dia",
      aboveMax: `A validade vai até ${validityDays.max} dias`,
    }),
    minPurchaseAmount: z.number().max(minPurchaseAmount.max, "Valor alto demais"),
    minPayableAmount: z
      .number()
      .min(minPayableAmount.min, "Informe um valor maior que zero: a venda nunca sai de graça")
      .max(minPayableAmount.max, "Valor alto demais"),
    limitRedeem: z.boolean(),
    maxRedeemPercentage: z.string(),
  })
  .superRefine((values, ctx) => {
    const message = values.limitRedeem ? numberIssue(values.maxRedeemPercentage, redeemLimitRule) : null;
    if (message) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["maxRedeemPercentage"], message });
    }
  });

export type CashbackSettingsValues = z.infer<typeof cashbackSettingsSchema>;

const toText = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));

export function toSettingsValues(settings: CashbackSettings): CashbackSettingsValues {
  return {
    isActive: settings.isActive,
    percentage: toText(settings.percentage),
    releaseDays: toText(settings.releaseDays),
    validityDays: toText(settings.validityDays),
    minPurchaseAmount: settings.minPurchaseAmount,
    minPayableAmount: settings.minPayableAmount,
    limitRedeem: settings.maxRedeemPercentage !== null,
    maxRedeemPercentage: toText(settings.maxRedeemPercentage),
  };
}

export function toSettingsPayload(values: CashbackSettingsValues): Omit<CashbackSettings, "configured"> {
  return {
    isActive: values.isActive,
    percentage: parseDecimal(values.percentage),
    releaseDays: parseDecimal(values.releaseDays),
    validityDays: parseDecimal(values.validityDays),
    minPurchaseAmount: values.minPurchaseAmount,
    minPayableAmount: values.minPayableAmount,
    maxRedeemPercentage: values.limitRedeem ? parseDecimal(values.maxRedeemPercentage) : null,
  };
}

const EXAMPLE_PURCHASE = 100;

/**
 * O exemplo ao lado do formulário, com a mesma conta da API. `null` enquanto
 * algum campo está inválido: exemplo errado é pior que nenhum.
 */
export function settingsExample(
  values: CashbackSettingsValues,
  today: string = todayDateKey()
): { earning: string; redemption: string } | null {
  if (!cashbackSettingsSchema.safeParse(values).success) {return null;}
  const rules = toSettingsPayload(values);
  const purchase = Math.max(EXAMPLE_PURCHASE, rules.minPurchaseAmount);
  const earned = calculateCashbackEarned(purchase, rules);
  const dates = cashbackDates(today, rules);
  const release =
    rules.releaseDays > 0 ? `liberado em ${formatDate(dates.availableOn)}` : "liberado na hora";
  return {
    earning: `Uma compra de ${formatCurrency(purchase)} feita hoje gera ${formatCurrency(earned)}, ${release} e válido até ${formatDate(dates.expiresOn)} (${pluralize(rules.validityDays, "dia")}).`,
    redemption:
      `Ao usar, o cliente paga pelo menos ${formatCurrency(rules.minPayableAmount)} nos produtos` +
      (rules.maxRedeemPercentage === null
        ? "."
        : `, e o cashback cobre até ${formatPercent(rules.maxRedeemPercentage)} da compra.`),
  };
}
