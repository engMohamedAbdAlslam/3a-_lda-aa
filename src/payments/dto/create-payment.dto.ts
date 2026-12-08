import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { PAYMENT_TYPES } from '../../common/constants/app.constants.js';

export class CreatePaymentDto {
  @ApiProperty({
    enum: PAYMENT_TYPES,
    example: 'deposit',
    description: 'Payment type',
  })
  @IsIn(PAYMENT_TYPES)
  paymentType: (typeof PAYMENT_TYPES)[number];
}
