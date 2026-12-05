/**
 * Variáveis que o lojista escreve no texto de uma etiqueta: `{{nome}}`,
 * `{{preco}}`… A lista é única — o editor oferece estas, o schema recusa
 * qualquer outra e a impressão preenche estas.
 */

export const LABEL_VARIABLES = [
  { key: 'nome', label: 'Nome do produto', example: 'Camiseta Básica' },
  { key: 'variacao', label: 'Variação', example: 'Azul - M' },
  { key: 'sku', label: 'SKU', example: 'CAM-001' },
  { key: 'ean', label: 'Código de barras (EAN)', example: '7891234567895' },
  { key: 'preco', label: 'Preço (promocional, se houver)', example: 'R$ 69,90' },
  { key: 'precoDe', label: 'Preço "de" (só quando há promoção)', example: 'R$ 89,90' },
  { key: 'parcelado', label: 'Preço parcelado (ex.: 3x de R$ 23,30)', example: '3x de R$ 23,30' },
  { key: 'parcelas', label: 'Número de parcelas', example: '3' },
  { key: 'parcela', label: 'Valor de cada parcela', example: 'R$ 23,30' },
  { key: 'categoria', label: 'Categoria', example: 'Roupas' },
  { key: 'marca', label: 'Marca', example: 'Minha Marca' },
  { key: 'empresa', label: 'Nome da empresa', example: 'Loja Centro' },
  { key: 'data', label: 'Data da impressão', example: '05/12/2026' },
] as const;

export type LabelVariableKey = (typeof LABEL_VARIABLES)[number]['key'];
export type LabelVariables = Record<LabelVariableKey, string>;

const KNOWN = new Set<string>(LABEL_VARIABLES.map((v) => v.key));
const VARIABLE_PATTERN = /\{\{\s*([\w]+)\s*\}\}/g;

/** The first `{{name}}` in `text` that is not a known variable, or null. */
export function findUnknownLabelVariable(text: string): string | null {
  for (const match of text.matchAll(VARIABLE_PATTERN)) {
    if (!KNOWN.has(match[1])) return match[1];
  }
  return null;
}

/** Product data a label prints. Prices in reais with two decimals, as the API exposes them. */
export interface LabelProductData {
  name: string;
  sku: string;
  ean: string | null;
  salePrice: number;
  promoPrice: number | null;
  categoryName: string | null;
  brandName: string | null;
  variantName: string | null;
}

export interface LabelContext {
  companyName: string;
  /** Today in the tenant's timezone, `YYYY-MM-DD`. */
  todayKey: string;
}

/** How a template splits the price: up to `installments` times, never below the minimum. */
export interface LabelInstallments {
  installments: number;
  /** Smallest installment the store accepts, in cents. 0 = no minimum. */
  minInstallmentCents: number;
}

/**
 * The installments a label advertises for a price in cents: the template's
 * number, lowered until each installment reaches the minimum. The value is
 * rounded to the nearest cent ("3x de R$ 9,97" for R$ 29,90); the sale itself
 * splits the exact total. Null when it would be a single installment.
 */
export function installmentPlan(
  priceCents: number,
  config: LabelInstallments,
): { count: number; valueCents: number } | null {
  let count = Math.floor(config.installments);
  if (config.minInstallmentCents > 0) {
    count = Math.min(count, Math.floor(priceCents / config.minInstallmentCents));
  }
  if (!(count >= 2) || !(priceCents > 0)) return null;
  return { count, valueCents: Math.round(priceCents / count) };
}

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function civilDate(key: string): string {
  const [year, month, day] = key.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * The values of every variable for one product. A promotion only counts when
 * it is below the regular price: then `preco` is the promotion and `precoDe`
 * the regular price; otherwise `precoDe` is empty and the element that shows
 * it prints nothing.
 */
export function buildLabelVariables(
  product: LabelProductData,
  context: LabelContext,
  installments?: LabelInstallments,
): LabelVariables {
  const onPromo = product.promoPrice !== null && product.promoPrice > 0 && product.promoPrice < product.salePrice;
  const price = onPromo ? (product.promoPrice as number) : product.salePrice;
  const plan = installments ? installmentPlan(Math.round(price * 100), installments) : null;
  const parcela = plan ? BRL.format(plan.valueCents / 100) : '';
  return {
    parcelado: plan ? `${plan.count}x de ${parcela}` : '',
    parcelas: plan ? String(plan.count) : '',
    parcela,
    nome: product.name,
    variacao: product.variantName ?? '',
    sku: product.sku,
    ean: product.ean ?? '',
    preco: BRL.format(price),
    precoDe: onPromo ? BRL.format(product.salePrice) : '',
    categoria: product.categoryName ?? '',
    marca: product.brandName ?? '',
    empresa: context.companyName,
    data: civilDate(context.todayKey),
  };
}

/** Replaces each `{{variable}}`; an unknown or empty one becomes empty text. */
export function interpolateLabelText(text: string, variables: LabelVariables): string {
  return text.replace(VARIABLE_PATTERN, (_all, key: string) =>
    KNOWN.has(key) ? variables[key as LabelVariableKey] : '',
  );
}

/**
 * How to encode a value as a barcode: a valid EAN-13/EAN-8 keeps its retail
 * symbology (the checkout scanner expects it); anything else — a SKU, a code
 * with a wrong check digit — goes as Code 128. Text outside printable ASCII
 * has no barcode at all.
 */
export function barcodeSymbology(value: string | null | undefined): 'ean13' | 'ean8' | 'code128' | null {
  if (!value) return null;
  // Code 128 só alcança acentos por FNC4, que boa parte dos leitores de balcão lê errado.
  if (!/^[\x20-\x7E]+$/.test(value)) return null;
  if (/^\d{13}$/.test(value) && hasValidCheckDigit(value)) return 'ean13';
  if (/^\d{8}$/.test(value) && hasValidCheckDigit(value)) return 'ean8';
  return 'code128';
}

function hasValidCheckDigit(digits: string): boolean {
  const body = digits.slice(0, -1);
  let sum = 0;
  for (let i = body.length - 1, weight = 3; i >= 0; i -= 1, weight = 4 - weight) {
    sum += Number(body[i]) * weight;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}
