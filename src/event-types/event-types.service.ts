import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventType } from './entities/event-type.entity.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { CreateEventTypeDto } from './dto/create-event-type.dto.js';
import { UpdateEventTypeDto } from './dto/update-event-type.dto.js';

@Injectable()
export class EventTypesService {
  constructor(
    @InjectRepository(EventType)
    private readonly eventTypeRepository: Repository<EventType>,
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
  ) {}

  async findAll(): Promise<EventType[]> {
    return this.eventTypeRepository.find({
      order: { name: 'ASC' },
    });
  }

  async findOne(id: string): Promise<EventType | null> {
    return this.eventTypeRepository.findOne({ where: { id } });
  }

  async create(dto: CreateEventTypeDto): Promise<EventType> {
    const existing = await this.eventTypeRepository.findOne({
      where: { name: dto.name },
    });

    if (existing) {
      throw new ConflictException('Event type with this name already exists');
    }

    const eventType = this.eventTypeRepository.create({ name: dto.name });
    return this.eventTypeRepository.save(eventType);
  }

  async update(id: string, dto: UpdateEventTypeDto): Promise<EventType> {
    const eventType = await this.findOne(id);

    if (!eventType) {
      throw new NotFoundException('Event type not found');
    }

    if (dto.name !== undefined && dto.name !== eventType.name) {
      const existing = await this.eventTypeRepository.findOne({
        where: { name: dto.name },
      });

      if (existing && existing.id !== id) {
        throw new ConflictException('Event type with this name already exists');
      }

      eventType.name = dto.name;
    }

    return this.eventTypeRepository.save(eventType);
  }

  async remove(id: string): Promise<void> {
    const eventType = await this.findOne(id);

    if (!eventType) {
      throw new NotFoundException('Event type not found');
    }

    const usedInBookings = await this.bookingRepository.findOne({
      where: { eventTypeId: id },
    });

    if (usedInBookings) {
      throw new ConflictException(
        'Cannot delete event type because it is used in existing bookings',
      );
    }

    await this.eventTypeRepository.remove(eventType);
  }
}

