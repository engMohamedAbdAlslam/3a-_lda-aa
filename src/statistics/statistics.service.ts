import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Band } from '../bands/entities/band.entity.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { Review } from '../reviews/entities/review.entity.js';
import { User } from '../users/entities/user.entity.js';
import { HomeStatisticsResponseDto } from './dto/home-statistics-response.dto.js';

const CUSTOMER_ROLE_NAME = 'user';

@Injectable()
export class StatisticsService {
  constructor(
    @InjectRepository(Band)
    private readonly bandsRepository: Repository<Band>,
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
    @InjectRepository(Review)
    private readonly reviewsRepository: Repository<Review>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async getHomeStatistics(): Promise<HomeStatisticsResponseDto> {
    const [totalBands, totalBookings, totalCustomers, rating] =
      await Promise.all([
        this.bandsRepository.count(),
        this.bookingsRepository.count(),
        this.usersRepository
          .createQueryBuilder('user')
          .innerJoin('user.role', 'role')
          .where('role.name = :roleName', { roleName: CUSTOMER_ROLE_NAME })
          .getCount(),
        this.reviewsRepository
          .createQueryBuilder('review')
          .select('ROUND(AVG(review.rating), 1)', 'average')
          .getRawOne<{ average: string | null }>(),
      ]);

    const average = rating?.average;

    return {
      totalBands,
      totalBookings,
      totalCustomers,
      averageRating: average === null || average === undefined ? 0 : Number(average),
    };
  }
}
