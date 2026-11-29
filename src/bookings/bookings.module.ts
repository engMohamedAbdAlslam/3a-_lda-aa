import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingStatus } from '../booking-statuses/entities/booking-status.entity.js';
import { EventType } from '../event-types/entities/event-type.entity.js';
import { mockBandsGatewayProvider } from '../integrations/bands/mock-bands.gateway.js';
import { Payment } from '../payments/entities/payment.entity.js';
import { RolesModule } from '../roles/roles.module.js';
import { AdminBookingsController } from './admin-bookings.controller.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { Booking } from './entities/booking.entity.js';
import { BookingAddon } from './entities/booking-addon.entity.js';
import { BookingSong } from './entities/booking-song.entity.js';

const bookingEntities = [Booking, BookingSong, BookingAddon, Payment, EventType, BookingStatus];

@Module({
  imports: [TypeOrmModule.forFeature(bookingEntities), RolesModule],
  controllers: [BookingsController, AdminBookingsController],
  providers: [BookingsService, mockBandsGatewayProvider],
  exports: [TypeOrmModule.forFeature(bookingEntities), BookingsService],
})
export class BookingsModule {}
