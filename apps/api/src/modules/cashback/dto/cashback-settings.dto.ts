import { CASHBACK_LIMITS } from '@erp/validators';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, Max, Min, ValidateIf } from 'class-validator';

const { percentage, releaseDays, validityDays, minPayableAmount, minPurchaseAmount, maxRedeemPercentage } =
  CASHBACK_LIMITS;
const TWO_DECIMALS = { maxDecimalPlaces: 2 };

export class UpdateCashbackSettingsDto {
  @ApiProperty()
  @IsBoolean({ message: 'Informe se o cashback está ligado ou desligado' })
  isActive: boolean;

  @ApiProperty({ example: 5 })
  @IsNumber(TWO_DECIMALS, { message: 'A porcentagem precisa ser um número com até 2 casas decimais' })
  @Min(percentage.min, { message: 'A porcentagem precisa ser maior que zero' })
  @Max(percentage.max, { message: 'A porcentagem não pode passar de 100%' })
  percentage: number;

  @ApiProperty({ example: 7, description: 'Prazo de devolução; 0 libera na hora' })
  @IsInt({ message: 'O prazo de devolução precisa ser um número inteiro de dias' })
  @Min(releaseDays.min, { message: 'O prazo de devolução não pode ser negativo' })
  @Max(releaseDays.max, { message: `O prazo de devolução vai até ${releaseDays.max} dias` })
  releaseDays: number;

  @ApiProperty({ example: 30 })
  @IsInt({ message: 'A validade precisa ser um número inteiro de dias' })
  @Min(validityDays.min, { message: 'A validade é de pelo menos 1 dia' })
  @Max(validityDays.max, { message: `A validade vai até ${validityDays.max} dias` })
  validityDays: number;

  @ApiProperty({ example: 0 })
  @IsNumber(TWO_DECIMALS, { message: 'A compra mínima precisa ser um valor em reais' })
  @Min(minPurchaseAmount.min, { message: 'A compra mínima não pode ser negativa' })
  @Max(minPurchaseAmount.max, { message: 'A compra mínima é alta demais' })
  minPurchaseAmount: number;

  @ApiProperty({ example: 50 })
  @IsNumber(TWO_DECIMALS, { message: 'O mínimo a pagar precisa ser um valor em reais' })
  @Min(minPayableAmount.min, {
    message: 'O mínimo a pagar precisa ser maior que zero: a venda nunca sai de graça',
  })
  @Max(minPayableAmount.max, { message: 'O mínimo a pagar é alto demais' })
  minPayableAmount: number;

  @ApiPropertyOptional({ example: 50, nullable: true, description: 'Nulo = sem teto' })
  @ValidateIf((dto: UpdateCashbackSettingsDto) => dto.maxRedeemPercentage !== null && dto.maxRedeemPercentage !== undefined)
  @IsNumber(TWO_DECIMALS, { message: 'O limite do resgate precisa ser um número com até 2 casas decimais' })
  @Min(maxRedeemPercentage.min, { message: 'O limite do resgate precisa ser maior que zero' })
  @Max(maxRedeemPercentage.max, { message: 'O limite do resgate não pode passar de 100%' })
  maxRedeemPercentage?: number | null;
}
