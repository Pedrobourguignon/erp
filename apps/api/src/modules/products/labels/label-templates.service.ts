import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { labelTemplateSchema, type LabelTemplateData } from '@erp/validators';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { CreateLabelTemplateDto, UpdateLabelTemplateDto } from './dto/label-template.dto';

const WITH_LINKS = {
  categories: { select: { category: { select: { id: true, name: true } } } },
  brands: { select: { brand: { select: { id: true, name: true } } } },
} satisfies Prisma.LabelTemplateInclude;

type StoredTemplate = Prisma.LabelTemplateGetPayload<{ include: typeof WITH_LINKS }>;
type Tx = Prisma.TransactionClient;

/** Columns that are plain settings: exposed, merged on update and copied on duplicate. */
const LAYOUT_FIELDS = [
  'media', 'pageWidthMm', 'pageHeightMm', 'labelWidthMm', 'labelHeightMm', 'columns', 'rows',
  'marginTopMm', 'marginLeftMm', 'gapXMm', 'gapYMm', 'installments', 'minInstallmentCents',
] as const;

/** The template as the API exposes it: no tenant, links flattened. */
export function toLabelTemplateResponse(t: StoredTemplate) {
  return {
    id: t.id,
    name: t.name,
    ...Object.fromEntries(LAYOUT_FIELDS.map((f) => [f, t[f]])),
    elements: t.elements,
    isDefault: t.isDefault,
    categories: t.categories.map((c) => c.category),
    brands: t.brands.map((b) => b.brand),
    updatedAt: t.updatedAt,
  };
}

