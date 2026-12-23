import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateGroceryListDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @ApiPropertyOptional({ example: 'Weekend Shopping', maxLength: 100 })
  name?: string;

  @IsOptional()
  @IsIn(['ACTIVE', 'COMPLETED', 'ARCHIVED'])
  @ApiPropertyOptional({ example: 'ACTIVE', enum: ['ACTIVE', 'COMPLETED', 'ARCHIVED'] })
  status?: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
}