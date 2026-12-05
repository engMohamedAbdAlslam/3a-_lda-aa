import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { ADMIN_BOOKING_STATUS_UPDATES } from '../../common/constants/app.constants.js';

export class UpdateBookingStatusDto {
  @ApiProperty({
    enum: ADMIN_BOOKING_STATUS_UPDATES,
    example: 'awaiting_deposit',
  })
  @IsIn(ADMIN_BOOKING_STATUS_UPDATES)
  status: 'awaiting_deposit' | 'rejected' | 'completed';
}
