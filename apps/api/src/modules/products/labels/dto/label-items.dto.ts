import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * What to print: the products picked one by one, or every product of a filter
 * (the same filters as the product list). Never both.
 */
export class LabelItemsQueryDto {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500, { message: 'Imprima no máximo 500 produtos por vez' })
  @IsString({ each: true })
  productIds?: string[];

  @ApiPropertyOptional() @IsOptional() @IsString() categoryId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() brandId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE', 'DRAFT'] })
  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE', 'DRAFT'])
  status?: 'ACTIVE' | 'INACTIVE' | 'DRAFT';

  @ApiPropertyOptional({ description: 'Depósito do estoque sugerido. Sem ele, soma todos.' })
  @IsOptional()
  @IsString()
  warehouseId?: string;
}
