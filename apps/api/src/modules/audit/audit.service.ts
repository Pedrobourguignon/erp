import { Injectable, Logger } from '@nestjs/common';
import { AuditAction, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import { toDateRange } from '../../common/utils/date-range.util';
import { buildPaginatedResponse } from '../../common/utils/pagination';

export interface AuditRecord {
  tenantId: string;
  userId?: string | null;
  /** Model name, e.g. `AccountsReceivable`. */
  entity: string;
  entityId: string;
  action: AuditAction;
  oldData?: Prisma.InputJsonValue;
  newData?: Prisma.InputJsonValue;
  metadata?: Prisma.InputJsonObject;
  /** Frase em pt-BR para a tela de histórico: "Cancelou a venda VD-12". */
  description?: string;
  ip?: string | null;
  userAgent?: string | null;
}

export interface AuditQuery {
  page: number;
  limit: number;
  userId?: string;
  entity?: string;
  entityId?: string;
  action?: AuditAction;
  /** Dia civil `YYYY-MM-DD`, no fuso da empresa. */
  from?: string;
  to?: string;
}

/**
 * Writes the audit trail.
 *
 * The `AuditLog` table and the module shell existed since the beginning, but
 * nothing ever wrote to them. Lote 5 gave the financial module operations that
 * *must* leave a trail — reversing a settlement, editing a título, deleting one
 * — because each of them changes money that somebody already reconciled.
 *
 * Recording never fails the operation it describes: an audit write that throws
 * would roll back a correct reversal. It is logged and swallowed instead.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditRecord): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId: entry.tenantId,
          userId: entry.userId ?? null,
          entity: entry.entity,
          entityId: entry.entityId,
          action: entry.action,
          oldData: entry.oldData,
          newData: entry.newData,
          ip: entry.ip ?? null,
          userAgent: entry.userAgent ?? null,
          metadata: entry.description
            ? { ...(entry.metadata ?? {}), description: entry.description }
            : entry.metadata,
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to write audit log for ${entry.entity} ${entry.entityId}: ${
          error instanceof Error ? error.message : error
        }`,
      );
    }
  }

  /** Histórico da empresa, do mais recente para o mais antigo. */
  async findAll(tenantId: string, query: AuditQuery) {
    const where: Prisma.AuditLogWhereInput = { tenantId };
    if (query.userId) {
      where.userId = query.userId;
    }
    if (query.entity) {
      where.entity = query.entity;
    }
    if (query.entityId) {
      where.entityId = query.entityId;
    }
    if (query.action) {
      where.action = query.action;
    }
    const range = toDateRange(query.from, query.to);
    if (range) {
      where.createdAt = range;
    }

    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: { user: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    const data = rows.map((row) => {
      const metadata = (row.metadata ?? null) as Record<string, unknown> | null;
      return {
        id: row.id,
        createdAt: row.createdAt,
        action: row.action,
        entity: row.entity,
        entityId: row.entityId,
        description: typeof metadata?.description === 'string' ? metadata.description : null,
        user: row.user ?? null,
        ip: row.ip ?? null,
        metadata,
        oldData: row.oldData ?? null,
        newData: row.newData ?? null,
      };
    });

    return buildPaginatedResponse(data, total, {
      page: query.page,
      limit: query.limit,
      sortOrder: 'desc',
    });
  }

  /** Quem fez o quê num registro (ex.: um pedido), sem IP nem dados brutos. */
  async findForEntity(tenantId: string, entity: string, entityId: string) {
    const rows = await this.prisma.auditLog.findMany({
      where: { tenantId, entity, entityId },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => {
      const metadata = (row.metadata ?? null) as Record<string, unknown> | null;
      return {
        id: row.id,
        createdAt: row.createdAt,
        action: row.action,
        description: typeof metadata?.description === 'string' ? metadata.description : null,
        user: row.user ?? null,
      };
    });
  }
}
