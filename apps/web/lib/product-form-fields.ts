import type { FieldLabels, TabFieldMap } from "@/lib/form-tabs";

/**
 * Rótulos dos campos do formulário de produto (cadastro e edição), na ordem
 * da tela. O toast de submit recusado usa estes nomes para dizer qual campo
 * está com problema.
 */
export const PRODUCT_FIELD_LABELS: FieldLabels = {
  name: "Nome",
  sku: "SKU",
  description: "Descrição",
  category: "Categoria",
  brand: "Marca",
  defaultMinStock: "Estoque mínimo",
  costPrice: "Preço de Custo",
  markup: "Markup %",
  salePrice: "Preço de Venda",
  promoPrice: "Preço Promocional",
  confirmNegativeMargin: "Confirmação de margem negativa",
  ncm: "NCM",
  cest: "CEST",
  ean: "EAN / GTIN",
  cfop: "CFOP",
  weight: "Peso (kg)",
  height: "Altura (cm)",
  width: "Largura (cm)",
  length: "Comprimento (cm)",
};

/** Em que aba mora cada campo, para levar o usuário ao erro (AE-11). */
export const PRODUCT_FIELDS_BY_TAB = {
  geral: ["name", "sku", "description", "category", "brand", "defaultMinStock", "status"],
  precos: ["costPrice", "markup", "salePrice", "promoPrice", "confirmNegativeMargin"],
  fiscal: ["ncm", "cest", "ean", "cfop"],
  dimensoes: ["weight", "height", "width", "length"],
  imagens: [],
} as const satisfies TabFieldMap;
