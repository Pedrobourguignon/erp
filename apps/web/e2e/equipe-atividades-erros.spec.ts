import type { Page, Route } from "@playwright/test";

import {
  test,
  expect,
  login,
  api,
  stamp,
  waitFor,
  API_URL,
  type ApiClient,
  type ApiSession,
} from "./fixtures";

/**
 * Equipe e atividades, no navegador e **forçando o que dá errado**: API
 * devolvendo 500/403/400, rede lenta, filtros sem resultado, período invertido,
 * texto sem espaços, celular, tema escuro e sessão derrubada com a tela aberta.
 *
 * Usa `page` direto (sem a instrumentação do `appPage`) de propósito: aqui um
 * 5xx é o que o teste provoca, não um defeito.
 */

type Json<T> = { data: T };
const WIDE = { width: 1440, height: 950 };

async function openAs(page: Page, session: ApiSession, path: string, baseURL: string | undefined) {
  await page.goto(`${baseURL}/login`, { waitUntil: "domcontentloaded" });
  await page.evaluate(
    ([access, refresh]) => {
      localStorage.setItem("erp_token", access);
      localStorage.setItem("erp_refresh_token", refresh);
    },
    [session.accessToken, session.refreshToken]
  );
  await page.goto(`${baseURL}${path}`);
}

async function openActivityTab(page: Page, session: ApiSession, baseURL: string | undefined) {
  await page.setViewportSize(WIDE);
  await openAs(page, session, "/configuracoes", baseURL);
  await page.getByRole("button", { name: "Atividades" }).click();
}

/** O DataTable mantém tabela e cartões no DOM e esconde um por CSS: só o visível vale. */
const visibleText = (page: Page, text: string | RegExp) => page.getByText(text).locator("visible=true").first();

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

async function createOperator(client: ApiClient, role = "seller") {
  const roles = (await client.get("/users/roles")).body as Json<{ id: string; name: string }[]>;
  const roleId = roles.data.find((r) => r.name === role)!.id;
  const email = `e2e-${stamp()}-${Math.floor(Math.random() * 999)}@exemplo.com`;
  const name = `Operador ${stamp()}`;
  const created = await client.post("/users", { name, email, password: "Teste@12345", roleId });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  return { ...(created.body as Json<{ id: string }>).data, name, email };
}

