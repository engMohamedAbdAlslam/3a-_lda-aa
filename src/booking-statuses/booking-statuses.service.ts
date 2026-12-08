import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BookingStatus } from './entities/booking-status.entity.js';

@Injectable()
export class BookingStatusesService {
  constructor(
    @InjectRepository(BookingStatus)
    private readonly bookingStatusRepository: Repository<BookingStatus>,
  ) {}

  async findAll(): Promise<BookingStatus[]> {
    return this.bookingStatusRepository.find({
      order: { name: 'ASC' },
    });
  }
}
