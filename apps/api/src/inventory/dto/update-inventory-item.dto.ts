import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  IsNumber,
  Min,
  Max,
} from 'class-validator';

export class UpdateInventoryItemDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  @ApiPropertyOptional({ example: 'Store in the pantry', maxLength: 500 })
  notes?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(9999999.999)
  @ApiPropertyOptional({ example: 5, minimum: 0, maximum: 9999999.999 })
  minimumStock?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(9999999.999)
  @ApiPropertyOptional({ example: 20, minimum: 0, maximum: 9999999.999 })
  targetStock?: number;
}
