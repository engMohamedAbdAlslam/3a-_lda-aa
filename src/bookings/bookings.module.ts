import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Addon } from '../bands/entities/addon.entity.js';
import { Band } from '../bands/entities/band.entity.js';
import { BandPackage } from '../bands/entities/band-package.entity.js';
import { Song } from '../bands/entities/song.entity.js';
import { BookingStatus } from '../booking-statuses/entities/booking-status.entity.js';
import { EventType } from '../event-types/entities/event-type.entity.js';
import { Availability } from '../integrations/bands/availability.entity.js';
import { realBandsGatewayProvider } from '../integrations/bands/real-bands.gateway.js';
import { Payment } from '../payments/entities/payment.entity.js';
import { RolesModule } from '../roles/roles.module.js';
import { AdminBookingsController } from './admin-bookings.controller.js';
import { BandAvailabilityController } from './band-availability.controller.js';
import { BandAvailabilityService } from './band-availability.service.js';
import { BookingExpiryService } from './booking-expiry.service.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { Booking } from './entities/booking.entity.js';
import { BookingAddon } from './entities/booking-addon.entity.js';
import { BookingSong } from './entities/booking-song.entity.js';

const bookingEntities = [Booking, BookingSong, BookingAddon, Payment, EventType, BookingStatus];
const bandsGatewayEntities = [Band, BandPackage, Song, Addon, Availability];

@Module({
  imports: [
    TypeOrmModule.forFeature([...bookingEntities, ...bandsGatewayEntities]),
    RolesModule,
  ],
  controllers: [BookingsController, AdminBookingsController, BandAvailabilityController],
  providers: [BookingsService, BandAvailabilityService, BookingExpiryService, realBandsGatewayProvider],
  exports: [TypeOrmModule.forFeature(bookingEntities), BookingsService],
})
export class BookingsModule {}
