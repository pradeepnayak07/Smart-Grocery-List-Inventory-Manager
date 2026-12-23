import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateRecipeIngredientDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ example: '550e8400-e29b-41d4-a716-446655440000', format: 'uuid' })
  productId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  @ApiProperty({ example: 'Green Peas', maxLength: 150 })
  ingredientName: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(9999999.999)
  @ApiProperty({ example: 0.5, minimum: 0.001, maximum: 9999999.999 })
  quantity: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  @ApiProperty({ example: 'cup', maxLength: 30 })
  unit: string;
}