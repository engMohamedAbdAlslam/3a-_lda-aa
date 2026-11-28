import { IsIn, IsOptional, IsUUID, Matches } from 'class-validator';
import { BOOKING_STATUS_NAMES } from '../../common/constants/app.constants.js';
import { PaginationQueryDto } from '../../common/pagination/pagination-query.dto.js';

export class BookingListQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(BOOKING_STATUS_NAMES)
  status?: string;
}

export class AdminBookingListQueryDto extends BookingListQueryDto {
  @IsOptional()
  @IsUUID()
  bandId?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fromDate?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  toDate?: string;
}
