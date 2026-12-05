import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { LABEL_MEDIA, type LabelMedia } from '@erp/validators';

/**
 * Shape only. The real rules — grid inside the page, elements inside the
 * label, known variables — are `labelTemplateSchema` from `@erp/validators`,
 * applied by the service to the merged template.
 */
export class CreateLabelTemplateDto {
  @ApiProperty({ example: 'Gôndola A4' })
  @IsString({ message: 'Informe o nome do modelo' })
  @MaxLength(100, { message: 'O nome tem no máximo 100 caracteres' })
  name: string;

  @ApiProperty({ enum: LABEL_MEDIA })
  @IsIn(LABEL_MEDIA, { message: 'Papel inválido: use folha ou rolo' })
  media: LabelMedia;

  @ApiProperty() @IsNumber() pageWidthMm: number;
  @ApiProperty() @IsNumber() pageHeightMm: number;
  @ApiProperty() @IsNumber() labelWidthMm: number;
  @ApiProperty() @IsNumber() labelHeightMm: number;
  @ApiProperty() @IsInt() columns: number;
  @ApiProperty() @IsInt() rows: number;
  @ApiProperty() @IsNumber() marginTopMm: number;
  @ApiProperty() @IsNumber() marginLeftMm: number;
  @ApiProperty() @IsNumber() gapXMm: number;
  @ApiProperty() @IsNumber() gapYMm: number;

  @ApiProperty({ description: 'Elementos da etiqueta (texto, código de barras, QR, linha, caixa), em mm.' })
  @IsArray()
  @ArrayMaxSize(40, { message: 'No máximo 40 elementos por etiqueta' })
  // Raw on purpose: implicit conversion turned each element into `[]`. The
  // shared zod schema validates the design in the service.
  @Transform(({ obj }) => obj.elements, { toClassOnly: true })
  elements: unknown[];

  @ApiPropertyOptional({ example: 3, description: '{{parcelado}}: em até quantas vezes (1 = não mostra).' })
  @IsOptional()
  @IsInt({ message: 'O número de parcelas é inteiro' })
  installments?: number;

  @ApiPropertyOptional({ example: 1000, description: 'Parcela mínima, em centavos (0 = sem mínimo).' })
  @IsOptional()
  @IsInt({ message: 'A parcela mínima é em centavos, um número inteiro' })
  minInstallmentCents?: number;

  @ApiPropertyOptional({ description: 'Modelo usado quando a categoria e a marca não têm um.' })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiPropertyOptional({ type: [String], description: 'Categorias que imprimem com este modelo.' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  categoryIds?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Marcas que imprimem com este modelo.' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  brandIds?: string[];
}

export class UpdateLabelTemplateDto extends PartialType(CreateLabelTemplateDto) {}
