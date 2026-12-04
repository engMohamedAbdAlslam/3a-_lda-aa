import { ApiProperty } from '@nestjs/swagger';

export class HomeStatisticsResponseDto {
  @ApiProperty({
    example: 6,
    description: 'Total number of registered bands',
  })
  totalBands: number;

  @ApiProperty({
    example: 125,
    description: 'Total number of bookings in every status',
  })
  totalBookings: number;

  @ApiProperty({
    example: 98,
    description:
      'Total number of users with the user role, excluding administrators',
  })
  totalCustomers: number;

  @ApiProperty({
    example: 4.7,
    description:
      'Average of all review ratings rounded to one decimal place, or 0 when there are no reviews',
  })
  averageRating: number;
}
