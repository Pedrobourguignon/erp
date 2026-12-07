import { describe, expect, it } from "vitest";

import { REASONS_BY_TYPE } from "./movement-reasons";

/**
 * Entrada e saída manuais precisam de um motivo "Ajuste": acerto de estoque
 * que não é compra, venda, devolução nem perda. O motivo ADJUSTMENT já existia
 * (banco, API, filtro da lista), só não aparecia no select.
 */
describe("REASONS_BY_TYPE", () => {
  it.each(["ENTRY", "EXIT"] as const)("offers Ajuste on %s", (type) => {
    expect(REASONS_BY_TYPE[type]).toContainEqual({ value: "ADJUSTMENT", label: "Ajuste" });
  });

  it("keeps the reasons that already existed", () => {
    expect(REASONS_BY_TYPE.ENTRY.map((r) => r.value)).toEqual(
      expect.arrayContaining(["PURCHASE", "RETURN_CUSTOMER", "PRODUCTION", "INITIAL"]),
    );
    expect(REASONS_BY_TYPE.EXIT.map((r) => r.value)).toEqual(
      expect.arrayContaining(["SALE", "RETURN_SUPPLIER", "DAMAGE", "THEFT"]),
    );
  });
});
