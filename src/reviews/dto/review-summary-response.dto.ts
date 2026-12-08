import { ApiProperty } from '@nestjs/swagger';

export class ReviewSummaryResponseDto {
  @ApiProperty({
    nullable: true,
    example: 4.5,
    description: 'Average rating rounded to two decimal places, or null when there are no reviews',
  })
  averageRating: number | null;

  @ApiProperty({ example: 2 })
  reviewCount: number;
}
