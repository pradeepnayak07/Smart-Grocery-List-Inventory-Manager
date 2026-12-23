import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Matches,
} from 'class-validator';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @ApiProperty({ example: 'Organic Apples', maxLength: 100 })
  name: string;

  @IsOptional()
  @IsString()
  @Matches(/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/, {
    message: 'Barcode must contain 8, 12, 13, or 14 digits',
  })
  @ApiPropertyOptional({ example: '8901234567891', pattern: '^(?:\d{8}|\d{12}|\d{13}|\d{14})$' })
  barcode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @ApiPropertyOptional({ example: 'Fresh Farm', maxLength: 100 })
  brand?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  @ApiPropertyOptional({ example: 'Fruits & Vegetables', maxLength: 80 })
  aisle?: string;

  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ example: '550e8400-e29b-41d4-a716-446655440000', format: 'uuid' })
  categoryId?: string;
}
