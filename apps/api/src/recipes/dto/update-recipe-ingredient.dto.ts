import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateRecipeIngredientDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ example: '550e8400-e29b-41d4-a716-446655440000', format: 'uuid' })
  productId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  @ApiPropertyOptional({ example: 'Green Peas', maxLength: 150 })
  ingredientName?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(9999999.999)
  @ApiPropertyOptional({ example: 0.5, minimum: 0.001, maximum: 9999999.999 })
  quantity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  @ApiPropertyOptional({ example: 'cup', maxLength: 30 })
  unit?: string;
}