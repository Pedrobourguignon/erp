import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { internalEan13 } from '@erp/validators';
import { PrismaService } from '../../../database/prisma/prisma.service';

/** One fill takes what one label print takes. */
export const MAX_PRODUCTS_PER_FILL = 500;

/**
 * In-store barcodes (EAN-13, prefix 20) for products that came without a
 * factory code. The sequence is per company and only moves forward: a code
 * reserved and never saved is simply skipped. A code someone already typed by
 * hand is skipped too — one barcode, one product (see `assertBarcodesFree`).
 */
@Injectable()
export class InternalBarcodesService {
  private readonly logger = new Logger(InternalBarcodesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** A free code for the product form to fill in; saved with the product. */
  async next(tenantId: string): Promise<{ code: string }> {
    const [code] = await this.prisma.$transaction((tx) => this.freeCodes(tx, tenantId, 1));
    return { code };
  }

  /** Codes for the picked products (and their active variants) that have none. Never replaces one. */
  async fill(tenantId: string, productIds: string[]): Promise<{ generated: number; alreadyHad: number }> {
    if (productIds.length === 0) throw new BadRequestException('Escolha ao menos um produto');
    const products = await this.prisma.product.findMany({
      where: { tenantId, deletedAt: null, id: { in: productIds } },
      select: { id: true, ean: true, variants: { where: { isActive: true }, select: { id: true, ean: true } } },
    });

    const targets: { kind: 'product' | 'variant'; id: string }[] = [];
    let alreadyHad = 0;
    for (const p of products) {
      const owners = p.variants.length > 0
        ? p.variants.map((v) => ({ kind: 'variant' as const, id: v.id, ean: v.ean }))
        : [{ kind: 'product' as const, id: p.id, ean: p.ean }];
      for (const owner of owners) {
        if (owner.ean) alreadyHad += 1;
        else targets.push({ kind: owner.kind, id: owner.id });
      }
    }
    if (targets.length === 0) return { generated: 0, alreadyHad };

    await this.prisma.$transaction(async (tx) => {
      const codes = await this.freeCodes(tx, tenantId, targets.length);
      for (const [i, target] of targets.entries()) {
        const args = { where: { id: target.id }, data: { ean: codes[i] } };
        if (target.kind === 'product') await tx.product.update(args);
        else await tx.productVariant.update(args);
      }
    });
    this.logger.log(`Internal barcodes generated: ${targets.length} for tenant ${tenantId}`);
    return { generated: targets.length, alreadyHad };
  }

  /** `count` codes of the company sequence that no product or variant uses yet. */
  private async freeCodes(tx: Prisma.TransactionClient, tenantId: string, count: number): Promise<string[]> {
    const free: string[] = [];
    while (free.length < count) {
      const missing = count - free.length;
      const { lastNumber } = await tx.internalBarcodeSequence.upsert({
        where: { tenantId },
        create: { tenantId, lastNumber: missing },
        update: { lastNumber: { increment: missing } },
      });
      const candidates = Array.from({ length: missing }, (_, i) => internalEan13(lastNumber - missing + 1 + i));
      const used = await this.usedCodes(tx, tenantId, candidates);
      free.push(...candidates.filter((c) => !used.has(c)));
    }
    return free;
  }

  private async usedCodes(tx: Prisma.TransactionClient, tenantId: string, codes: string[]): Promise<Set<string>> {
    const [products, variants] = await Promise.all([
      tx.product.findMany({ where: { tenantId, deletedAt: null, ean: { in: codes } }, select: { ean: true } }),
      tx.productVariant.findMany({ where: { ean: { in: codes }, product: { tenantId, deletedAt: null } }, select: { ean: true } }),
    ]);
    return new Set([...products, ...variants].map((r) => r.ean).filter((e): e is string => Boolean(e)));
  }
}
