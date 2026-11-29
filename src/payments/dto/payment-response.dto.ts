import {
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
} from '../../common/constants/app.constants.js';

export interface PaymentResponseDto {
  id: string;
  bookingId: string;
  amount: string;
  paymentType: (typeof PAYMENT_TYPES)[number];
  status: (typeof PAYMENT_STATUSES)[number];
  providerReference: string | null;
  paidAt: Date | null;
  createdAt: Date;
}
