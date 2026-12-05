import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../../../common/decorators/permissions.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { InternalBarcodesController } from './internal-barcodes.controller';
import { InternalBarcodesService } from './internal-barcodes.service';

describe('InternalBarcodesController', () => {
  let controller: InternalBarcodesController;
  let service: { next: jest.Mock; fill: jest.Mock };

  beforeEach(async () => {
    service = { next: jest.fn().mockResolvedValue({ code: '2000000000015' }), fill: jest.fn().mockResolvedValue({ generated: 1, alreadyHad: 0 }) };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InternalBarcodesController],
      providers: [{ provide: InternalBarcodesService, useValue: service }, Reflector],
    })
      .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard).useValue({ canActivate: () => true })
      .compile();
    controller = module.get(InternalBarcodesController);
  });

  it('scopes by the tenant of the token', async () => {
    await controller.next('tenant-a');
    await controller.fill('tenant-a', { productIds: ['p-1'] });
    expect(service.next).toHaveBeenCalledWith('tenant-a');
    expect(service.fill).toHaveBeenCalledWith('tenant-a', ['p-1']);
  });

  it.each(['next', 'fill'] as const)('%s requires products:update', (method) => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, controller[method])).toEqual(['products:update']);
  });
});
