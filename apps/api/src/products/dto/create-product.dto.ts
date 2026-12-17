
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
  name: string;

  @IsOptional()
  @IsString()
  @Matches(/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/, {
    message: 'Barcode must contain 8, 12, 13, or 14 digits',
  })
  barcode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  brand?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  aisle?: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
