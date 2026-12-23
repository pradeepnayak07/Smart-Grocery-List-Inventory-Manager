import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsNotEmpty,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreatePriceHistoryDto {
  @IsUUID()
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', format: 'uuid' })
  productId: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999999.99)
  @ApiProperty({ example: 45.50, minimum: 0, maximum: 99999999.99 })
  unitCost: number;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(9999999.999)
  @ApiProperty({ example: 2, minimum: 0.001, maximum: 9999999.999 })
  quantity: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  @ApiProperty({ example: 'kg', maxLength: 30 })
  unit: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ example: '2026-12-20', format: 'date' })
  purchasedAt?: string;
}
