import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateRecipeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsString()
  @IsNotEmpty()
  instructions: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  servings?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  prepTime?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  cookTime?: number;
}