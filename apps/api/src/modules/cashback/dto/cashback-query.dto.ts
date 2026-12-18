import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const CASHBACK_BALANCE_SORTS = ['name', 'available', 'pending', 'nextExpirationAt'] as const;
export type CashbackBalanceSort = (typeof CASHBACK_BALANCE_SORTS)[number];

export class CashbackPageDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class CashbackBalanceQueryDto extends CashbackPageDto {
  @ApiPropertyOptional({ description: 'Nome, documento, telefone ou e-mail do cliente' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ enum: CASHBACK_BALANCE_SORTS })
  @IsOptional()
  @IsIn(CASHBACK_BALANCE_SORTS)
  sortBy?: CashbackBalanceSort;

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';
}
