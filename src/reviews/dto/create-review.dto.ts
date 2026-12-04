import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CreateReviewDto {
  @ApiProperty({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Identifier of the completed booking being reviewed',
  })
  @IsUUID()
  bookingId: string;

  @ApiProperty({
    example: 5,
    minimum: 1,
    maximum: 5,
    description: 'Integer rating from 1 to 5',
  })
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiPropertyOptional({
    example: 'خدمة ممتازة',
    maxLength: 1000,
    description: 'Optional review comment',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}
