import { test, expect, ensureWarehouse, makeEan13, productAvailable, stamp } from "./fixtures";
import { scan } from "./scan-helpers";

/**
 * Motivo "Ajuste" nas entradas e saídas manuais: o acerto de estoque que não
 * é compra, venda, devolução nem perda. O efeito se confere no saldo e na
 * lista de movimentações, não no toast.
 */
test.describe("motivo Ajuste nas movimentações", () => {
  test.beforeEach(async ({ appPage }) => {
    await appPage.setViewportSize({ width: 1440, height: 950 });
  });

  test("MA-01: entrada e saída com motivo Ajuste mexem no saldo e aparecem como Ajuste", async ({
    appPage,
    apiClient,
  }) => {
    const suffix = stamp();
    const sku = `E2E-AJU-${suffix}`;
    const created = await apiClient.post("/products", {
      name: `E2E Ajuste ${suffix}`,
      sku,
      ean: makeEan13(),
      status: "ACTIVE",
      costPrice: 10,
      salePrice: 20,
      // Válidos: a empresa com o Fiscal exige os dois, e não são o assunto.
      ncm: "61091000",
      cfop: "5102",
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const product = (created.body as { data: { id: string; name: string } }).data;
    const warehouse = await ensureWarehouse(apiClient);
    const before = await productAvailable(apiClient, product.id);

    const move = async (kind: "Entrada" | "Saída", quantity: number) => {
      await appPage.getByRole("button", { name: "Nova movimentação" }).click();
      const dialog = appPage.getByRole("dialog", { name: "Nova movimentação" });
      await dialog.getByRole("button", { name: kind, exact: true }).click();
      await scan(appPage, sku);
      await expect(dialog.getByText(product.name)).toBeVisible();
      await dialog.getByRole("combobox").filter({ hasText: "Selecione o depósito" }).click();
      await appPage.getByRole("option", { name: warehouse.name }).click();
      await dialog.locator("input[name='quantity']").fill(String(quantity));
      await dialog.getByRole("combobox").filter({ hasText: "Motivo" }).click();
      await appPage.getByRole("option", { name: "Ajuste", exact: true }).click();
      await dialog.getByRole("button", { name: "Registrar" }).click();
      await expect(dialog).toBeHidden();
    };

    try {
      await appPage.goto("/estoque/movimentacoes");

      await move("Entrada", 5);
      expect(await productAvailable(apiClient, product.id)).toBe(before + 5);

      await move("Saída", 2);
      expect(await productAvailable(apiClient, product.id)).toBe(before + 3);

      // Gravado com o motivo ADJUSTMENT, que a lista mostra como "Ajuste".
      const list = await apiClient.get(`/inventory/movements?productId=${product.id}`);
      const rows = (list.body as { data: { reason: string; type: string }[] }).data;
      expect(rows.map((r) => `${r.type}:${r.reason}`).sort()).toEqual(["ENTRY:ADJUSTMENT", "EXIT:ADJUSTMENT"]);
      const rowsOnScreen = appPage.getByRole("row").filter({ hasText: product.name });
      await expect(rowsOnScreen.filter({ hasText: "Ajuste" })).toHaveCount(2);
    } finally {
      await apiClient.delete(`/products/${product.id}`);
    }
  });
});
