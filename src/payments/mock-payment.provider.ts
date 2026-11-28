import { Injectable } from '@nestjs/common';
import { PaymentProvider, PAYMENT_PROVIDER } from './payment.provider.js';

@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  async charge(amount: number, bookingId: string) {
    return {
      providerReference: `mock-ref-${bookingId}-${Date.now()}`,
      success: true,
    };
  }
}

export const mockPaymentProviderProvider = {
  provide: PAYMENT_PROVIDER,
  useClass: MockPaymentProvider,
};