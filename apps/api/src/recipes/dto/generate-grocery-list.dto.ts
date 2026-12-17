
import {
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

export class GenerateGroceryListDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  servings?: number;
}
