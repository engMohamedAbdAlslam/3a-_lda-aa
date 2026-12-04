import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Band } from '../bands/entities/band.entity.js';
import { BandPackage } from '../bands/entities/band-package.entity.js';
import {
  APP_TIMEZONE,
  SLOT_INTERVAL_MINUTES,
} from '../common/constants/app.constants.js';
import { Availability } from '../integrations/bands/availability.entity.js';
import {
  DefaultAvailabilityWindowProvider,
  formatInAppTimezone,
  getTodayInAppTimezone,
  type AvailabilityWindowProvider,
} from './availability-window.provider.js';
import type { BandAvailabilityResponseDto } from './dto/band-availability-response.dto.js';
import { isValidCalendarDate } from './booking.utils.js';

@Injectable()
export class BandAvailabilityService {
  private readonly windowProvider: AvailabilityWindowProvider = new DefaultAvailabilityWindowProvider();

  constructor(
    @InjectRepository(Band)
    private readonly bandsRepository: Repository<Band>,
    @InjectRepository(BandPackage)
    private readonly packagesRepository: Repository<BandPackage>,
    @InjectRepository(Availability)
    private readonly availabilityRepository: Repository<Availability>,
  ) {}

  async getAvailability(
    bandId: string,
    date: string,
    packageId: string,
    now = new Date(),
  ): Promise<BandAvailabilityResponseDto> {
    if (!isValidCalendarDate(date)) {
      throw new BadRequestException('date must be a real calendar date');
    }

    const band = await this.bandsRepository.findOne({ where: { id: bandId } });
    if (!band) {
      throw new NotFoundException('Band not found');
    }

    const bandPackage = await this.packagesRepository.findOne({ where: { id: packageId } });
    if (!bandPackage) {
      throw new NotFoundException('Package not found');
    }
    if (bandPackage.bandId !== bandId) {
      throw new BadRequestException('packageId does not belong to the band');
    }
    if (!bandPackage.isActive) {
      throw new BadRequestException('Package is not active');
    }

    const durationMinutes = bandPackage.durationMinutes;
    if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
      throw new BadRequestException('Package duration is invalid');
    }

    const { startsAt: windowStart, endsAt: windowEnd } = this.windowProvider.getWorkingWindow(date);
    const durationMs = durationMinutes * 60_000;
    const intervalMs = SLOT_INTERVAL_MINUTES * 60_000;

    const reserved = await this.availabilityRepository
      .createQueryBuilder('availability')
      .where('availability.bandId = :bandId', { bandId })
      .andWhere('availability.startsAt < :windowEnd', { windowEnd })
      .andWhere('availability.endsAt > :windowStart', { windowStart })
      .getMany();

    const isToday = date === getTodayInAppTimezone(now, APP_TIMEZONE);
    const availableSlots: BandAvailabilityResponseDto['availableSlots'] = [];

    for (
      let candidateStartMs = windowStart.getTime();
      candidateStartMs + durationMs <= windowEnd.getTime();
      candidateStartMs += intervalMs
    ) {
      const candidateStart = new Date(candidateStartMs);
      const candidateEnd = new Date(candidateStartMs + durationMs);

      if (isToday && candidateStart.getTime() <= now.getTime()) {
        continue;
      }

      const overlaps = reserved.some(
        (slot) =>
          candidateStart.getTime() < slot.endsAt.getTime() &&
          candidateEnd.getTime() > slot.startsAt.getTime(),
      );
      if (overlaps) {
        continue;
      }

      availableSlots.push({
        startsAt: formatInAppTimezone(candidateStart),
        endsAt: formatInAppTimezone(candidateEnd),
      });
    }

    return { date, durationMinutes, availableSlots };
  }
}
