import { isInternalBarcode } from "@erp/validators";

import { test, expect, makeEan13, stamp, type ApiClient } from "./fixtures";

/**
 * Código de barras interno: o produto que veio sem código de fábrica ganha um
 * EAN-13 da faixa 20, e o leitor do balcão passa a encontrá-lo por ele.
 */

async function createProduct(client: ApiClient, sku: string, body: Record<string, unknown> = {}) {
  const res = await client.post("/products", {
    name: `E2E Código interno ${sku}`,
    sku,
    status: "ACTIVE",
    costPrice: 10,
    salePrice: 20,
    ...body,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return (res.body as { data: { id: string; sku: string } }).data;
}

async function eanOf(client: ApiClient, id: string): Promise<string | null> {
  return ((await client.get(`/products/${id}`)).body as { data: { ean: string | null } }).data.ean;
}

test.describe("Código de barras interno", () => {
  test("CI-01: gerar no cadastro grava um código da loja, e o leitor acha o produto por ele", async ({ appPage, apiClient }) => {
    const product = await createProduct(apiClient, `E2E-CI-${stamp()}`);

    await appPage.goto(`/estoque/produtos/${product.id}/edit`);
    await appPage.getByRole("button", { name: "Fiscal" }).click();
    await appPage.getByRole("button", { name: "Gerar código de barras" }).click();
    const field = appPage.getByLabel("EAN / GTIN");
    await expect(field).toHaveValue(/^20\d{11}$/);
    const code = await field.inputValue();
    await expect(appPage.getByText(/Código interno da loja/)).toBeVisible();
    await appPage.getByRole("button", { name: "Salvar Alterações" }).click();

    await expect.poll(() => eanOf(apiClient, product.id)).toBe(code);
    const read = (await apiClient.get(`/products/lookup?code=${code}`)).body as {
      data: { kind: string; item?: { productId: string } };
    };
    expect(read.data).toMatchObject({ kind: "MATCH", item: { productId: product.id } });
  });

  test("CI-02: em massa, só quem não tem código ganha um; o código de fábrica fica como estava", async ({ appPage, apiClient }) => {
    const batch = `E2E-CIM-${stamp()}`;
    const factoryEan = makeEan13();
    const without = await createProduct(apiClient, `${batch}-A`);
    const withCode = await createProduct(apiClient, `${batch}-B`, { ean: factoryEan });

    await appPage.goto("/estoque/produtos");
    await appPage.getByPlaceholder("Buscar por nome ou SKU...").fill(batch);
    for (const sku of [without.sku, withCode.sku]) {
      await appPage.getByRole("row", { name: new RegExp(sku) }).getByRole("checkbox").check();
    }
    await appPage.getByRole("button", { name: "Gerar código de barras" }).click();
    await expect(appPage.getByText("1 código de barras gerado. 1 já tinha código e ficou como estava.")).toBeVisible();

    const generated = await eanOf(apiClient, without.id);
    expect(isInternalBarcode(generated)).toBe(true);
    expect(await eanOf(apiClient, withCode.id)).toBe(factoryEan);
  });
});
