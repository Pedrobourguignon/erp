import type { Page } from "@playwright/test";

import {
  test,
  expect,
  createCustomer,
  ensureOpenCashSession,
  ensureWarehouse,
  stamp,
  type ApiClient,
} from "./fixtures";

/**
 * Jornada do cashback: comprar, ver o saldo, usar numa nova compra e estornar.
 * O módulo é contratado pelo terminal (`npm run tenant:modules`), então a
 * empresa do teste precisa tê-lo; sem ele, só a última prova roda.
 *
 * Prazo de devolução 0: o crédito sai liberado, sem mexer em datas no banco.
 */

const RULES = {
  isActive: true,
  percentage: 10,
  releaseDays: 0,
  validityDays: 30,
  minPurchaseAmount: 0,
  minPayableAmount: 50,
  maxRedeemPercentage: null,
};

type Body<T> = { data: T };

async function hasModule(client: ApiClient): Promise<boolean> {
  const tenant = await client.get("/tenants/current");
  return ((tenant.body as Body<{ modules?: string[] }>).data.modules ?? []).includes("cashback");
}

async function createProduct(client: ApiClient): Promise<{ id: string; name: string; sku: string }> {
  const suffix = stamp();
  const created = await client.post("/products", {
    name: `E2E Cashback ${suffix}`,
    sku: `E2E-CB-${suffix}`,
    status: "ACTIVE",
    costPrice: 10,
    salePrice: 100,
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const product = (created.body as Body<{ id: string; name: string; sku: string }>).data;
  const warehouse = await ensureWarehouse(client);
  const stocked = await client.post("/inventory/adjustment", {
    productId: product.id,
    warehouseId: warehouse.id,
    countedQuantity: 20,
    reason: "INITIAL",
  });
  expect(stocked.status, JSON.stringify(stocked.body)).toBeLessThan(300);
  return product;
}

async function balanceOf(client: ApiClient, customerId: string): Promise<number> {
  const summary = await client.get(`/cashback/customers/${customerId}`);
  expect(summary.status, JSON.stringify(summary.body)).toBe(200);
  return Number((summary.body as Body<{ available: number }>).data.available);
}

/** Abre o balcão com o cliente e uma unidade do produto (R$ 100,00). */
async function startSale(page: Page, customer: string, sku: string) {
  await page.goto("/vendas/balcao");
  await page.getByRole("button", { name: "Buscar cliente por nome ou documento..." }).click();
  await page.getByPlaceholder("Buscar...").fill(customer);
  await page.getByRole("button", { name: new RegExp(customer) }).last().click();
  await page.locator("button", { hasText: /Buscar produto/ }).first().click();
  await page.getByPlaceholder("Buscar...").fill(sku);
  await page.getByRole("button", { name: new RegExp(sku) }).last().click();
}

async function finishInCash(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Adicionar pagamento" }).click();
  await page.getByRole("combobox").filter({ hasText: "Selecione..." }).first().click();
  await page.getByRole("option", { name: "Dinheiro · dinheiro" }).click();
  await page.getByRole("button", { name: /Finalizar Venda/ }).click();
  await page.waitForURL(/\/vendas\/pedidos\/c[^/]+$/);
  return page.url().split("/").pop()!;
}

test.describe("cashback", () => {
  test("CB-01: compra gera saldo, o saldo abate a próxima venda e o estorno devolve", async ({
    appPage,
    apiClient,
  }) => {
    test.skip(!(await hasModule(apiClient)), "empresa sem o módulo Cashback");
    const before = (await apiClient.get("/cashback/settings")).body as Body<Record<string, unknown>>;
    expect((await apiClient.put("/cashback/settings", RULES)).status).toBe(200);
    try {
      await ensureOpenCashSession(apiClient);
      const product = await createProduct(apiClient);
      const customer = await createCustomer(apiClient);

      await startSale(appPage, customer.name, product.sku);
      await finishInCash(appPage);

      // Outra tela: a lista de saldos.
      await appPage.goto("/cashback");
      await appPage.getByPlaceholder(/Buscar por nome/).fill(customer.name);
      const row = appPage.locator("tbody tr");
      await expect(row).toHaveCount(1);
      await expect(row).toContainText("10,00");

      // Compra de 100 com 10 de saldo: paga 90. Acima do saldo, não passa.
      await startSale(appPage, customer.name, product.sku);
      const card = appPage.getByTestId("cashback-redeem-card");
      const amount = card.getByLabel("Usar cashback");
      await amount.pressSequentially("1001");
      await expect(card.getByText(/O cliente tem|aceita até/).first()).toBeVisible();
      await card.getByRole("button", { name: /Usar R/ }).click();
      const orderId = await finishInCash(appPage);

      const order = ((await apiClient.get(`/orders/${orderId}`)).body as Body<{
        totalAmount: string;
        cashbackRedeemed: string;
      }>).data;
      expect(Number(order.cashbackRedeemed)).toBe(10);
      expect(Number(order.totalAmount)).toBe(90);
      // Usou os 10 e ganhou 10% dos 90 que pagou.
      expect(await balanceOf(apiClient, customer.id)).toBe(9);

      // Estornar devolve o usado e tira o ganho desta venda.
      await appPage.getByRole("button", { name: "Estornar Venda" }).click();
      const dialog = appPage.getByRole("dialog");
      await dialog.getByLabel("Motivo do estorno").fill("cliente desistiu");
      await dialog.getByRole("button", { name: "Estornar Venda" }).click();
      await expect(dialog).toBeHidden();
      await expect.poll(() => balanceOf(apiClient, customer.id)).toBe(10);

      await appPage.goto(`/cashback/${customer.id}`);
      await expect(appPage.getByTestId("cashback-available")).toContainText("10,00");
      await expect(appPage.getByRole("cell", { name: "Devolvido ao saldo" })).toBeVisible();
    } finally {
      const { configured, ...previous } = before.data;
      await apiClient.put(
        "/cashback/settings",
        configured
          ? Object.fromEntries(Object.keys(RULES).map((key) => [key, previous[key]]))
          : { ...RULES, isActive: false }
      );
    }
  });

  test("CB-03: o cashback usado pode ser removido antes de concluir", async ({ appPage, apiClient }) => {
    test.skip(!(await hasModule(apiClient)), "empresa sem o módulo Cashback");
    const before = (await apiClient.get("/cashback/settings")).body as Body<Record<string, unknown>>;
    expect((await apiClient.put("/cashback/settings", RULES)).status).toBe(200);
    try {
      await ensureOpenCashSession(apiClient);
      const product = await createProduct(apiClient);
      const customer = await createCustomer(apiClient);
      await startSale(appPage, customer.name, product.sku);
      await finishInCash(appPage);

      await startSale(appPage, customer.name, product.sku);
      const card = appPage.getByTestId("cashback-redeem-card");
      // Pelo campo: usar e remover.
      await card.getByRole("button", { name: /Usar R/ }).click();
      await card.getByRole("button", { name: "Remover cashback" }).click();
      await expect(appPage.getByText("Cashback usado")).toHaveCount(0);
      // Pelo resumo.
      await card.getByRole("button", { name: /Usar R/ }).click();
      await expect(appPage.getByText("Cashback usado")).toBeVisible();
      await appPage.getByRole("button", { name: "Remover o cashback usado" }).click();
      await expect(appPage.getByText("Cashback usado")).toHaveCount(0);
      const orderId = await finishInCash(appPage);

      const order = ((await apiClient.get(`/orders/${orderId}`)).body as Body<{
        totalAmount: string;
        cashbackRedeemed: string;
      }>).data;
      expect(Number(order.cashbackRedeemed)).toBe(0);
      expect(Number(order.totalAmount)).toBe(100);
      // O saldo ficou intacto e a venda ainda gerou os 10% dela.
      expect(await balanceOf(apiClient, customer.id)).toBe(20);
    } finally {
      const { configured, ...previous } = before.data;
      await apiClient.put(
        "/cashback/settings",
        configured
          ? Object.fromEntries(Object.keys(RULES).map((key) => [key, previous[key]]))
          : { ...RULES, isActive: false }
      );
    }
  });

  test("CB-02: empresa sem o módulo não vê menu, campo nem tela", async ({ page, session, baseURL }) => {
    const calls: string[] = [];
    page.on("request", (r) => {
      if (/\/api\/v1\/cashback/.test(r.url())) {calls.push(r.url());}
    });
    await page.route("**/api/v1/tenants/current", async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      await route.fulfill({ response, json: { ...body, data: { ...body.data, modules: [] } } });
    });
    await page.goto(`${baseURL}/login`, { waitUntil: "domcontentloaded" });
    await page.evaluate(
      ([access, refresh]) => {
        localStorage.setItem("erp_token", access);
        localStorage.setItem("erp_refresh_token", refresh);
      },
      [session.accessToken, session.refreshToken]
    );

    await page.goto("/vendas/balcao");
    await expect(page.getByRole("heading", { name: "Venda no Balcão" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Cashback/ })).toHaveCount(0);
    for (const url of ["/cashback", "/cashback/configuracoes"]) {
      await page.goto(url);
      await expect(page.getByText("Página não encontrada")).toBeVisible();
    }
    expect(calls).toEqual([]);
  });
});
