import { IsIn } from 'class-validator';
import { PAYMENT_TYPES } from '../../common/constants/app.constants.js';

export class CreatePaymentDto {
  @IsIn(PAYMENT_TYPES)
  paymentType: (typeof PAYMENT_TYPES)[number];
}
