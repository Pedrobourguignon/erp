import type { SaleReceipt, SaleReceiptCashback } from "@erp/shared-types";
import React from "react";

import { formatStoreDay } from "@/lib/cashback";
import { installmentsLabel } from "@/lib/receipt-format";
import { formatCurrency, formatDateTime } from "@/lib/utils";

import { ReceiptDivider, ReceiptLine } from "./receipt-parts";

export function SaleReceiptBody({ receipt }: { receipt: SaleReceipt }) {
  return (
    <>
      <p>Data: {formatDateTime(receipt.soldAt)}</p>
      {receipt.seller ? <p className="wrap-break-word">Vendedor: {receipt.seller}</p> : null}
      {receipt.cashRegister ? <p className="wrap-break-word">Caixa: {receipt.cashRegister}</p> : null}

      {receipt.items.length > 0 ? (
        <>
          <ReceiptDivider />
          <ul className="space-y-1">
            {receipt.items.map((item, index) => (
              <li key={`${item.sku}-${index}`}>
                {/* An unbroken 255-char name must wrap, not run off the paper. */}
                <p className="break-all">{item.name}</p>
                <ReceiptLine
                  label={`${item.quantity} x ${formatCurrency(item.unitPrice)}`}
                  value={formatCurrency(item.total)}
                />
                {item.discount > 0 ? (
                  <ReceiptLine label="Desconto do item" value={`-${formatCurrency(item.discount)}`} />
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <ReceiptDivider />
      <ReceiptLine label="Subtotal" value={formatCurrency(receipt.subtotal)} />
      {receipt.discount > 0 ? (
        <ReceiptLine label="Desconto" value={`-${formatCurrency(receipt.discount)}`} />
      ) : null}
      {receipt.cashback && receipt.cashback.redeemed > 0 ? (
        <ReceiptLine label="Cashback usado" value={`-${formatCurrency(receipt.cashback.redeemed)}`} />
      ) : null}
      {receipt.shippingCost > 0 ? (
        <ReceiptLine label="Frete" value={formatCurrency(receipt.shippingCost)} />
      ) : null}
      <ReceiptLine label="TOTAL" value={formatCurrency(receipt.total)} strong className="text-[1.15em]" />

      {receipt.payments.length > 0 ? (
        <>
          <ReceiptDivider />
          <p className="font-bold">Pagamento</p>
          {receipt.payments.map((payment, index) => {
            const installments = installmentsLabel(payment.installmentValues);
            return (
              <div key={`${payment.method}-${index}`}>
                <ReceiptLine label={payment.method} value={formatCurrency(payment.amount)} />
                {installments ? <p className="pl-2">{installments}</p> : null}
                {payment.tendered !== null ? (
                  <ReceiptLine className="pl-2" label="Recebido" value={formatCurrency(payment.tendered)} />
                ) : null}
                {payment.change !== null ? (
                  <ReceiptLine className="pl-2" label="Troco" value={formatCurrency(payment.change)} />
                ) : null}
              </div>
            );
          })}
        </>
      ) : null}

      {receipt.cashback ? <EarnedCashback cashback={receipt.cashback} /> : null}
    </>
  );
}

/** O motivo para voltar à loja: quanto ganhou, a partir de quando e até quando. */
function EarnedCashback({ cashback }: { cashback: SaleReceiptCashback }) {
  if (cashback.earned <= 0) {return null;}
  return (
    <>
      <ReceiptDivider />
      <ReceiptLine label="Você ganhou de cashback" value={formatCurrency(cashback.earned)} strong />
      <p>
        Use de {formatStoreDay(cashback.availableAt)} até {formatStoreDay(cashback.expiresAt)} na próxima compra.
      </p>
    </>
  );
}
