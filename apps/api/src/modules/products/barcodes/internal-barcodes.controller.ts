import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsString } from 'class-validator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { InternalBarcodesService, MAX_PRODUCTS_PER_FILL } from './internal-barcodes.service';

export class FillBarcodesDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Escolha ao menos um produto' })
  @ArrayMaxSize(MAX_PRODUCTS_PER_FILL, { message: `Gere códigos para no máximo ${MAX_PRODUCTS_PER_FILL} produtos por vez` })
  @IsString({ each: true })
  productIds: string[];
}

/** In-store barcodes (EAN-13, prefix 20) for products without a factory code. */
@ApiTags('Products')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('products/barcodes')
export class InternalBarcodesController {
  constructor(private readonly barcodes: InternalBarcodesService) {}

  @Post('next')
  @RequirePermissions('products:update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reservar o próximo código de barras interno, para preencher no cadastro' })
  async next(@CurrentTenant() tenantId: string) {
    return { success: true, data: await this.barcodes.next(tenantId) };
  }

  @Post('fill')
  @RequirePermissions('products:update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Gerar código interno para os produtos e variações escolhidos que não têm código' })
  async fill(@CurrentTenant() tenantId: string, @Body() dto: FillBarcodesDto) {
    return { success: true, data: await this.barcodes.fill(tenantId, dto.productIds) };
  }
}
