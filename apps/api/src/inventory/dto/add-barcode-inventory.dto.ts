import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsNotEmpty,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AddBarcodeInventoryDto {
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(9999999.999)
  @ApiProperty({ example: 10, minimum: 0.001, maximum: 9999999.999 })
  quantity: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  @ApiProperty({ example: 'pcs', maxLength: 30 })
  unit: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ example: '2027-06-30', format: 'date' })
  expiresAt?: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ example: '2026-12-20', format: 'date' })
  purchasedAt?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999999.99)
  @ApiPropertyOptional({ example: 45.50, minimum: 0, maximum: 99999999.99 })
  unitCost?: number;
}
