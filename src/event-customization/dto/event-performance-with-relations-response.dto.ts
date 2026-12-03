import { ApiProperty } from '@nestjs/swagger';
import { EventPerformanceResponseDto } from './event-performance-response.dto.js';
import { StyleResponseDto } from './style-response.dto.js';

export class EventPerformanceWithRelationsResponseDto extends EventPerformanceResponseDto {
  @ApiProperty({ type: () => StyleResponseDto })
  style: StyleResponseDto;
}
