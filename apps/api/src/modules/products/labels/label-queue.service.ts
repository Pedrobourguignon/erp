import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AddToLabelQueueDto } from './dto/label-queue.dto';
import { MAX_PRODUCTS_PER_PRINT } from './label-print.service';

/** The queue is printed in one go, so it holds what one print takes. */
export const MAX_QUEUE_ITEMS = MAX_PRODUCTS_PER_PRINT;

export interface LabelQueueEntry {
  key: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  createdAt: string;
}

function itemKey(productId: string, variantId?: string | null) {
  return variantId ? `${productId}:${variantId}` : productId;
}

@Injectable()
export class LabelQueueService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string): Promise<LabelQueueEntry[]> {
    const rows = await this.prisma.labelQueueItem.findMany({
      where: { tenantId },
      select: { itemKey: true, productId: true, variantId: true, quantity: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      key: r.itemKey,
      productId: r.productId,
      variantId: r.variantId,
      quantity: r.quantity,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  /** Queue more labels; a line already there gets the new quantity on top. */
  async add(tenantId: string, userId: string | undefined, dto: AddToLabelQueueDto) {
    const merged = new Map<string, { productId: string; variantId: string | null; quantity: number }>();
    for (const item of dto.items) {
      const key = itemKey(item.productId, item.variantId);
      const current = merged.get(key);
      merged.set(key, {
        productId: item.productId,
        variantId: item.variantId ?? null,
        quantity: (current?.quantity ?? 0) + item.quantity,
      });
    }
    await this.assertOwned(tenantId, [...merged.values()]);

    const [queued, alreadyThere] = await Promise.all([
      this.prisma.labelQueueItem.count({ where: { tenantId } }),
      this.prisma.labelQueueItem.count({ where: { tenantId, itemKey: { in: [...merged.keys()] } } }),
    ]);
    if (queued + merged.size - alreadyThere > MAX_QUEUE_ITEMS) {
      throw new BadRequestException(`A fila passaria de ${MAX_QUEUE_ITEMS} itens. Imprima ou esvazie a fila antes de pôr mais.`);
    }

    await this.prisma.$transaction(async (tx) => {
      for (const [key, item] of merged) {
        await tx.labelQueueItem.upsert({
          where: { tenantId_itemKey: { tenantId, itemKey: key } },
          create: { tenantId, itemKey: key, ...item, createdById: userId ?? null },
          update: { quantity: { increment: item.quantity } },
        });
      }
    });
    return { queued: merged.size };
  }

  /** Take printed lines out, or empty the queue when no line is named. */
  async remove(tenantId: string, keys?: string[]) {
    const where = keys?.length ? { tenantId, itemKey: { in: keys } } : { tenantId };
    const { count } = await this.prisma.labelQueueItem.deleteMany({ where });
    return { removed: count };
  }

  private async assertOwned(tenantId: string, items: { productId: string; variantId: string | null }[]) {
    const products = await this.prisma.product.findMany({
      where: { tenantId, deletedAt: null, id: { in: [...new Set(items.map((i) => i.productId))] } },
      select: { id: true, variants: { select: { id: true } } },
    });
    const byId = new Map(products.map((p) => [p.id, new Set(p.variants.map((v) => v.id))]));
    for (const item of items) {
      const variants = byId.get(item.productId);
      if (!variants) throw new BadRequestException('Um dos produtos não existe ou foi excluído');
      if (item.variantId && !variants.has(item.variantId)) {
        throw new BadRequestException('Uma das variações não é do produto informado');
      }
    }
  }
}
