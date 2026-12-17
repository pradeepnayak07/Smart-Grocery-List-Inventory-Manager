
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsNotEmpty,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreatePriceHistoryDto {
  @IsUUID()
  productId: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999999.99)
  unitCost: number;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(9999999.999)
  quantity: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  unit: string;

  @IsOptional()
  @IsDateString()
  purchasedAt?: string;
}
