import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Review } from './entities/review.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Review])],
  exports: [TypeOrmModule.forFeature([Review])],
})
export class ReviewsModule {}
