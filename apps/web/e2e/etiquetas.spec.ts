import { LABEL_PRESETS, starterLabelElements } from "@erp/validators";

import { test, expect, login, api, stamp, capturePrints, printed, makeEan13, type ApiClient } from "./fixtures";

/**
 * Etiquetas: o modelo vinculado à categoria decide como cada produto sai na
 * impressão em massa. Os testes conferem o efeito do vínculo na outra tela
 * (impressão) e na API, não o toast de "salvo".
 */

const roll = LABEL_PRESETS.find((p) => p.id === "roll-40x25")!;

async function createTemplate(client: ApiClient, body: Record<string, unknown> = {}) {
  const res = await client.post("/labels/templates", {
    name: `E2E Etiqueta ${stamp()}`,
    ...roll.layout,
    elements: starterLabelElements(roll.layout.labelWidthMm, roll.layout.labelHeightMm),
    ...body,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return (res.body as { data: { id: string; name: string } }).data;
}

async function createCategory(client: ApiClient, name: string, parentId?: string) {
  const res = await client.post("/products/categories", { name, ...(parentId ? { parentId } : {}) });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return (res.body as { data: { id: string } }).data;
}

async function createProduct(client: ApiClient, categoryId: string, extra: Record<string, unknown> = {}) {
  const suffix = stamp();
  const res = await client.post("/products", {
    name: `E2E Etiqueta Produto ${suffix}`,
    sku: `E2E-ETQ-${suffix}`,
    status: "ACTIVE",
    costPrice: 10,
    salePrice: 29.9,
    categoryId,
    ...extra,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return (res.body as { data: { id: string; name: string; sku: string } }).data;
}

test.describe("Etiquetas de produto", () => {
  test("ET-01: a subcategoria imprime com o modelo vinculado à categoria-pai", async ({ apiClient }) => {
    const parent = await createCategory(apiClient, `E2E Roupas ${stamp()}`);
    const child = await createCategory(apiClient, `E2E Camisetas ${stamp()}`, parent.id);
    const product = await createProduct(apiClient, child.id);
    const template = await createTemplate(apiClient, { categoryIds: [parent.id] });

    try {
      const res = await apiClient.post("/labels/items", { productIds: [product.id] });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      const [line] = (res.body as { data: { items: { templateId: string; templateSource: string; salePrice: number }[] } }).data.items;
      expect(line).toMatchObject({ templateId: template.id, templateSource: "category", salePrice: 29.9 });
    } finally {
      await apiClient.delete(`/labels/templates/${template.id}`);
    }
  });

  test("ET-02: da lista de produtos à pré-visualização, no modelo da categoria", async ({ appPage, apiClient }) => {
    const category = await createCategory(apiClient, `E2E Joias ${stamp()}`);
    const product = await createProduct(apiClient, category.id);
    const template = await createTemplate(apiClient, { categoryIds: [category.id] });

    try {
      await appPage.goto(`/estoque/produtos?search=${encodeURIComponent(product.sku)}`);
      await appPage.getByPlaceholder("Buscar por nome ou SKU...").fill(product.sku);
      const row = appPage.getByRole("row", { name: new RegExp(product.sku) });
      await row.getByRole("checkbox").check();
      await appPage.getByRole("button", { name: "Imprimir etiquetas" }).click();

      await expect(appPage).toHaveURL(/\/estoque\/etiquetas\/imprimir\?produtos=/);
      await expect(appPage.getByRole("combobox", { name: `Modelo de ${product.name}` })).toContainText(`${template.name} (pela categoria)`);

      await appPage.getByLabel(`Etiquetas de ${product.name}`).fill("3");
      await expect(appPage.getByRole("button", { name: "Imprimir 3 etiquetas" })).toBeEnabled();

      await appPage.getByRole("button", { name: "Pré-visualizar" }).click();
      const preview = appPage.getByRole("dialog", { name: "Pré-visualização" });
      // Rolo de 1 coluna: 3 etiquetas são 3 páginas, cada uma com o nome do produto.
      await expect(preview.getByText(product.name)).toHaveCount(3);
    } finally {
      await apiClient.delete(`/labels/templates/${template.id}`);
    }
  });

  test("ET-03: o preço adicionado no editor chega ao modelo salvo", async ({ appPage, apiClient }) => {
    const template = await createTemplate(apiClient, { elements: [] });

    try {
      await appPage.goto(`/estoque/etiquetas/${template.id}`);
      await appPage.getByRole("button", { name: "Preço", exact: true }).click();
      await appPage.getByRole("button", { name: "Salvar" }).click();
      await expect(appPage.getByRole("button", { name: "Salvar" })).toBeDisabled();

      const saved = await apiClient.get(`/labels/templates/${template.id}`);
      const elements = (saved.body as { data: { elements: { content?: string }[] } }).data.elements;
      expect(elements.map((e) => e.content)).toEqual(["{{preco}}"]);
    } finally {
      await apiClient.delete(`/labels/templates/${template.id}`);
    }
  });

  test("ET-04: o vendedor imprime, mas não muda o modelo", async ({ request, apiClient }) => {
    const template = await createTemplate(apiClient);
    try {
      const seller = api(request, (await login(request, "seller")).accessToken);
      expect((await seller.get("/labels/templates")).status).toBe(200);
      expect((await seller.patch(`/labels/templates/${template.id}`, { name: "Hackeado" })).status).toBe(403);
    } finally {
      await apiClient.delete(`/labels/templates/${template.id}`);
    }
  });

  test("ET-05: o que entrou no depósito vem com uma etiqueta por unidade", async ({ appPage, apiClient }) => {
    const category = await createCategory(apiClient, `E2E Entrada ${stamp()}`);
    const product = await createProduct(apiClient, category.id);
    const warehouse = (await apiClient.post("/inventory/warehouses", { name: `E2E Depósito ${stamp()}` })).body as { data: { id: string; name: string } };
    const entry = await apiClient.post("/inventory/movement", {
      productId: product.id, type: "ENTRY", reason: "PURCHASE", quantity: 4, toWarehouseId: warehouse.data.id,
    });
    expect(entry.status, JSON.stringify(entry.body)).toBe(201);
    const template = await createTemplate(apiClient, { categoryIds: [category.id] });

    try {
      await appPage.goto("/estoque/etiquetas/imprimir");
      await appPage.getByRole("combobox", { name: "Depósito" }).click();
      await appPage.getByRole("option", { name: warehouse.data.name }).click();
      await appPage.getByRole("button", { name: "Trazer", exact: true }).click();

      // Só o que entrou nesse depósito hoje: o produto, com as 4 unidades.
      await expect(appPage.getByLabel(`Etiquetas de ${product.name}`)).toHaveValue("4");
      await expect(appPage.getByRole("heading", { name: "1 linha" })).toBeVisible();
    } finally {
      await apiClient.delete(`/labels/templates/${template.id}`);
    }
  });

  test("ET-06: mudar o preço põe o produto em \"preço alterado\"; mudar o custo, não", async ({ apiClient }) => {
    const category = await createCategory(apiClient, `E2E Preço ${stamp()}`);
    const repriced = await createProduct(apiClient, category.id);
    const costOnly = await createProduct(apiClient, category.id);
    expect((await apiClient.patch(`/products/${repriced.id}`, { salePrice: 34.9 })).status).toBe(200);
    expect((await apiClient.patch(`/products/${costOnly.id}`, { costPrice: 12 })).status).toBe(200);

    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const res = await apiClient.post("/labels/suggestions", { source: "price-changes", from: today });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const ids = (res.body as { data: { lines: { productId: string }[] } }).data.lines.map((l) => l.productId);
    expect(ids).toContain(repriced.id);
    expect(ids).not.toContain(costOnly.id);
  });

  test("ET-07: posto na fila pela lista de produtos, impresso e tirado da fila", async ({ appPage, apiClient }) => {
    const category = await createCategory(apiClient, `E2E Fila ${stamp()}`);
    const product = await createProduct(apiClient, category.id);
    const template = await createTemplate(apiClient, { categoryIds: [category.id] });
    await apiClient.post("/labels/queue/remove", {});

    try {
      await capturePrints(appPage);
      await appPage.goto(`/estoque/produtos?search=${encodeURIComponent(product.sku)}`);
      await appPage.getByPlaceholder("Buscar por nome ou SKU...").fill(product.sku);
      await appPage.getByRole("row", { name: new RegExp(product.sku) }).getByRole("checkbox").check();
      await appPage.getByRole("button", { name: "Pôr na fila de etiquetas" }).click();
      await expect(appPage.getByText("1 produto foi para a fila de etiquetas.")).toBeVisible();

      await appPage.goto("/estoque/etiquetas/imprimir");
      await appPage.getByRole("button", { name: "Imprimir a fila (1 item)" }).click();
      await appPage.getByRole("button", { name: "Imprimir 1 etiqueta" }).click();
      const [paper] = await printed(appPage, 1);
      expect(paper.text).toContain(product.name);

      await appPage.getByRole("button", { name: "Tirar da fila" }).click();
      await expect(appPage.getByText("1 item saiu da fila.")).toBeVisible();
      const queue = await apiClient.get("/labels/queue");
      expect((queue.body as { data: unknown[] }).data).toEqual([]);
    } finally {
      await apiClient.delete(`/labels/templates/${template.id}`);
    }
  });

  test("ET-08: o rolo térmico baixa em ZPL com o código de barras da impressora", async ({ appPage, apiClient }) => {
    const category = await createCategory(apiClient, `E2E ZPL ${stamp()}`);
    const ean = makeEan13();
    const product = await createProduct(apiClient, category.id, { ean });
    const template = await createTemplate(apiClient, { categoryIds: [category.id] });

    try {
      await appPage.goto(`/estoque/etiquetas/imprimir?produtos=${product.id}`);
      await expect(appPage.getByLabel(`Etiquetas de ${product.name}`)).toHaveValue("1");
      const download = appPage.waitForEvent("download");
      await appPage.getByRole("button", { name: "Baixar ZPL" }).click();
      const file = await download;
      const zpl = await (await file.createReadStream()).toArray().then((chunks) => Buffer.concat(chunks).toString("utf8"));
      expect(file.suggestedFilename()).toMatch(/^etiquetas-e2e-etiqueta-\d+\.zpl$/);
      expect(zpl).toContain("^XA");
      expect(zpl).toContain(product.name);
      // EAN-13 válido: ^BE com os 12 dígitos, a impressora calcula o verificador.
      expect(zpl).toContain(`^FD${ean.slice(0, 12)}^FS`);
    } finally {
      await apiClient.delete(`/labels/templates/${template.id}`);
    }
  });

  test("ET-09: o parcelado do modelo sai na etiqueta, menos vezes quando a parcela fica abaixo do mínimo", async ({ appPage, apiClient }) => {
    const category = await createCategory(apiClient, `E2E Parcelado ${stamp()}`);
    const vestido = await createProduct(apiClient, category.id, { salePrice: 29.9 });
    const meia = await createProduct(apiClient, category.id, { salePrice: 15 });
    const template = await createTemplate(apiClient, {
      categoryIds: [category.id],
      installments: 3,
      minInstallmentCents: 1000,
      elements: [
        { id: "n", type: "text", x: 1, y: 1, w: 37, h: 5, content: "{{nome}}", fontSize: 7, bold: false, align: "left" },
        { id: "p", type: "text", x: 1, y: 8, w: 37, h: 5, content: "ou {{parcelado}}", fontSize: 8, bold: false, align: "left" },
      ],
    });

    try {
      await appPage.goto(`/estoque/etiquetas/imprimir?produtos=${vestido.id},${meia.id}`);
      await expect(appPage.getByRole("button", { name: "Imprimir 2 etiquetas" })).toBeEnabled();
      await appPage.getByRole("button", { name: "Pré-visualizar" }).click();
      const preview = appPage.getByRole("dialog", { name: "Pré-visualização" });
      // R$ 29,90 com parcela mínima de R$ 10: 2x de R$ 14,95, não 3x de R$ 9,97.
      await expect(preview.getByText(/ou 2x de R\$\s14,95/)).toBeVisible();
      // R$ 15,00 não dá 2 parcelas de R$ 10: a meia sai sem parcelado.
      await expect(preview.getByText(/ou \d+x/)).toHaveCount(1);
    } finally {
      await apiClient.delete(`/labels/templates/${template.id}`);
    }
  });

  test("ET-10: calibrar conserta o espaço do modelo e desloca a próxima impressão", async ({ appPage, apiClient }) => {
    const category = await createCategory(apiClient, `E2E Calibrar ${stamp()}`);
    const product = await createProduct(apiClient, category.id);
    const tag = LABEL_PRESETS.find((p) => p.id === "roll-50x75-2")!;
    const template = await createTemplate(apiClient, {
      ...tag.layout, gapXMm: 2, marginLeftMm: 1.5, elements: starterLabelElements(50, 75), categoryIds: [category.id],
    });

    try {
      await capturePrints(appPage);
      await appPage.goto(`/estoque/etiquetas/imprimir?produtos=${product.id}`);
      await appPage.getByRole("button", { name: "Calibrar impressora" }).click();
      const dialog = appPage.getByRole("dialog", { name: "Calibrar impressora" });
      await expect(dialog.getByText("105 × 75 mm")).toBeVisible();

      await dialog.getByRole("button", { name: "Imprimir régua" }).click();
      const [ruler] = await printed(appPage, 1);
      expect(ruler.text).toContain("Etiqueta 2");
      expect(ruler.text).toContain("105");
      expect(ruler.head).toContain("size: 105mm 75mm");

      await dialog.getByLabel("Número na borda esquerda da etiqueta 1").fill("4");
      await dialog.getByLabel("Número na borda esquerda da etiqueta 2").fill("54");
      await dialog.getByRole("button", { name: "Calibrar" }).click();
      await expect(dialog.getByText(/espaço entre as colunas do rolo é 0 mm, e o modelo diz 2 mm/)).toBeVisible();
      await dialog.getByRole("button", { name: "Corrigir o modelo" }).click();
      await expect(dialog).toBeHidden();

      const saved = await apiClient.get(`/labels/templates/${template.id}`);
      expect((saved.body as { data: object }).data).toMatchObject({ gapXMm: 0, marginLeftMm: 2.5, pageWidthMm: 105 });
      await expect(appPage.getByLabel("Ajuste → (mm)")).toHaveValue("1.5");
    } finally {
      await apiClient.delete(`/labels/templates/${template.id}`);
    }
  });
});
