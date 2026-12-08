import { ApiProperty } from '@nestjs/swagger';
import { ThemeResponseDto } from './theme-response.dto.js';
import { StyleResponseDto } from './style-response.dto.js';

export class ThemeWithStylesResponseDto extends ThemeResponseDto {
  @ApiProperty({ type: () => [StyleResponseDto] })
  styles: StyleResponseDto[];
}
