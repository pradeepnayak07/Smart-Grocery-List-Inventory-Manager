import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateGroceryListItemDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ example: '550e8400-e29b-41d4-a716-446655440000', format: 'uuid' })
  productId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  @ApiProperty({ example: 'Organic Apples', maxLength: 150 })
  itemName: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(9999999.999)
  @ApiProperty({ example: 2, minimum: 0.001, maximum: 9999999.999 })
  quantity: number;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  @ApiPropertyOptional({ example: 'kg', maxLength: 30 })
  unit?: string;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ example: false, type: Boolean })
  isChecked?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @ApiPropertyOptional({ example: 'Buy fresh produce', maxLength: 500 })
  notes?: string;
}