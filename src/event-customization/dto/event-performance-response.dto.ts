import { ApiProperty } from '@nestjs/swagger';

export class EventPerformanceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Traditional Dabkeh' })
  name: string;

  @ApiProperty({ example: 30 })
  durationMinutes: number;

  @ApiProperty({ example: 8 })
  defaultPerformersCount: number;

  @ApiProperty({
    example: '250.00',
    nullable: true,
    type: String,
  })
  estimatedPrice: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}
