import {
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateGroceryListDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;
}