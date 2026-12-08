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
  addCalendarDays,
  DefaultAvailabilityWindowProvider,
  formatInAppTimezone,
  getTodayInAppTimezone,
  type AvailabilityWindowProvider,
} from './availability-window.provider.js';
import type {
  AvailableSlotDto,
  BandAvailabilityDayDto,
  BandAvailabilityResponseDto,
} from './dto/band-availability-response.dto.js';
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
    startDate: string,
    packageId: string,
    now = new Date(),
  ): Promise<BandAvailabilityResponseDto> {
    if (!isValidCalendarDate(startDate)) {
      throw new BadRequestException('startDate must be a real calendar date');
    }

    const todayInAppTimezone = getTodayInAppTimezone(now, APP_TIMEZONE);
    if (startDate < todayInAppTimezone) {
      throw new BadRequestException('startDate must not be earlier than the current date in APP_TIMEZONE');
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

    const endDate = addCalendarDays(startDate, 6);
    const { startsAt: rangeStart } = this.windowProvider.getWorkingWindow(startDate);
    const { endsAt: rangeEnd } = this.windowProvider.getWorkingWindow(endDate);
    const durationMs = durationMinutes * 60_000;
    const intervalMs = SLOT_INTERVAL_MINUTES * 60_000;

    const reserved = await this.availabilityRepository
      .createQueryBuilder('availability')
      .where('availability.bandId = :bandId', { bandId })
      .andWhere('availability.startsAt < :rangeEnd', { rangeEnd })
      .andWhere('availability.endsAt > :rangeStart', { rangeStart })
      .getMany();

    const days: BandAvailabilityDayDto[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const date = addCalendarDays(startDate, offset);
      const { startsAt: windowStart, endsAt: windowEnd } = this.windowProvider.getWorkingWindow(date);
      const isToday = date === todayInAppTimezone;
      const availableSlots: AvailableSlotDto[] = [];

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
          startAt: formatInAppTimezone(candidateStart),
          endAt: formatInAppTimezone(candidateEnd),
        });
      }

      days.push({ date, availableSlots });
    }

    return { startDate, endDate, durationMinutes, days };
  }
}
