import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LabelTemplatesService } from './label-templates.service';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { buildLabelTemplate, buildLabelTemplatePayload } from '../../../../test/factories/label-template.factory';

/**
 * Modelos de etiqueta: o papel, a grade e o desenho. O schema de
 * `@erp/validators` é o mesmo da tela — a API recusa o que a tela recusaria.
 */

const TENANT = 'tenant-uuid-001';
const OTHER_TENANT = 'tenant-uuid-999';

describe('LabelTemplatesService', () => {
  let service: LabelTemplatesService;
  let prisma: {
    labelTemplate: Record<'findMany' | 'findFirst' | 'count' | 'create' | 'update' | 'updateMany' | 'delete', jest.Mock>;
    labelTemplateCategory: Record<'deleteMany' | 'createMany', jest.Mock>;
    labelTemplateBrand: Record<'deleteMany' | 'createMany', jest.Mock>;
    category: { findMany: jest.Mock };
    brand: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    const stored = buildLabelTemplate({ id: 'lt-1', tenantId: TENANT });
    prisma = {
      labelTemplate: {
        findMany: jest.fn().mockResolvedValue([stored]),
        findFirst: jest.fn().mockResolvedValue(stored),
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn().mockResolvedValue(stored),
        update: jest.fn().mockResolvedValue(stored),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        delete: jest.fn().mockResolvedValue(stored),
      },
      labelTemplateCategory: { deleteMany: jest.fn(), createMany: jest.fn() },
      labelTemplateBrand: { deleteMany: jest.fn(), createMany: jest.fn() },
      category: { findMany: jest.fn().mockResolvedValue([]) },
      brand: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(prisma));

    const module: TestingModule = await Test.createTestingModule({
      providers: [LabelTemplatesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(LabelTemplatesService);
  });

  describe('findAll', () => {
    it('lists only the templates of the tenant, with categories and brands flattened', async () => {
      prisma.labelTemplate.findMany.mockResolvedValue([
        buildLabelTemplate({
          id: 'lt-1',
          categories: [{ category: { id: 'cat-1', name: 'Roupas' } }],
          brands: [{ brand: { id: 'br-1', name: 'Joias Lu' } }],
        }),
      ]);

      const result = await service.findAll(TENANT);

      expect(prisma.labelTemplate.findMany.mock.calls[0][0].where).toEqual({ tenantId: TENANT });
      expect(result[0].categories).toEqual([{ id: 'cat-1', name: 'Roupas' }]);
      expect(result[0].brands).toEqual([{ id: 'br-1', name: 'Joias Lu' }]);
      expect(result[0]).not.toHaveProperty('tenantId');
    });
  });

  describe('findOne', () => {
    it('does not find a template of another tenant', async () => {
      prisma.labelTemplate.findFirst.mockResolvedValue(null);
      await expect(service.findOne(OTHER_TENANT, 'lt-1')).rejects.toThrow(NotFoundException);
      expect(prisma.labelTemplate.findFirst.mock.calls[0][0].where).toEqual({ id: 'lt-1', tenantId: OTHER_TENANT });
    });
  });

  describe('create', () => {
    it('refuses a grid that does not fit the page, with the schema message', async () => {
      await expect(service.create(TENANT, buildLabelTemplatePayload({ columns: 6 }))).rejects.toThrow(
        'As 6 colunas ocupam 245,85 mm e a folha tem 210 mm de largura',
      );
      expect(prisma.labelTemplate.create).not.toHaveBeenCalled();
    });

    it('refuses an unknown variable', async () => {
      const payload = buildLabelTemplatePayload({
        elements: [{ id: 'a', type: 'text', x: 1, y: 1, w: 10, h: 5, content: '{{custo}}', fontSize: 8, bold: false, align: 'left', maxLines: 1 }],
      });
      await expect(service.create(TENANT, payload)).rejects.toThrow('Variável desconhecida: {{custo}}');
    });

    it('the first template of the company becomes the default', async () => {
      prisma.labelTemplate.count.mockResolvedValue(0);
      await service.create(TENANT, buildLabelTemplatePayload());
      expect(prisma.labelTemplate.create.mock.calls[0][0].data).toMatchObject({ tenantId: TENANT, isDefault: true });
    });

    it('a new default takes the place of the old one', async () => {
      await service.create(TENANT, buildLabelTemplatePayload({ isDefault: true }));
      expect(prisma.labelTemplate.updateMany).toHaveBeenCalledWith({
        where: { tenantId: TENANT, isDefault: true },
        data: { isDefault: false },
      });
    });

    it('refuses a category of another tenant', async () => {
      prisma.category.findMany.mockResolvedValue([]);
      await expect(
        service.create(TENANT, buildLabelTemplatePayload({ categoryIds: ['cat-de-outro'] })),
      ).rejects.toThrow(new BadRequestException('Categoria não encontrada'));
      expect(prisma.category.findMany.mock.calls[0][0].where).toMatchObject({ tenantId: TENANT });
    });

    it('moves a category that printed with another template to this one', async () => {
      prisma.category.findMany.mockResolvedValue([{ id: 'cat-1' }]);
      await service.create(TENANT, buildLabelTemplatePayload({ categoryIds: ['cat-1'] }));
      expect(prisma.labelTemplateCategory.deleteMany).toHaveBeenCalledWith({
        where: { tenantId: TENANT, OR: [{ templateId: 'lt-1' }, { categoryId: { in: ['cat-1'] } }] },
      });
      expect(prisma.labelTemplateCategory.createMany).toHaveBeenCalledWith({
        data: [{ tenantId: TENANT, templateId: 'lt-1', categoryId: 'cat-1' }],
      });
    });

    it('a repeated name is a conflict in pt-BR', async () => {
      prisma.labelTemplate.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: '5' }),
      );
      await expect(service.create(TENANT, buildLabelTemplatePayload())).rejects.toThrow(
        new ConflictException('Já existe um modelo de etiqueta chamado "Gôndola A4"'),
      );
    });
  });

  describe('update', () => {
    it('validates the merged template, not only the fields sent', async () => {
      // Só o número de colunas mudou, mas é a folha guardada que não comporta 6.
      await expect(service.update(TENANT, 'lt-1', { columns: 6 })).rejects.toThrow(BadRequestException);
      expect(prisma.labelTemplate.update).not.toHaveBeenCalled();
    });

    it('keeps the installments saved when the update does not send them', async () => {
      prisma.labelTemplate.findFirst.mockResolvedValue(buildLabelTemplate({ id: 'lt-1', installments: 6, minInstallmentCents: 1500 }));
      await service.update(TENANT, 'lt-1', { name: 'Novo nome' });
      expect(prisma.labelTemplate.update.mock.calls[0][0].data).toMatchObject({ installments: 6, minInstallmentCents: 1500 });
    });

    it('changes the installments, refusing more than 24', async () => {
      await service.update(TENANT, 'lt-1', { installments: 10, minInstallmentCents: 2000 });
      expect(prisma.labelTemplate.update.mock.calls[0][0].data).toMatchObject({ installments: 10, minInstallmentCents: 2000 });
      await expect(service.update(TENANT, 'lt-1', { installments: 30 })).rejects.toThrow('Parcele em no máximo 24 vezes');
    });

    it('keeps the links when they are not sent', async () => {
      await service.update(TENANT, 'lt-1', { name: 'Novo nome' });
      expect(prisma.labelTemplateCategory.deleteMany).not.toHaveBeenCalled();
      expect(prisma.labelTemplate.update.mock.calls[0][0].where).toEqual({ id: 'lt-1' });
    });

    it('cannot unset the default directly', async () => {
      prisma.labelTemplate.findFirst.mockResolvedValue(buildLabelTemplate({ id: 'lt-1', isDefault: true }));
      await expect(service.update(TENANT, 'lt-1', { isDefault: false })).rejects.toThrow(
        'Para trocar o modelo padrão, marque outro modelo como padrão',
      );
    });
  });

  describe('remove', () => {
    it('refuses to delete the default while other templates exist', async () => {
      prisma.labelTemplate.findFirst.mockResolvedValue(buildLabelTemplate({ id: 'lt-1', isDefault: true }));
      prisma.labelTemplate.count.mockResolvedValue(3);
      await expect(service.remove(TENANT, 'lt-1')).rejects.toThrow(
        'Este é o modelo padrão. Marque outro modelo como padrão antes de excluí-lo',
      );
    });

    it('deletes a template of the tenant', async () => {
      await service.remove(TENANT, 'lt-1');
      expect(prisma.labelTemplate.delete).toHaveBeenCalledWith({ where: { id: 'lt-1' } });
    });
  });

  describe('duplicate', () => {
    it('copies the paper and the design, not the default flag nor the links', async () => {
      await service.duplicate(TENANT, 'lt-1');
      const data = prisma.labelTemplate.create.mock.calls[0][0].data;
      expect(data).toMatchObject({ tenantId: TENANT, isDefault: false, columns: 5, installments: 3, minInstallmentCents: 0 });
      expect(data.name).toMatch(/^Modelo \d+ \(cópia\)$/);
      expect(data).not.toHaveProperty('categories');
    });
  });
});
