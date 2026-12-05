import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../../../common/decorators/permissions.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { LabelsController } from './labels.controller';
import { LabelTemplatesService } from './label-templates.service';
import { LabelPrintService } from './label-print.service';
import { LabelSourcesService } from './label-sources.service';
import { LabelQueueService } from './label-queue.service';
import { buildLabelTemplatePayload } from '../../../../test/factories/label-template.factory';

const TENANT_ID = 'tenant-aaa-111';

describe('LabelsController', () => {
  let controller: LabelsController;
  let templates: Record<'findAll' | 'findOne' | 'create' | 'update' | 'remove' | 'duplicate', jest.Mock>;
  let print: { items: jest.Mock };
  let sources: { suggestions: jest.Mock };
  let queue: Record<'list' | 'add' | 'remove', jest.Mock>;

  beforeEach(async () => {
    templates = {
      findAll: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue({ id: 'lt-1' }),
      create: jest.fn().mockResolvedValue({ id: 'lt-1' }),
      update: jest.fn().mockResolvedValue({ id: 'lt-1' }),
      remove: jest.fn().mockResolvedValue({ id: 'lt-1' }),
      duplicate: jest.fn().mockResolvedValue({ id: 'lt-2' }),
    };
    print = { items: jest.fn().mockResolvedValue({ items: [] }) };
    sources = { suggestions: jest.fn().mockResolvedValue({ lines: [] }) };
    queue = { list: jest.fn().mockResolvedValue([]), add: jest.fn().mockResolvedValue({ queued: 1 }), remove: jest.fn().mockResolvedValue({ removed: 1 }) };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LabelsController],
      providers: [
        { provide: LabelTemplatesService, useValue: templates },
        { provide: LabelPrintService, useValue: print },
        { provide: LabelSourcesService, useValue: sources },
        { provide: LabelQueueService, useValue: queue },
        Reflector,
      ],
    })
      .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard).useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LabelsController);
  });

  it('scopes every call by the tenant of the token', async () => {
    const payload = buildLabelTemplatePayload();
    await controller.create(TENANT_ID, payload);
    await controller.update(TENANT_ID, 'lt-1', { name: 'X' });
    await controller.items(TENANT_ID, { productIds: ['p-1'] });
    expect(templates.create).toHaveBeenCalledWith(TENANT_ID, payload);
    expect(templates.update).toHaveBeenCalledWith(TENANT_ID, 'lt-1', { name: 'X' });
    expect(print.items).toHaveBeenCalledWith(TENANT_ID, { productIds: ['p-1'] });
  });

  it('passes the tenant and the user of the token to the queue and the suggestions', async () => {
    const dto = { items: [{ productId: 'p-1', quantity: 2 }] };
    await controller.addToQueue(TENANT_ID, 'user-1', dto);
    await controller.removeFromQueue(TENANT_ID, { keys: ['p-1'] });
    await controller.suggestions(TENANT_ID, { source: 'entries', from: '2026-12-01' });
    expect(queue.add).toHaveBeenCalledWith(TENANT_ID, 'user-1', dto);
    expect(queue.remove).toHaveBeenCalledWith(TENANT_ID, ['p-1']);
    expect(sources.suggestions).toHaveBeenCalledWith(TENANT_ID, { source: 'entries', from: '2026-12-01' });
  });

  it.each([
    ['findAll', 'labels:read'],
    ['findOne', 'labels:read'],
    ['items', 'labels:print'],
    ['suggestions', 'labels:print'],
    ['queue', 'labels:print'],
    ['addToQueue', 'labels:print'],
    ['removeFromQueue', 'labels:print'],
    ['create', 'labels:manage'],
    ['update', 'labels:manage'],
    ['remove', 'labels:manage'],
    ['duplicate', 'labels:manage'],
  ] as const)('%s requires %s', (method, permission) => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, controller[method])).toEqual([permission]);
  });
});
