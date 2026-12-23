import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class AddHouseholdMemberDto {
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(150)
  @ApiProperty({ example: 'member@example.com', format: 'email', maxLength: 150 })
  email: string;

  @IsOptional()
  @IsString()
  @IsIn(['ADMIN', 'MEMBER'])
  @ApiPropertyOptional({ example: 'MEMBER', enum: ['ADMIN', 'MEMBER'] })
  role?: 'ADMIN' | 'MEMBER';
}