@Injectable()
export class LabelTemplatesService {
  private readonly logger = new Logger(LabelTemplatesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string) {
    const templates = await this.prisma.labelTemplate.findMany({
      where: { tenantId },
      include: WITH_LINKS,
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
    return templates.map(toLabelTemplateResponse);
  }

  async findOne(tenantId: string, id: string) {
    return toLabelTemplateResponse(await this.load(tenantId, id));
  }

  async create(tenantId: string, dto: CreateLabelTemplateDto) {
    const data = this.validate(dto);
    await this.assertLinksBelongTo(tenantId, dto.categoryIds, dto.brandIds);

    const created = await this.saving(data.name, () =>
      this.prisma.$transaction(async (tx) => {
        const isFirst = (await tx.labelTemplate.count({ where: { tenantId } })) === 0;
        const isDefault = isFirst || dto.isDefault === true;
        if (isDefault) await this.clearDefault(tx, tenantId);
        const template = await tx.labelTemplate.create({
          data: { tenantId, ...toColumns(data), isDefault },
        });
        await this.replaceLinks(tx, tenantId, template.id, dto.categoryIds ?? [], dto.brandIds ?? []);
        return template;
      }),
    );

    this.logger.log(`Label template created: ${created.id} for tenant ${tenantId}`);
    return this.findOne(tenantId, created.id);
  }

  async update(tenantId: string, id: string, dto: UpdateLabelTemplateDto) {
    const current = await this.load(tenantId, id);
    if (current.isDefault && dto.isDefault === false) {
      throw new BadRequestException('Para trocar o modelo padrão, marque outro modelo como padrão');
    }
    const merged = this.validate({
      ...Object.fromEntries(LAYOUT_FIELDS.map((f) => [f, current[f]])),
      name: current.name,
      elements: current.elements as unknown[],
      ...stripUndefined(dto),
    });
    await this.assertLinksBelongTo(tenantId, dto.categoryIds, dto.brandIds);

    await this.saving(merged.name, () =>
      this.prisma.$transaction(async (tx) => {
        if (dto.isDefault === true && !current.isDefault) await this.clearDefault(tx, tenantId);
        await tx.labelTemplate.update({
          where: { id },
          data: { ...toColumns(merged), ...(dto.isDefault === true ? { isDefault: true } : {}) },
        });
        if (dto.categoryIds || dto.brandIds) {
          await this.replaceLinks(tx, tenantId, id, dto.categoryIds, dto.brandIds);
        }
      }),
    );
    return this.findOne(tenantId, id);
  }

  async remove(tenantId: string, id: string) {
    const current = await this.load(tenantId, id);
    if (current.isDefault && (await this.prisma.labelTemplate.count({ where: { tenantId } })) > 1) {
      throw new BadRequestException(
        'Este é o modelo padrão. Marque outro modelo como padrão antes de excluí-lo',
      );
    }
    await this.prisma.labelTemplate.delete({ where: { id } });
    this.logger.log(`Label template deleted: ${id} for tenant ${tenantId}`);
    return { id };
  }

  async duplicate(tenantId: string, id: string) {
    const source = await this.load(tenantId, id);
    const name = `${source.name.slice(0, 91)} (cópia)`;
    const copy = await this.saving(name, () =>
      this.prisma.labelTemplate.create({
        data: {
          tenantId,
          name,
          ...Object.fromEntries(LAYOUT_FIELDS.map((f) => [f, source[f]])),
          elements: source.elements as Prisma.InputJsonValue,
          isDefault: false,
        } as Prisma.LabelTemplateUncheckedCreateInput,
      }),
    );
    return this.findOne(tenantId, copy.id);
  }

  private async load(tenantId: string, id: string): Promise<StoredTemplate> {
    const template = await this.prisma.labelTemplate.findFirst({
      where: { id, tenantId },
      include: WITH_LINKS,
    });
    if (!template) throw new NotFoundException('Modelo de etiqueta não encontrado');
    return template;
  }

  private validate(input: unknown): LabelTemplateData {
    const result = labelTemplateSchema.safeParse(input);
    if (!result.success) throw new BadRequestException(result.error.issues[0].message);
    return result.data;
  }

  private async assertLinksBelongTo(tenantId: string, categoryIds?: string[], brandIds?: string[]) {
    if (categoryIds?.length) {
      const found = await this.prisma.category.findMany({
        where: { tenantId, deletedAt: null, id: { in: categoryIds } },
        select: { id: true },
      });
      if (found.length !== new Set(categoryIds).size) throw new BadRequestException('Categoria não encontrada');
    }
    if (brandIds?.length) {
      const found = await this.prisma.brand.findMany({
        where: { tenantId, deletedAt: null, id: { in: brandIds } },
        select: { id: true },
      });
      if (found.length !== new Set(brandIds).size) throw new BadRequestException('Marca não encontrada');
    }
  }

  private clearDefault(tx: Tx, tenantId: string) {
    return tx.labelTemplate.updateMany({ where: { tenantId, isDefault: true }, data: { isDefault: false } });
  }

  /**
   * A category (or brand) prints with one template only: assigning it here
   * takes it away from the template that had it.
   */
  private async replaceLinks(tx: Tx, tenantId: string, templateId: string, categoryIds?: string[], brandIds?: string[]) {
    if (categoryIds) {
      const ids = [...new Set(categoryIds)];
      await tx.labelTemplateCategory.deleteMany({
        where: { tenantId, OR: [{ templateId }, { categoryId: { in: ids } }] },
      });
      if (ids.length) {
        await tx.labelTemplateCategory.createMany({ data: ids.map((categoryId) => ({ tenantId, templateId, categoryId })) });
      }
    }
    if (brandIds) {
      const ids = [...new Set(brandIds)];
      await tx.labelTemplateBrand.deleteMany({
        where: { tenantId, OR: [{ templateId }, { brandId: { in: ids } }] },
      });
      if (ids.length) {
        await tx.labelTemplateBrand.createMany({ data: ids.map((brandId) => ({ tenantId, templateId, brandId })) });
      }
    }
  }

  private async saving<T>(name: string, write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Já existe um modelo de etiqueta chamado "${name}"`);
      }
      throw error;
    }
  }
}

function toColumns(data: LabelTemplateData) {
  const { name, elements, ...layout } = data;
  return { name, ...layout, elements: elements as Prisma.InputJsonValue };
}

function stripUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}
