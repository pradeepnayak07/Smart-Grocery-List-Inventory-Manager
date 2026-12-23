import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateRecipeDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  @ApiPropertyOptional({ example: 'Vegetable Fried Rice', maxLength: 150 })
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @ApiPropertyOptional({ example: 'A quick and healthy vegetable rice dish.', maxLength: 1000 })
  description?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @ApiPropertyOptional({ example: 'Cook rice, stir-fry vegetables, add rice and seasonings.' })
  instructions?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @ApiPropertyOptional({ example: 2, minimum: 1, maximum: 100 })
  servings?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  @ApiPropertyOptional({ example: 10, description: 'Preparation time in minutes', minimum: 0, maximum: 1440 })
  prepTime?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  @ApiPropertyOptional({ example: 15, description: 'Cooking time in minutes', minimum: 0, maximum: 1440 })
  cookTime?: number;
}