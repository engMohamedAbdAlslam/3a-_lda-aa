import { IsIn } from 'class-validator';
import { ADMIN_BOOKING_STATUS_UPDATES } from '../../common/constants/app.constants.js';

export class UpdateBookingStatusDto {
  @IsIn(ADMIN_BOOKING_STATUS_UPDATES)
  status: 'confirmed' | 'rejected' | 'completed';
}