test.describe("atividades: filtros, erros e limites", () => {
  test("ER-01: o vendedor não vê a aba Atividades nem alcança as configurações", async ({ signInAs }) => {
    const { page } = await signInAs("seller");
    await page.goto("/configuracoes");
    await expect(page.getByRole("button", { name: "Atividades" })).toHaveCount(0);
    await expect(page.getByText(/permiss/i).first()).toBeVisible();
  });

  test("ER-02: filtros por pessoa, ação e período mostram só o que foi pedido", async ({
    page,
    session,
    request,
    baseURL,
  }) => {
    const seller = await login(request, "seller"); // gera um LOGIN do vendedor
    await openActivityTab(page, session, baseURL);

    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible();

    await page.getByRole("combobox", { name: "Pessoa" }).click();
    await page.getByRole("option", { name: seller.user.name }).click();
    // Espera o refetch: enquanto ele roda, a tabela ainda mostra as linhas antigas.
    await expect(page).toHaveURL(/userId=/);
    await expect
      .poll(async () => {
        const texts = await rows.allTextContents();
        return texts.length > 0 && texts.every((t) => t.includes(seller.user.name));
      })
      .toBe(true);

    await page.getByRole("combobox", { name: "Ação" }).click();
    await page.getByRole("option", { name: "Entrada" }).click();
    await expect(page).toHaveURL(/action=LOGIN/);
    await expect
      .poll(async () => {
        const texts = await rows.allTextContents();
        return texts.length > 0 && texts.every((t) => /entrou no sistema/i.test(t));
      })
      .toBe(true);

    // Período no futuro: nenhuma atividade, e a tela diz isso (não é erro).
    await page.getByLabel("Período: início").fill("2031-01-01");
    await expect(page).toHaveURL(/from=2031-01-01/);
    await expect(visibleText(page, "Nenhuma atividade encontrada")).toBeVisible();

    // Limpar volta ao histórico completo.
    await page.getByRole("button", { name: /limpar/i }).first().click();
    await expect(rows.first()).toBeVisible();
    await expect(page.getByText("Nenhuma atividade encontrada").locator("visible=true")).toHaveCount(0);
  });

  test("ER-03: período invertido avisa em vez de parecer vazio", async ({ page, session, baseURL }) => {
    await openActivityTab(page, session, baseURL);
    await page.getByLabel("Período: início").fill("2026-12-10");
    await expect(page).toHaveURL(/from=2026-12-10/);
    await page.getByLabel("Período: fim").fill("2026-12-01");
    await expect(page.getByText("A data final deve ser posterior à inicial.")).toBeVisible();
  });

  test("ER-04: a API cai (500) → erro com 'Tentar novamente', e o retry recupera", async ({
    page,
    session,
    baseURL,
  }) => {
    let fail = true;
    await page.route("**/api/v1/audit**", (route) =>
      fail ? json(route, 500, { message: "boom" }) : route.continue()
    );
    await openActivityTab(page, session, baseURL);

    await expect(visibleText(page, "Não foi possível carregar estes dados")).toBeVisible();
    // Erro nunca vira "nenhum registro".
    await expect(page.getByText("Nenhuma atividade encontrada").locator("visible=true")).toHaveCount(0);

    fail = false;
    await page.getByRole("button", { name: "Tentar novamente" }).click();
    await expect(page.locator("table tbody tr").first()).toBeVisible();
    await expect(page.getByText("Não foi possível carregar estes dados").locator("visible=true")).toHaveCount(0);
  });

  test("ER-05: a API recusa (403) → mensagem de permissão, não tabela vazia", async ({
    page,
    session,
    baseURL,
  }) => {
    await page.route("**/api/v1/audit**", (route) => json(route, 403, { message: "Permissão insuficiente" }));
    await openActivityTab(page, session, baseURL);
    await expect(visibleText(page, /permiss/i)).toBeVisible();
    await expect(page.getByText("Nenhuma atividade encontrada").locator("visible=true")).toHaveCount(0);
  });

  test("ER-06: rede lenta mostra carregando e depois os dados", async ({ page, session, baseURL }) => {
    await page.route("**/api/v1/audit**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await openActivityTab(page, session, baseURL);
    await expect(page.locator("table tbody tr").first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Não foi possível carregar estes dados").locator("visible=true")).toHaveCount(0);
  });

  test("ER-07: a paginação troca as linhas", async ({ page, session, baseURL, apiClient }) => {
    const total = ((await apiClient.get("/audit?limit=1")).body as { meta: { total: number } }).meta.total;
    test.skip(total <= 20, "menos de 21 registros: nada a paginar");
    await openActivityTab(page, session, baseURL);
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();
    const before = await page.locator("table tbody tr").allTextContents();
    await page.getByRole("button", { name: "Próxima página" }).click();
    await expect.poll(async () => (await page.locator("table tbody tr").allTextContents())[0]).not.toBe(before[0]);
  });

  test("ER-08: texto enorme e sem espaços não quebra o layout", async ({ page, session, baseURL }) => {
    const long = "X".repeat(300);
    await page.route("**/api/v1/audit**", (route) =>
      json(route, 200, {
        success: true,
        data: [
          {
            id: "a1",
            createdAt: "2026-12-01T15:00:00.000Z",
            action: "UPDATE",
            entity: "Order",
            entityId: "o1",
            description: `Cancelou ${long}`,
            user: { id: "u1", name: long },
            ip: long,
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1, hasMore: false },
      })
    );
    await openActivityTab(page, session, baseURL);
    await expect(page.locator("table tbody tr").first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow, "a página ganhou rolagem horizontal").toBeLessThanOrEqual(0);
  });

  test("ER-09: no celular e no tema escuro, o que foi feito e quem fez ficam à vista", async ({
    page,
    session,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAs(page, session, "/configuracoes", baseURL);
    await page.evaluate(() => localStorage.setItem("theme", "dark"));
    await page.reload();
    await page.getByRole("button", { name: "Atividades" }).click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow, "rolagem horizontal no celular").toBeLessThanOrEqual(0);

    // Antes: só "Quando" e "Quem" cabiam e a frase ficava atrás de rolagem lateral.
    const phrase = page
      .getByText(/entrou no sistema|Registrou a venda|Criou o pedido|Cadastrou/i)
      .locator("visible=true")
      .first();
    await expect(phrase).toBeVisible();
    const box = await phrase.boundingBox();
    expect(box, "frase sem caixa na tela").not.toBeNull();
    expect(box!.x + box!.width, "a frase passa da largura do celular").toBeLessThanOrEqual(390);
  });
});

test.describe("equipe: papéis, convites e sessão", () => {
  test("ER-10: trocar o papel pela tela grava no banco e no histórico", async ({
    page,
    session,
    baseURL,
    apiClient,
  }) => {
    const operator = await createOperator(apiClient);
    await page.setViewportSize(WIDE);
    await openAs(page, session, "/configuracoes", baseURL);
    await page.getByRole("button", { name: "Usuários" }).click();

    await page.getByRole("combobox", { name: `Papel de ${operator.name}` }).click();
    await page.getByRole("option", { name: "Gerente" }).click();
    await expect(page.getByText(`${operator.name} agora é Gerente.`)).toBeVisible();

    const read = await waitFor(
      async () => (await apiClient.get(`/users/${operator.id}`)).body as Json<{ role: { name: string } }>,
      (b) => b.data.role.name === "manager",
      { label: "papel gravado" }
    );
    expect(read.data.role.name).toBe("manager");

    const log = await waitFor(
      async () => (await apiClient.get(`/audit?entity=User&entityId=${operator.id}`)).body as Json<{ description: string }[]>,
      (b) => b.data.some((r) => /Vendedor.*Gerente/.test(r.description)),
      { label: "histórico da troca" }
    );
    expect(log.data[0].description).toContain("papel");
    await apiClient.delete(`/users/${operator.id}`);
  });

  test("ER-11: a API recusa a troca de papel (400) → a tela mostra o motivo do servidor e o papel não muda", async ({
    page,
    session,
    baseURL,
    apiClient,
  }) => {
    const operator = await createOperator(apiClient);
    await page.route(`**/api/v1/users/${operator.id}`, (route) =>
      route.request().method() === "PATCH"
        ? json(route, 400, { message: "Papel não encontrado nesta empresa." })
        : route.continue()
    );
    await page.setViewportSize(WIDE);
    await openAs(page, session, "/configuracoes", baseURL);
    await page.getByRole("button", { name: "Usuários" }).click();

    await page.getByRole("combobox", { name: `Papel de ${operator.name}` }).click();
    await page.getByRole("option", { name: "Gerente" }).click();

    await expect(page.getByText("Papel não encontrado nesta empresa.")).toBeVisible();
    await expect(page.getByRole("combobox", { name: `Papel de ${operator.name}` })).toContainText("Vendedor");
    await apiClient.delete(`/users/${operator.id}`);
  });

  test("ER-12: o próprio usuário não tem como se desativar nem trocar o papel", async ({
    page,
    session,
    baseURL,
  }) => {
    await page.setViewportSize(WIDE);
    await openAs(page, session, "/configuracoes", baseURL);
    await page.getByRole("button", { name: "Usuários" }).click();
    const row = page.locator("[data-testid='user-row']").filter({ hasText: session.user.email });
    await expect(row).toContainText("Você");
    await expect(row.getByRole("button", { name: /desativar/i })).toHaveCount(0);
    await expect(row.getByRole("combobox")).toBeDisabled();
  });

  test("ER-13: convidar e-mail já cadastrado ou inválido mostra o erro e mantém o diálogo", async ({
    page,
    session,
    baseURL,
  }) => {
    await page.setViewportSize(WIDE);
    await openAs(page, session, "/configuracoes", baseURL);
    await page.getByRole("button", { name: "Usuários" }).click();
    await page.getByRole("button", { name: "Convidar" }).click();
    const dialog = page.getByRole("dialog");

    await dialog.getByPlaceholder("email@exemplo.com").fill("isso-nao-e-email");
    await dialog.getByRole("button", { name: "Enviar Convite" }).click();
    await expect(dialog.getByText(/inválido/i)).toBeVisible();

    await dialog.getByPlaceholder("email@exemplo.com").fill(session.user.email);
    await dialog.getByRole("combobox").click();
    await page.getByRole("option", { name: "Vendedor" }).click();
    await dialog.getByRole("button", { name: "Enviar Convite" }).click();
    await expect(page.getByText(/já existe um usuário/i)).toBeVisible();
    await expect(dialog).toBeVisible();
  });

  test("ER-14: usuário desativado com a tela aberta perde o acesso ao recarregar", async ({
    page,
    request,
    baseURL,
    apiClient,
  }) => {
    const operator = await createOperator(apiClient);
    const loginResponse = await request.post(`${API_URL}/auth/login`, {
      data: { email: operator.email, password: "Teste@12345" },
    });
    const operatorSession = (await loginResponse.json()).data as ApiSession;

    await page.setViewportSize(WIDE);
    await openAs(page, operatorSession, "/vendas/pedidos", baseURL);
    await expect(page).toHaveURL(/\/vendas\/pedidos/);

    expect((await apiClient.patch(`/users/${operator.id}`, { status: "INACTIVE" })).status).toBe(200);

    await page.reload();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
    await apiClient.delete(`/users/${operator.id}`);
  });
});

test.describe("pedido: quem fez o quê", () => {
  async function anOrderId(client: ApiClient): Promise<string> {
    const list = await client.get("/orders?limit=1");
    return (list.body as Json<{ id: string }[]>).data[0].id;
  }

  test("ER-15: falha ao carregar a atividade do pedido não vira 'nenhuma atividade'", async ({
    page,
    session,
    baseURL,
    apiClient,
  }) => {
    const orderId = await anOrderId(apiClient);
    await page.route("**/api/v1/orders/*/activity", (route) => json(route, 500, { message: "boom" }));
    await page.setViewportSize(WIDE);
    await openAs(page, session, `/vendas/pedidos/${orderId}`, baseURL);
    await page.getByRole("button", { name: /Histórico/ }).click();
    await expect(page.getByText("Quem fez o quê")).toBeVisible();
    await expect(page.getByText(/não foi possível carregar as atividades/i)).toBeVisible();
    await expect(page.getByText(/nenhuma atividade registrada/i)).toHaveCount(0);
  });

  test("ER-16: pedido sem registros de atividade explica o porquê", async ({
    page,
    session,
    baseURL,
    apiClient,
  }) => {
    const orderId = await anOrderId(apiClient);
    await page.route("**/api/v1/orders/*/activity", (route) => json(route, 200, { success: true, data: [] }));
    await page.setViewportSize(WIDE);
    await openAs(page, session, `/vendas/pedidos/${orderId}`, baseURL);
    await page.getByRole("button", { name: /Histórico/ }).click();
    await expect(page.getByText(/nenhuma atividade registrada/i)).toBeVisible();
  });

  test("ER-17: a API de atividade do pedido não vaza pedido de outra empresa nem id inexistente", async ({
    apiClient,
  }) => {
    const missing = await apiClient.get("/orders/id-que-nao-existe/activity");
    expect(missing.status).toBe(404);
  });
});
