import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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
  @ApiPropertyOptional({ example: 4, description: 'Desired number of servings', minimum: 1, maximum: 100 })
  servings?: number;
}
