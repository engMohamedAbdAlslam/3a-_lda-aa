import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoginDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  @ApiPropertyOptional({
    example: '0999999999',
    description: 'User phone number (use phone or email)',
  })
  phone?: string;

  @IsOptional()
  @Transform(({ value }) => typeof value === "string" ? value.trim().toLowerCase() : value)
  @IsEmail()
  @MaxLength(255)
  @ApiPropertyOptional({
    example: 'user@example.com',
    description: 'User email address (use phone or email)',
  })
  email?: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @ApiProperty({ example: 'StrongPassword123' })
  password: string;
}
