import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LabelQueueItemDto {
  @ApiProperty() @IsString() productId: string;

  @ApiPropertyOptional({ description: 'Sem variação, a linha vale para todas as variações do produto.' })
  @IsOptional()
  @IsString()
  variantId?: string;

  @ApiProperty({ example: 1 })
  @IsInt({ message: 'A quantidade de etiquetas é um número inteiro' })
  @Min(1, { message: 'Ponha ao menos 1 etiqueta' })
  @Max(999, { message: 'No máximo 999 etiquetas por produto' })
  quantity: number;
}

export class AddToLabelQueueDto {
  @ApiProperty({ type: [LabelQueueItemDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Escolha ao menos um produto' })
  @ArrayMaxSize(500, { message: 'Ponha no máximo 500 produtos por vez' })
  @ValidateNested({ each: true })
  @Type(() => LabelQueueItemDto)
  items: LabelQueueItemDto[];
}

export class RemoveFromLabelQueueDto {
  @ApiPropertyOptional({ type: [String], description: 'Linhas a tirar. Sem elas, esvazia a fila.' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1000)
  @IsString({ each: true })
  keys?: string[];
}
