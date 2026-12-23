import { ApiProperty } from '@nestjs/swagger';

import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

export class LoginDto {
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(150)
  @ApiProperty({ example: 'user@example.com', description: 'Registered email address', format: 'email', maxLength: 150 })
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  @ApiProperty({ example: 'StrongPassword123', description: 'Account password', maxLength: 72, writeOnly: true })
  password: string;
}
