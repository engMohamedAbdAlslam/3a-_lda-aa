import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource, EntityManager, In } from 'typeorm';
import { BookingStatus } from '../booking-statuses/entities/booking-status.entity.js';
import {
  APP_TIMEZONE,
  BOOKING_STATUS,
} from '../common/constants/app.constants.js';
import { Availability } from '../integrations/bands/availability.entity.js';
import { Booking } from './entities/booking.entity.js';

const EXPIRY_LOCK_KEY = 'bookings:expire-overdue';
const EXPIRY_BATCH_SIZE = 500;

interface ExpiredRow {
  id: string;
}

/**
 * Expires bookings whose deposit deadline passed, and stale pending bookings
 * whose event already started.
 *
 * Every tick runs in one transaction guarded by a PostgreSQL advisory lock, so
 * several instances can run the cron without double-expiring a booking.
 */
@Injectable()
export class BookingExpiryService {
  private readonly logger = new Logger(BookingExpiryService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async expireOverdueBookings(): Promise<void> {
    if (!this.isEnabled()) {
      return;
    }

    try {
      const result = await this.dataSource.transaction(async (manager) => {
        const lockedRows = await manager.query<Array<{ locked: boolean }>>(
          'SELECT pg_try_advisory_xact_lock(hashtextextended($1::text, 0)) AS locked',
          [EXPIRY_LOCK_KEY],
        );

        if (!lockedRows[0]?.locked) {
          return null;
        }

        const statuses = await manager.getRepository(BookingStatus).find({
          where: {
            name: In([
              BOOKING_STATUS.pending,
              BOOKING_STATUS.awaitingDeposit,
              BOOKING_STATUS.expired,
            ]),
          },
        });

        const statusId = (name: string): string => {
          const status = statuses.find((candidate) => candidate.name === name);

          if (!status) {
            throw new Error(`Booking status ${name} is missing`);
          }

          return status.id;
        };

        const pendingId = statusId(BOOKING_STATUS.pending);
        const awaitingDepositId = statusId(BOOKING_STATUS.awaitingDeposit);
        const expiredId = statusId(BOOKING_STATUS.expired);

        const expiredDeposits = await this.expireDeposits(
          manager,
          awaitingDepositId,
          expiredId,
        );
        const expiredPendings = await this.expirePendings(
          manager,
          pendingId,
          expiredId,
        );

        return {
          expiredDeposits,
          expiredPendings,
        };
      });

      if (result === null) {
        this.logger.debug('Skipped: another instance holds the expiry lock');
        return;
      }

      if (result.expiredDeposits > 0 || result.expiredPendings > 0) {
        this.logger.log(
          `Expired ${result.expiredDeposits} unpaid bookings and ${result.expiredPendings} stale pending bookings`,
        );
      }
    } catch (error) {
      this.logger.error(
        'Booking expiry run failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private isEnabled(): boolean {
    const raw = this.configService.get<string>('EXPIRY_ENABLED');

    if (raw === undefined) {
      return true;
    }

    return !['false', '0', 'no', 'off'].includes(raw.trim().toLowerCase());
  }

  private async expireDeposits(
    manager: EntityManager,
    awaitingDepositId: string,
    expiredId: string,
  ): Promise<number> {
    let total = 0;

    for (;;) {
      const rows = await manager.query<ExpiredRow[]>(
        `UPDATE bookings
         SET status_id = $1, updated_at = now()
         WHERE id IN (
           SELECT id
           FROM bookings
           WHERE status_id = $2
             AND deposit_due_at IS NOT NULL
             AND deposit_due_at < now()
           ORDER BY deposit_due_at
           LIMIT $3
           FOR UPDATE SKIP LOCKED
         )
         RETURNING id`,
        [expiredId, awaitingDepositId, EXPIRY_BATCH_SIZE],
      );

      if (rows.length === 0) {
        break;
      }

      await manager.getRepository(Availability).delete({
        bookingId: In(rows.map((row) => row.id)),
      });

      total += rows.length;

      if (rows.length < EXPIRY_BATCH_SIZE) {
        break;
      }
    }

    return total;
  }

  private async expirePendings(
    manager: EntityManager,
    pendingId: string,
    expiredId: string,
  ): Promise<number> {
    let total = 0;

    for (;;) {
      const rows = await manager.query<ExpiredRow[]>(
        `UPDATE bookings
         SET status_id = $1, updated_at = now()
         WHERE id IN (
           SELECT id
           FROM bookings
           WHERE status_id = $2
             AND (event_date + start_time) AT TIME ZONE $3 <= now()
           ORDER BY event_date, start_time
           LIMIT $4
           FOR UPDATE SKIP LOCKED
         )
         RETURNING id`,
        [expiredId, pendingId, APP_TIMEZONE, EXPIRY_BATCH_SIZE],
      );

      if (rows.length === 0) {
        break;
      }

      total += rows.length;

      if (rows.length < EXPIRY_BATCH_SIZE) {
        break;
      }
    }

    return total;
  }
}
