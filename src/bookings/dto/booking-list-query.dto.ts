import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID, Matches } from 'class-validator';
import { BOOKING_STATUS_NAMES } from '../../common/constants/app.constants.js';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto.js';

export class BookingListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: BOOKING_STATUS_NAMES,
    example: 'pending',
    description: 'Filter bookings by status',
  })
  @IsOptional()
  @IsIn(BOOKING_STATUS_NAMES)
  status?: string;
}

export class AdminBookingListQueryDto extends BookingListQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Filter bookings by band ID',
  })
  @IsOptional()
  @IsUUID()
  bandId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Filter bookings by user ID',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    example: '2026-12-01',
    pattern: '^\\d{4}-\\d{2}-\\d{2}$',
    description: 'Filter bookings from this date',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fromDate?: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    pattern: '^\\d{4}-\\d{2}-\\d{2}$',
    description: 'Filter bookings until this date',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  toDate?: string;
}
