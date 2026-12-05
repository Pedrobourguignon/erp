import { BadRequestException, Injectable } from '@nestjs/common';
import { MovementType, Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { startOfDayInTz } from '../../../common/utils/date-range.util';
import { LabelSuggestionsDto } from './dto/label-suggestions.dto';
import { MAX_PRODUCTS_PER_PRINT } from './label-print.service';

export interface LabelSuggestion {
  key: string;
  productId: string;
  variantId: string | null;
  /** Labels suggested by the source; null leaves it to the print screen (one each). */
  quantity: number | null;
}

/** Price fields a label prints. Cost changes reprint nothing. */
const LABEL_PRICE_FIELDS = ['salePrice', 'promoPrice'];

/** Enough history for a month of a busy store; a longer window is a list nobody reprints. */
const MAX_PRICE_LOG_ROWS = 20_000;

@Injectable()
export class LabelSourcesService {
  constructor(private readonly prisma: PrismaService) {}

  async suggestions(tenantId: string, dto: LabelSuggestionsDto): Promise<{ lines: LabelSuggestion[] }> {
    let since: Date;
    try {
      since = startOfDayInTz(dto.from);
    } catch {
      throw new BadRequestException('Informe uma data válida');
    }

    const candidates = dto.source === 'entries'
      ? await this.entries(tenantId, since, dto.warehouseId)
      : await this.priceChanges(tenantId, since);

    const productIds = [...new Set(candidates.map((l) => l.productId))];
    if (productIds.length > MAX_PRODUCTS_PER_PRINT) {
      throw new BadRequestException(
        `Desde essa data são ${productIds.length} produtos e o limite é de ${MAX_PRODUCTS_PER_PRINT} por impressão. Escolha uma data mais recente.`,
      );
    }
    const alive = await this.prisma.product.findMany({
      where: { tenantId, deletedAt: null, id: { in: productIds } },
      select: { id: true },
    });
    const aliveIds = new Set(alive.map((p) => p.id));
    return { lines: candidates.filter((l) => aliveIds.has(l.productId)) };
  }

  /** One label per unit that came in. With a warehouse, what arrived there — a transfer included. */
  private async entries(tenantId: string, since: Date, warehouseId?: string): Promise<LabelSuggestion[]> {
    const types: MovementType[] = warehouseId ? ['ENTRY', 'TRANSFER'] : ['ENTRY'];
    const rows = await this.prisma.inventoryMovement.groupBy({
      by: ['productId', 'variantId'],
      where: {
        tenantId,
        type: { in: types },
        createdAt: { gte: since },
        ...(warehouseId ? { toWarehouseId: warehouseId } : {}),
      },
      _sum: { quantity: true },
      orderBy: { productId: 'asc' },
    });
    return rows
      .filter((r) => (r._sum.quantity ?? 0) > 0)
      .map((r) => ({
        key: r.variantId ? `${r.productId}:${r.variantId}` : r.productId,
        productId: r.productId,
        variantId: r.variantId,
        quantity: r._sum.quantity ?? 0,
      }));
  }

  /** Every product whose printed price changed — the history written by `ProductsService.update`. */
  private async priceChanges(tenantId: string, since: Date): Promise<LabelSuggestion[]> {
    const logs = await this.prisma.auditLog.findMany({
      where: { tenantId, entity: 'Product', action: 'UPDATE', createdAt: { gte: since } },
      select: { entityId: true, newData: true },
      orderBy: { createdAt: 'asc' },
      take: MAX_PRICE_LOG_ROWS,
    });
    const changed = logs
      .filter((l) => touchesLabelPrice(l.newData))
      .map((l) => l.entityId);
    return [...new Set(changed)].map((productId) => ({ key: productId, productId, variantId: null, quantity: null }));
  }
}

function touchesLabelPrice(data: Prisma.JsonValue): boolean {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  return LABEL_PRICE_FIELDS.some((field) => field in data);
}
