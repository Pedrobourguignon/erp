import type { CashbackBalanceRow } from "@erp/shared-types";
import { formatDocument } from "@erp/validators";
import Link from "next/link";

import type { ColumnDef } from "@/components/tables/data-table";
import { Money } from "@/components/ui/money";
import { formatStoreDay } from "@/lib/cashback";
import { maskPhone } from "@/lib/masks";
import { formatCurrency } from "@/lib/utils";

/** A tabela identifica a linha pelo `id`; aqui ele é o do cliente. */
export type BalanceTableRow = CashbackBalanceRow & { id: string };

/** No celular a linha vira cartão, sem o cabeçalho que dizia o que é cada valor. */
const MobileLabel = ({ children }: { children: string }) => (
  <span className="md:hidden">{children} </span>
);

const numeric = { className: "text-right", headerClassName: "text-right", nowrap: true } as const;

export const balanceColumns: ColumnDef<BalanceTableRow>[] = [
  {
    id: "name",
    role: "primary",
    maxCh: 32,
    header: "Cliente",
    accessor: (row) => row.customer.name,
    sortable: true,
    cell: (row) => (
      <Link href={`/cashback/${row.id}`} className="font-medium text-primary hover:underline">
        {row.customer.name}
      </Link>
    ),
  },
  {
    id: "document",
    role: "secondary",
    header: "Documento",
    accessor: (row) => (row.customer.document ? formatDocument(row.customer.document) : "—"),
    nowrap: true,
  },
  {
    id: "phone",
    role: "hidden-mobile",
    header: "Telefone",
    accessor: (row) => (row.customer.phone ? maskPhone(row.customer.phone) : "—"),
    nowrap: true,
  },
  {
    id: "pending",
    role: "meta",
    header: "A liberar",
    accessor: "pending",
    sortable: true,
    cell: (row) => (
      <>
        <MobileLabel>A liberar</MobileLabel>
        <Money value={row.pending} className="text-muted-foreground" />
      </>
    ),
    ...numeric,
  },
  {
    id: "nextExpirationAt",
    role: "meta",
    header: "Próximo vencimento",
    cell: (row) =>
      row.nextExpirationAt ? (
        <>
          <MobileLabel>Vence em</MobileLabel>
          {formatStoreDay(row.nextExpirationAt)} · {formatCurrency(row.nextExpirationAmount)}
        </>
      ) : (
        <span className="max-md:hidden">—</span>
      ),
    sortable: true,
    nowrap: true,
  },
  {
    id: "available",
    role: "value",
    header: "Disponível",
    accessor: "available",
    sortable: true,
    cell: (row) => <Money value={row.available} className="font-semibold" />,
    ...numeric,
  },
];
