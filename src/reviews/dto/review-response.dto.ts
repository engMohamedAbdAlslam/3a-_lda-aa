import { ApiProperty } from '@nestjs/swagger';

export class ReviewReviewerDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'اسم صاحب التقييم' })
  fullName: string;
}

export class ReviewResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  rating: number;

  @ApiProperty({ nullable: true, example: 'خدمة ممتازة' })
  comment: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: ReviewReviewerDto })
  reviewer: ReviewReviewerDto;
}

export class CreateReviewResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  bookingId: string;

  @ApiProperty({ format: 'uuid' })
  bandId: string;

  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  rating: number;

  @ApiProperty({ nullable: true, example: 'خدمة ممتازة' })
  comment: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}
