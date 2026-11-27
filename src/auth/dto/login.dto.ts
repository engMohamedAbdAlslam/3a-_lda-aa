import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  @ApiProperty({
  example: '0999999999',
  description: 'User phone number',
  })

  phone: string;

  @IsString()
  @MinLength(8)
  @ApiProperty({
    example: 'StrongPassword123',
  })
  password: string;
}
