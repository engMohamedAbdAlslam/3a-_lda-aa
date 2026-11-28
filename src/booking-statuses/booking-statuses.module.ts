import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingStatus } from './entities/booking-status.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([BookingStatus])],
  exports: [TypeOrmModule.forFeature([BookingStatus])],
})
export class BookingStatusesModule {}
