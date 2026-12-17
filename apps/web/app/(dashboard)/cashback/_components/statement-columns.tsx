import type { CashbackStatementEntry } from "@erp/shared-types";
import Link from "next/link";

import type { ColumnDef } from "@/components/tables/data-table";
import { creditDeadline, movementLabel, signedAmount } from "@/lib/cashback";
import { cn, formatCurrency, formatDateTime } from "@/lib/utils";

function signed(entry: CashbackStatementEntry): string {
  const amount = signedAmount(entry);
  return `${amount < 0 ? "−" : "+"} ${formatCurrency(Math.abs(amount))}`;
}

/** Sem `orders:read` o pedido aparece como texto: o link só levaria a um aviso. */
export function statementColumns(canOpenOrder: boolean): ColumnDef<CashbackStatementEntry>[] {
  return [
    {
      id: "type",
      role: "primary",
      header: "Movimento",
      accessor: (entry) => movementLabel(entry.type),
    },
    {
      id: "createdAt",
      role: "secondary",
      header: "Data",
      accessor: (entry) => formatDateTime(entry.createdAt),
      nowrap: true,
    },
    {
      id: "order",
      role: "meta",
      header: "Pedido",
      accessor: "orderNumber",
      cell: (entry) =>
        canOpenOrder ? (
          <Link href={`/vendas/pedidos/${entry.orderId}`} className="text-primary hover:underline">
            {entry.orderNumber}
          </Link>
        ) : (
          entry.orderNumber
        ),
      nowrap: true,
    },
    {
      id: "deadline",
      role: "meta",
      maxCh: 48,
      header: "Prazo",
      accessor: (entry) => creditDeadline(entry) || "—",
    },
    {
      id: "amount",
      role: "value",
      header: "Valor",
      accessor: signed,
      cell: (entry) => (
        <span
          className={cn(
            "whitespace-nowrap font-medium tabular-nums",
            signedAmount(entry) < 0 ? "text-destructive" : "text-emerald-700 dark:text-emerald-400"
          )}
        >
          {signed(entry)}
        </span>
      ),
      className: "text-right",
      headerClassName: "text-right",
      nowrap: true,
    },
  ];
}
