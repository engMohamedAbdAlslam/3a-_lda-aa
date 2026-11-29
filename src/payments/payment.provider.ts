export interface PaymentProvider {
  charge(amount: number, bookingId: string): Promise<{
    providerReference: string;
    success: boolean;
  }>;
}

export const PAYMENT_PROVIDER = 'PAYMENT_PROVIDER';