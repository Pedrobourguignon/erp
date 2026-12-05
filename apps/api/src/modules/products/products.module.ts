import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { ProductLookupController } from './product-lookup.controller';
import { ProductLookupService } from './product-lookup.service';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { LabelsController } from './labels/labels.controller';
import { InternalBarcodesController } from './barcodes/internal-barcodes.controller';
import { InternalBarcodesService } from './barcodes/internal-barcodes.service';
import { LabelPrintService } from './labels/label-print.service';
import { LabelTemplatesService } from './labels/label-templates.service';
import { LabelSourcesService } from './labels/label-sources.service';
import { LabelQueueService } from './labels/label-queue.service';

@Module({
  imports: [AuditModule],
  // The lookup controller comes first: `GET /products/lookup` must win over
  // `GET /products/:id`.
  controllers: [ProductLookupController, InternalBarcodesController, ProductsController, LabelsController],
  providers: [ProductsService, ProductLookupService, LabelTemplatesService, LabelPrintService, LabelSourcesService, LabelQueueService, InternalBarcodesService],
  exports: [ProductsService],
})
export class ProductsModule {}
