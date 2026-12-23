import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AdjustInventoryLotDto {
  @IsIn(['INCREASE', 'DECREASE'])
  @ApiProperty({ example: 'INCREASE', enum: ['INCREASE', 'DECREASE'] })
  direction: 'INCREASE' | 'DECREASE';

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(9999999.999)
  @ApiProperty({ example: 2, minimum: 0.001, maximum: 9999999.999 })
  quantity: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({ example: 'New stock received', maxLength: 200 })
  reason?: string;
}