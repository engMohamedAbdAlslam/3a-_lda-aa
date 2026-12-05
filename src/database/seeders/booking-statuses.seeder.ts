import type { EntityManager } from 'typeorm';
import { BOOKING_STATUS_NAMES } from '../../common/constants/app.constants.js';
import { BookingStatus } from '../../booking-statuses/entities/booking-status.entity.js';

export const BOOKING_STATUS_SEED_NAMES = BOOKING_STATUS_NAMES;

export async function seedBookingStatuses(
  manager: EntityManager,
): Promise<BookingStatus[]> {
  const repository = manager.getRepository(BookingStatus);
  const statuses: BookingStatus[] = [];

  for (const name of BOOKING_STATUS_SEED_NAMES) {
    let status = await repository.findOne({ where: { name } });

    if (!status) {
      status = await repository.save(
        repository.create({ name }),
      );
    }

    statuses.push(status);
  }

  return statuses;
}
