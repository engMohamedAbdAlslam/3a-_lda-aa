import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Band } from '../bands/entities/band.entity.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { BandReviewsController } from './band-reviews.controller.js';
import { Review } from './entities/review.entity.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Review, Booking, Band])],
  controllers: [ReviewsController, BandReviewsController],
  providers: [ReviewsService],
  exports: [TypeOrmModule.forFeature([Review])],
})
export class ReviewsModule {}
