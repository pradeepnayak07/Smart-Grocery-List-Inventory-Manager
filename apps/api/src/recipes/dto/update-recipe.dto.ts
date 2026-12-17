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
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  instructions?: string;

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