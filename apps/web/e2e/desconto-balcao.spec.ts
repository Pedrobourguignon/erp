import type { Page } from "@playwright/test";

import { test, expect, createCustomer, ensureOpenCashSession } from "./fixtures";
import { createScanProduct, scan } from "./scan-helpers";

/**
 * Desconto em R$ ou em % no balcão. O percentual é conversão de tela: o que a
 * prova é o pedido gravado (desconto da linha, desconto geral e total), não o
 * texto do resumo.
 */

const row = (page: Page) => page.locator("table tbody tr").first();

test.describe("desconto no balcão", () => {
  test.beforeEach(async ({ appPage, apiClient }) => {
    await ensureOpenCashSession(apiClient);
    await appPage.setViewportSize({ width: 1440, height: 950 });
  });

  test("DC-01: desconto em % da linha e geral é calculado na hora e gravado em reais", async ({
    appPage,
    apiClient,
  }) => {
    const product = await createScanProduct(apiClient); // R$ 30,00
    const customer = await createCustomer(apiClient);

    await appPage.goto("/vendas/balcao");
    await appPage.getByRole("heading", { name: "Venda no Balcão" }).click();
    await scan(appPage, product.ean!);
    await expect(row(appPage)).toContainText(product.name);

    await appPage.locator("input[name='items.0.quantity']").fill("4"); // 120,00
    await row(appPage).getByRole("button", { name: "Desconto em percentual" }).click();
    await row(appPage).locator("input[inputmode='decimal']").fill("10");
    await expect(row(appPage).getByText("= R$ 12,00")).toBeVisible();
    await expect(row(appPage)).toContainText("108,00");

    // Mudar a quantidade refaz o desconto sozinho: 10% de 150 = 15.
    await appPage.locator("input[name='items.0.quantity']").fill("5");
    await expect(row(appPage).getByText("= R$ 15,00")).toBeVisible();
    await expect(row(appPage)).toContainText("135,00");

    // Geral: 10% do subtotal (135,00) = 13,50.
    await appPage.getByRole("button", { name: "Desconto em percentual" }).last().click();
    await appPage.getByLabel("Desconto Geral").fill("10");
    await expect(appPage.getByText("= R$ 13,50")).toBeVisible();
    await expect(appPage.getByText("121,50").first()).toBeVisible();

    await appPage.getByRole("button", { name: "Buscar cliente por nome ou documento..." }).click();
    await appPage.getByPlaceholder("Buscar...").fill(customer.name);
    await appPage.getByRole("button", { name: new RegExp(customer.name) }).last().click();
    await appPage.getByRole("button", { name: "Adicionar pagamento" }).click();
    await appPage.getByRole("combobox").filter({ hasText: "Selecione..." }).first().click();
    await appPage.getByRole("option", { name: "Dinheiro · dinheiro" }).click();
    await appPage.getByRole("button", { name: /Finalizar Venda/ }).click();
    await appPage.waitForURL(/\/vendas\/pedidos\/([^/]+)$/);

    const id = appPage.url().split("/").pop()!;
    const detail = await apiClient.get(`/orders/${id}`);
    const order = (detail.body as {
      data: { discount: string; totalAmount: string; items: { discount: string }[] };
    }).data;
    expect(Number(order.items[0].discount)).toBe(15);
    expect(Number(order.discount)).toBe(13.5);
    expect(Number(order.totalAmount)).toBe(121.5);
  });

  test("DC-02: em R$ mostra o percentual equivalente e o % fica limitado a 100", async ({
    appPage,
    apiClient,
  }) => {
    const product = await createScanProduct(apiClient); // R$ 30,00
    await appPage.goto("/vendas/balcao");
    await appPage.getByRole("heading", { name: "Venda no Balcão" }).click();
    await scan(appPage, product.ean!);

    await expect(row(appPage)).toContainText(product.name);
    await appPage.getByLabel("Desconto Geral").pressSequentially("300"); // R$ 3,00 de 30,00
    await expect(appPage.getByText("= 10%")).toBeVisible();

    await appPage.getByRole("button", { name: "Desconto em percentual" }).last().click();
    await appPage.getByLabel("Desconto Geral").fill("250");
    await expect(appPage.getByLabel("Desconto Geral")).toHaveValue("100");
    await expect(appPage.getByText("= R$ 30,00")).toBeVisible();
  });
});
