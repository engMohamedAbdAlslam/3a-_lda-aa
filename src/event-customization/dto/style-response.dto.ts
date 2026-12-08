import { ApiProperty } from '@nestjs/swagger';
import { ThemeResponseDto } from './theme-response.dto.js';

export class StyleResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Shami' })
  name: string;

  @ApiProperty({ type: () => ThemeResponseDto })
  theme: ThemeResponseDto;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}
