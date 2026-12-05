import { IsIn, IsOptional, IsString, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const LABEL_SOURCES = ['entries', 'price-changes'] as const;
export type LabelSource = (typeof LABEL_SOURCES)[number];

/** A batch of labels suggested by what happened since a civil day. */
export class LabelSuggestionsDto {
  @ApiProperty({ enum: LABEL_SOURCES, description: 'entries: o que entrou no estoque; price-changes: o que mudou de preço' })
  @IsIn(LABEL_SOURCES, { message: 'Origem inválida: use entradas ou preço alterado' })
  source: LabelSource;

  @ApiProperty({ example: '2026-12-01', description: 'Desde o dia (no fuso da loja), inclusive.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Informe a data no formato AAAA-MM-DD' })
  from: string;

  @ApiPropertyOptional({ description: 'Só as entradas neste depósito (transferências recebidas incluídas).' })
  @IsOptional()
  @IsString()
  warehouseId?: string;
}
