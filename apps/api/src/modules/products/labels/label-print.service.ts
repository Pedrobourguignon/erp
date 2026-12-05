import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { toMoney } from '../../../common/utils/money.util';
import { toLocalDateKey } from '../../../common/utils/date-range.util';
import { LabelItemsQueryDto } from './dto/label-items.dto';
import {
  resolveLabelTemplate,
  type LabelTemplateRouting,
  type LabelTemplateSource,
} from './resolve-label-template';

/** A browser renders a few thousand labels comfortably; past that the print dialog stalls. */
export const MAX_PRODUCTS_PER_PRINT = 500;

export interface LabelItem {
  /** `productId` or `productId:variantId` — one printable line. */
  key: string;
  productId: string;
  variantId: string | null;
  name: string;
  variantName: string | null;
  sku: string;
  ean: string | null;
  salePrice: number;
  promoPrice: number | null;
  categoryName: string | null;
  brandName: string | null;
  /** Balance on hand (never negative) — the suggested number of labels. */
  stock: number;
  templateId: string | null;
  templateSource: LabelTemplateSource | null;
}

const PRODUCT_SELECT = {
  id: true, name: true, sku: true, ean: true, salePrice: true, promoPrice: true,
  categoryId: true, brandId: true,
  category: { select: { name: true } },
  brand: { select: { name: true } },
  variants: {
    where: { isActive: true },
    select: { id: true, name: true, sku: true, ean: true, salePrice: true },
    orderBy: { name: 'asc' as const },
  },
} satisfies Prisma.ProductSelect;

type LabelProduct = Prisma.ProductGetPayload<{ select: typeof PRODUCT_SELECT }>;

@Injectable()
export class LabelPrintService {
  constructor(private readonly prisma: PrismaService) {}

  /** The printable lines for the picked products or for every product of a filter. */
  async items(tenantId: string, query: LabelItemsQueryDto) {
    const hasFilter = Boolean(query.categoryId || query.brandId || query.search || query.status);
    if (!query.productIds?.length && !hasFilter) {
      throw new BadRequestException('Escolha os produtos ou um filtro para imprimir etiquetas');
    }

    const categories = await this.prisma.category.findMany({
      where: { tenantId, deletedAt: null },
      select: { id: true, parentId: true },
    });
    const where = this.productWhere(tenantId, query, categories);

    if (!query.productIds?.length) {
      const total = await this.prisma.product.count({ where });
      if (total > MAX_PRODUCTS_PER_PRINT) {
        throw new BadRequestException(
          `O filtro encontrou ${total} produtos e o limite é de ${MAX_PRODUCTS_PER_PRINT} por impressão. Filtre por categoria ou marca.`,
        );
      }
    }

    const [products, routing, tenant] = await Promise.all([
      this.prisma.product.findMany({ where, select: PRODUCT_SELECT, orderBy: { name: 'asc' }, take: MAX_PRODUCTS_PER_PRINT }),
      this.routing(tenantId, categories),
      this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } }),
    ]);
    const ordered = query.productIds ? orderLike(products, query.productIds) : products;
    const stock = await this.stock(tenantId, ordered.map((p) => p.id), query.warehouseId);

    return {
      companyName: tenant?.name ?? '',
      todayKey: toLocalDateKey(new Date()),
      items: ordered.flatMap((p) => toItems(p, stock, routing)),
    };
  }

  private productWhere(
    tenantId: string,
    query: LabelItemsQueryDto,
    categories: { id: string; parentId: string | null }[],
  ): Prisma.ProductWhereInput {
    const where: Prisma.ProductWhereInput = { tenantId, deletedAt: null };
    if (query.productIds?.length) {
      where.id = { in: query.productIds };
      return where;
    }
    if (query.status) where.status = query.status;
    if (query.brandId) where.brandId = query.brandId;
    // FT-08: a categoria-pai inclui as subcategorias, como na lista de produtos.
    if (query.categoryId) where.categoryId = { in: descendantsOf(query.categoryId, categories) };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { sku: { contains: query.search, mode: 'insensitive' } },
        { ean: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  private async routing(
    tenantId: string,
    categories: { id: string; parentId: string | null }[],
  ): Promise<LabelTemplateRouting> {
    const [byCategory, byBrand, defaultTemplate] = await Promise.all([
      this.prisma.labelTemplateCategory.findMany({ where: { tenantId }, select: { categoryId: true, templateId: true } }),
      this.prisma.labelTemplateBrand.findMany({ where: { tenantId }, select: { brandId: true, templateId: true } }),
      this.prisma.labelTemplate.findFirst({ where: { tenantId, isDefault: true }, select: { id: true } }),
    ]);
    return {
      parentOf: new Map(categories.map((c) => [c.id, c.parentId])),
      byCategory: new Map(byCategory.map((l) => [l.categoryId, l.templateId])),
      byBrand: new Map(byBrand.map((l) => [l.brandId, l.templateId])),
      defaultTemplateId: defaultTemplate?.id ?? null,
    };
  }

  private async stock(tenantId: string, productIds: string[], warehouseId?: string) {
    const rows = await this.prisma.inventoryItem.groupBy({
      by: ['productId', 'variantId'],
      where: { tenantId, productId: { in: productIds }, ...(warehouseId ? { warehouseId } : {}) },
      _sum: { quantity: true },
    });
    return new Map(rows.map((r) => [stockKey(r.productId, r.variantId), Math.max(0, r._sum.quantity ?? 0)]));
  }
}

function stockKey(productId: string, variantId: string | null) {
  return variantId ? `${productId}:${variantId}` : productId;
}

function toItems(p: LabelProduct, stock: Map<string, number>, routing: LabelTemplateRouting): LabelItem[] {
  const { templateId, source } = resolveLabelTemplate(p, routing);
  const base = {
    productId: p.id,
    name: p.name,
    categoryName: p.category?.name ?? null,
    brandName: p.brand?.name ?? null,
    templateId,
    templateSource: source,
  };
  const promo = p.promoPrice ? toMoney(p.promoPrice) : null;

  if (p.variants.length === 0) {
    return [{
      ...base, key: p.id, variantId: null, variantName: null, sku: p.sku, ean: p.ean,
      salePrice: toMoney(p.salePrice), promoPrice: promo, stock: stock.get(p.id) ?? 0,
    }];
  }
  return p.variants.map((v) => {
    const key = stockKey(p.id, v.id);
    // A variação com preço próprio não herda a promoção, que foi dada sobre o preço do produto.
    const ownPrice = v.salePrice !== null;
    return {
      ...base, key, variantId: v.id, variantName: v.name, sku: v.sku, ean: v.ean,
      salePrice: toMoney(ownPrice ? v.salePrice! : p.salePrice),
      promoPrice: ownPrice ? null : promo,
      stock: stock.get(key) ?? 0,
    };
  });
}

function orderLike<T extends { id: string }>(rows: T[], ids: string[]): T[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return [...new Set(ids)].map((id) => byId.get(id)).filter((r): r is T => Boolean(r));
}

function descendantsOf(rootId: string, categories: { id: string; parentId: string | null }[]): string[] {
  const childrenOf = new Map<string, string[]>();
  for (const c of categories) {
    if (c.parentId) childrenOf.set(c.parentId, [...(childrenOf.get(c.parentId) ?? []), c.id]);
  }
  const collected: string[] = [];
  const seen = new Set<string>();
  const pending = [rootId];
  while (pending.length) {
    const current = pending.shift()!;
    if (seen.has(current)) continue;
    seen.add(current);
    collected.push(current);
    pending.push(...(childrenOf.get(current) ?? []));
  }
  return collected;
}
