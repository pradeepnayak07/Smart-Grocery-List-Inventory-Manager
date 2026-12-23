import { ApiProperty } from '@nestjs/swagger';

import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @ApiProperty({ example: 'Pradeep Nayak', description: 'User full name', maxLength: 100 })
  name: string;

  @IsEmail()
  @IsNotEmpty()
  @MaxLength(150)
  @ApiProperty({ example: 'user@example.com', description: 'Unique email address', format: 'email', maxLength: 150 })
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(72)
  @ApiProperty({ example: 'StrongPassword123', description: 'Password with at least 8 characters', minLength: 8, maxLength: 72, writeOnly: true })
  password: string;
}
