import { ApiProperty } from '@nestjs/swagger';
import {
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
} from '../../common/constants/app.constants.js';

export class PaymentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  bookingId: string;

  @ApiProperty({ example: '255.00' })
  amount: string;

  @ApiProperty({ enum: PAYMENT_TYPES })
  paymentType: (typeof PAYMENT_TYPES)[number];

  @ApiProperty({ enum: PAYMENT_STATUSES })
  status: (typeof PAYMENT_STATUSES)[number];

  @ApiProperty({ nullable: true, example: 'PAY-123456' })
  providerReference: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  paidAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}
