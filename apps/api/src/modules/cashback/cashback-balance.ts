import { subtractMoney, sumMoney, toMoney, type MoneyLike } from '../../common/utils/money.util';

/** As contas de saldo, sem banco: um crédito vale `amount - redeemed` entre as datas. */

export interface CreditLike {
  amount: MoneyLike;
  redeemed: MoneyLike;
  availableAt: Date;
  expiresAt: Date;
}

/** O que sobra do crédito. Uma devolução pode tirar mais do que sobrou: aí é zero. */
export function creditLeft(credit: Pick<CreditLike, 'amount' | 'redeemed'>): number {
  return Math.max(subtractMoney(credit.amount, credit.redeemed), 0);
}

export interface CashbackBalance {
  available: number;
  /** Ainda no prazo de devolução. */
  pending: number;
  nextExpirationAt: Date | null;
  nextExpirationAmount: number;
  nextReleaseAt: Date | null;
}

export function summarizeCredits(credits: CreditLike[], now: Date): CashbackBalance {
  const live = credits.filter((credit) => credit.expiresAt >= now && creditLeft(credit) > 0);
  const usable = live.filter((credit) => credit.availableAt <= now);
  const waiting = live.filter((credit) => credit.availableAt > now);
  const earliest = (dates: Date[]) =>
    dates.length ? new Date(Math.min(...dates.map((date) => date.getTime()))) : null;

  const nextExpirationAt = earliest(usable.map((credit) => credit.expiresAt));
  return {
    available: sumMoney(usable.map(creditLeft)),
    pending: sumMoney(waiting.map(creditLeft)),
    nextExpirationAt,
    nextExpirationAmount: toMoney(
      sumMoney(
        usable
          .filter((credit) => credit.expiresAt.getTime() === nextExpirationAt?.getTime())
          .map(creditLeft),
      ),
    ),
    nextReleaseAt: earliest(waiting.map((credit) => credit.availableAt)),
  };
}
