import { expect as pwExpect } from "@playwright/test";

import {
  test,
  expect,
  api,
  createCustomer,
  ensureOpenCashSession,
  ensureSellableProduct,
  login,
  stamp,
  waitFor,
  API_URL,
  type ApiClient,
} from "./fixtures";

/**
 * Vários usuários e o registro do que cada um fez.
 *
 * A prova é o que a outra ponta enxerga: o histórico lido pelo dono mostra o
 * nome de quem vendeu (não o do dono), o vendedor não lê o histórico, e quem é
 * desativado perde o acesso na hora.
 */

type Json<T> = { data: T };
type AuditRow = { description: string | null; user: { id: string; name: string } | null; entity: string };

async function sellerRoleId(client: ApiClient): Promise<string> {
  const roles = await client.get("/users/roles");
  const found = (roles.body as Json<{ id: string; name: string }[]>).data.find((r) => r.name === "seller");
  expect(found, "papel seller não existe").toBeTruthy();
  return found!.id;
}

test.describe("equipe e atividades", () => {
  test("EQ-01: a venda aparece no histórico com o nome de quem vendeu, e só o dono lê o histórico", async ({
    appPage,
    apiClient,
    request,
  }) => {
    const { sessionId } = await ensureOpenCashSession(apiClient);
    const product = await ensureSellableProduct(apiClient);
    const customer = await createCustomer(apiClient);
    const methods = await apiClient.get("/payment-methods?limit=50");
    const cash = (methods.body as Json<{ id: string; type: string }[]>).data.find((m) => m.type === "CASH")!;

    const seller = await login(request, "seller");
    const sellerApi = api(request, seller.accessToken);
    const created = await sellerApi.post("/orders", {
      customerId: customer.id,
      origin: "BALCAO",
      cashRegisterSessionId: sessionId,
      discount: 10,
      items: [{ productId: product.id, quantity: 1, unitPrice: 100 }],
      payments: [{ paymentMethodId: cash.id, amount: 90 }],
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const order = (created.body as Json<{ id: string; orderNumber: string }>).data;

    // O dono lê o histórico filtrando pela pessoa (id, nunca nome).
    const log = await waitFor(
      async () =>
        (await apiClient.get(`/audit?userId=${seller.user.id}&entity=Order&entityId=${order.id}`)).body as Json<AuditRow[]>,
      (b) => b.data.length > 0,
      { label: "registro da venda no histórico" }
    );
    expect(log.data[0].user?.name).toBe(seller.user.name);
    expect(log.data[0].description).toContain(order.orderNumber);
    expect(log.data[0].description).toContain("desconto");

    // O vendedor não tem audit:read.
    expect((await sellerApi.get("/audit")).status).toBe(403);

    // O login do vendedor também ficou registrado.
    const logins = await apiClient.get(`/audit?userId=${seller.user.id}&action=LOGIN`);
    expect((logins.body as Json<AuditRow[]>).data.length).toBeGreaterThan(0);

    // Na tela de Configurações → Atividades.
    await appPage.setViewportSize({ width: 1440, height: 950 });
    await appPage.goto("/configuracoes");
    await appPage.getByRole("button", { name: "Atividades" }).click();
    await pwExpect(appPage.getByText(new RegExp(order.orderNumber)).locator("visible=true").first()).toBeVisible();
    await pwExpect(appPage.getByText(seller.user.name).locator("visible=true").first()).toBeVisible();

    // Na tela do pedido.
    await appPage.goto(`/vendas/pedidos/${order.id}`);
    await appPage.getByRole("button", { name: /Histórico/ }).click();
    await pwExpect(appPage.getByText("Quem fez o quê")).toBeVisible();
    await pwExpect(appPage.getByText(seller.user.name).first()).toBeVisible();
  });

  test("EQ-02: ninguém desativa a si mesmo e o papel tem que existir na empresa", async ({
    apiClient,
    session,
  }) => {
    const self = await apiClient.patch(`/users/${session.user.id}`, { status: "INACTIVE" });
    expect(self.status).toBe(400);

    const fake = await apiClient.post("/users", {
      name: `E2E ${stamp()}`,
      email: `e2e-${stamp()}@exemplo.com`,
      password: "Teste@12345",
      roleId: "papel-de-outra-empresa",
    });
    expect(fake.status).toBe(400);
  });

  test("EQ-03: desativar um usuário corta o acesso dele na hora e fica registrado quem desativou", async ({
    apiClient,
    request,
    session,
  }) => {
    const email = `e2e-${stamp()}@exemplo.com`;
    const created = await apiClient.post("/users", {
      name: `Operador ${stamp()}`,
      email,
      password: "Teste@12345",
      roleId: await sellerRoleId(apiClient),
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const user = (created.body as Json<{ id: string; name: string }>).data;

    const loginResponse = await request.post(`${API_URL}/auth/login`, { data: { email, password: "Teste@12345" } });
    expect(loginResponse.ok()).toBeTruthy();
    const token = (await loginResponse.json()).data.accessToken as string;
    expect((await api(request, token).get("/users/me")).status).toBe(200);

    const off = await apiClient.patch(`/users/${user.id}`, { status: "INACTIVE" });
    expect(off.status, JSON.stringify(off.body)).toBe(200);

    expect((await api(request, token).get("/users/me")).status).toBe(401);

    const log = await waitFor(
      async () => (await apiClient.get(`/audit?entity=User&entityId=${user.id}&action=UPDATE`)).body as Json<AuditRow[]>,
      (b) => b.data.length > 0,
      { label: "registro da desativação" }
    );
    expect(log.data[0].user?.name).toBe(session.user.name);
    expect(log.data[0].description).toContain("desativou");

    // Não deixa o operador de teste na lista de equipe.
    expect((await apiClient.delete(`/users/${user.id}`)).status).toBe(204);
  });
});
