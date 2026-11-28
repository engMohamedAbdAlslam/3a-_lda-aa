import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking } from '../bookings/entities/booking.entity.js';
import { MockPaymentProvider } from './mock-payment.provider.js';
import { Payment } from './entities/payment.entity.js';
import { PAYMENT_PROVIDER } from './payment.provider.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Payment, Booking])],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    { provide: PAYMENT_PROVIDER, useClass: MockPaymentProvider },
  ],
  exports: [TypeOrmModule.forFeature([Payment, Booking]), PaymentsService],
})
export class PaymentsModule {}
