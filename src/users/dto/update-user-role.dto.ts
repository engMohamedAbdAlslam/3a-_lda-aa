import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class UpdateUserRoleDto {
  @ApiProperty({ example: 'admin', description: 'New user role' })
  @IsString()
  @IsNotEmpty()
  role: string;
}
