import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking } from './entities/booking.entity.js';
import { BookingSong } from './entities/booking-song.entity.js';
import { BookingAddon } from './entities/booking-addon.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Booking, BookingSong, BookingAddon]),
  ],
  exports: [TypeOrmModule.forFeature([Booking, BookingSong, BookingAddon])],
})
export class BookingsModule {}
