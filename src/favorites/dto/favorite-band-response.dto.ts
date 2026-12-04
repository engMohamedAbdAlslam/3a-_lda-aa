import { ApiProperty } from '@nestjs/swagger';

export class FavoriteBandMediaDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: '/uploads/bands/example.png' })
  mediaUrl: string;

  @ApiProperty({ enum: ['image', 'video'] })
  mediaType: string;
}

export class FavoriteBandPerformanceTypeDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Traditional' })
  name: string;
}

export class FavoriteBandSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'ليالي الشام' })
  name: string;

  @ApiProperty({ nullable: true, example: 'فرقة موسيقية شامية' })
  description: string | null;

  @ApiProperty({ example: 'Traditional' })
  bandType: string;

  @ApiProperty({ example: '350.00' })
  basePrice: string;

  @ApiProperty({ type: [FavoriteBandMediaDto] })
  media: FavoriteBandMediaDto[];

  @ApiProperty({ type: [FavoriteBandPerformanceTypeDto] })
  performanceTypes: FavoriteBandPerformanceTypeDto[];
}

export class FavoriteBandResponseDto {
  @ApiProperty({ type: String, format: 'date-time' })
  favoritedAt: Date;

  @ApiProperty({ type: FavoriteBandSummaryDto })
  band: FavoriteBandSummaryDto;
}

export class CreateFavoriteResponseDto extends FavoriteBandResponseDto {}
