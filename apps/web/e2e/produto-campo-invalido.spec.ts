import { test, expect, stamp } from "./fixtures";

/**
 * Produção: ao salvar a edição de um produto, o toast dizia só "Existe um
 * campo obrigatório não preenchido ou inválido." — sem dizer qual, sem marcar
 * nada e sem sair da aba Dados Gerais. O lojista não tinha como corrigir.
 *
 * O caso reproduzido: a API aceita markup negativo (venda abaixo do custo),
 * o formulário não. O erro mora na aba Preços, que estava fechada.
 */
test.describe("submit recusado mostra o campo", () => {
  test("CI-01: editar produto com markup negativo leva até o campo e o nomeia", async ({
    appPage,
    apiClient,
  }) => {
    const suffix = stamp();
    const created = await apiClient.post("/products", {
      name: `E2E Markup Negativo ${suffix}`,
      sku: `E2E-MKN-${suffix}`,
      status: "ACTIVE",
      costPrice: 10,
      salePrice: 9,
      markup: -10,
      // Válidos: a empresa com o Fiscal exige os dois, e não são o assunto.
      ncm: "61091000",
      cfop: "5102",
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const product = (created.body as { data: { id: string } }).data;

    try {
      await appPage.goto(`/estoque/produtos/${product.id}/edit`);
      await expect(appPage.getByPlaceholder("Nome do produto")).toHaveValue(`E2E Markup Negativo ${suffix}`);

      await appPage.getByRole("button", { name: /Salvar/ }).click();

      await expect(appPage.getByText("Corrija o campo destacado: Markup %.")).toBeVisible();
      // A aba Preços abriu sozinha e o campo está marcado, com a mensagem.
      const markup = appPage.getByLabel("Markup %");
      await expect(markup).toBeVisible();
      await expect(markup).toHaveAttribute("aria-invalid", "true");
      await expect(appPage.getByText("Não pode ser negativo")).toBeVisible();
      await expect(appPage.getByRole("button", { name: /Preços/ })).toContainText("1");

      // Corrigido o campo, o salvar passa — e nada foi gravado antes disso.
      await markup.fill("0");
      await appPage.getByRole("button", { name: /Salvar/ }).click();
      await appPage.waitForURL(`**/estoque/produtos/${product.id}`);
      const after = (await apiClient.get(`/products/${product.id}`)).body as { data: { markup: number | string } };
      expect(Number(after.data.markup)).toBe(0);
    } finally {
      await apiClient.delete(`/products/${product.id}`);
    }
  });
});
