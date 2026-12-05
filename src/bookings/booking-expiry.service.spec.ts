import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { DataSource, EntityManager } from 'typeorm';
import { BookingStatus } from '../booking-statuses/entities/booking-status.entity.js';
import {
  APP_TIMEZONE,
  BOOKING_STATUS,
} from '../common/constants/app.constants.js';
import { Availability } from '../integrations/bands/availability.entity.js';
import { BookingExpiryService } from './booking-expiry.service.js';

const STATUS_IDS = {
  pending: 'status-pending',
  awaiting_deposit: 'status-awaiting',
  expired: 'status-expired',
};

describe('BookingExpiryService', () => {
  let service: BookingExpiryService;
  let enabled: string | undefined;
  let lockAcquired: boolean;
  let depositBatches: string[][];
  let pendingBatches: string[][];
  const statuses = [
    { id: STATUS_IDS.pending, name: BOOKING_STATUS.pending },
    { id: STATUS_IDS.awaiting_deposit, name: BOOKING_STATUS.awaitingDeposit },
    { id: STATUS_IDS.expired, name: BOOKING_STATUS.expired },
  ];

  const availabilityDelete = vi.fn();
  const manager = {
    query: vi.fn(),
    getRepository: vi.fn((entity: unknown) => {
      if (entity === BookingStatus) {
        return { find: vi.fn(async () => statuses) };
      }
      if (entity === Availability) {
        return { delete: availabilityDelete };
      }
      throw new Error('Unexpected repository');
    }),
  } as unknown as EntityManager;

  const dataSource = {
    transaction: vi.fn(async (callback: (manager: EntityManager) => unknown) =>
      callback(manager),
    ),
  } as unknown as DataSource;

  const configService = {
    get: vi.fn((key: string) =>
      key === 'EXPIRY_ENABLED' ? enabled : undefined,
    ),
  } as unknown as ConfigService;

  function sqlOf(call: number): string {
    return String(vi.mocked(manager.query).mock.calls[call][0]);
  }

  function paramsOf(call: number): unknown[] {
    return (vi.mocked(manager.query).mock.calls[call][1] as unknown[]) ?? [];
  }

  beforeEach(() => {
    vi.clearAllMocks();
    enabled = undefined;
    lockAcquired = true;
    depositBatches = [];
    pendingBatches = [];

    vi.mocked(manager.query).mockImplementation(
      async (sql: string, params?: unknown[]) => {
        if (String(sql).includes('pg_try_advisory_xact_lock')) {
          return [{ locked: lockAcquired }];
        }
        if (String(sql).includes('deposit_due_at < now()')) {
          return (depositBatches.shift() ?? []).map((id) => ({ id }));
        }
        if (String(sql).includes('AT TIME ZONE')) {
          expect(params?.[2]).toBe(APP_TIMEZONE);
          return (pendingBatches.shift() ?? []).map((id) => ({ id }));
        }
        throw new Error(`Unexpected query: ${String(sql)}`);
      },
    );

    service = new BookingExpiryService(dataSource, configService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does nothing when EXPIRY_ENABLED is false', async () => {
    enabled = 'false';

    await service.expireOverdueBookings();

    expect(dataSource.transaction).not.toHaveBeenCalled();
    expect(manager.query).not.toHaveBeenCalled();
  });

  it.each(['true', '1', 'yes', 'on', 'TRUE', ''])(
    'runs when EXPIRY_ENABLED is %j',
    async (value) => {
      enabled = value;

      await service.expireOverdueBookings();

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    },
  );

  it('skips the run when another instance holds the advisory lock', async () => {
    lockAcquired = false;

    await service.expireOverdueBookings();

    expect(manager.query).toHaveBeenCalledTimes(1);
    expect(sqlOf(0)).toContain('pg_try_advisory_xact_lock');
    expect(availabilityDelete).not.toHaveBeenCalled();
  });

  it('expires overdue deposits and releases their holds in the same transaction', async () => {
    depositBatches = [['booking-1', 'booking-2']];

    await service.expireOverdueBookings();

    const depositSql = sqlOf(1);
    expect(depositSql).toContain('deposit_due_at < now()');
    expect(depositSql).toContain('FOR UPDATE SKIP LOCKED');
    expect(paramsOf(1)).toEqual([
      STATUS_IDS.expired,
      STATUS_IDS.awaiting_deposit,
      500,
    ]);
    expect(availabilityDelete).toHaveBeenCalledTimes(1);
    const deleteArgument = availabilityDelete.mock.calls[0][0] as {
      bookingId: { value: string[] };
    };
    expect(deleteArgument.bookingId.value).toEqual(['booking-1', 'booking-2']);
  });

  it('expires stale pending bookings without releasing a hold', async () => {
    pendingBatches = [['booking-3']];

    await service.expireOverdueBookings();

    const pendingSql = sqlOf(2);
    expect(pendingSql).toContain('(event_date + start_time) AT TIME ZONE');
    expect(paramsOf(2)).toEqual([
      STATUS_IDS.expired,
      STATUS_IDS.pending,
      APP_TIMEZONE,
      500,
    ]);
    expect(availabilityDelete).not.toHaveBeenCalled();
  });

  it('keeps batching until a short batch comes back', async () => {
    depositBatches = [
      Array.from({ length: 500 }, (_value, index) => `booking-${index}`),
      ['booking-last'],
    ];

    await service.expireOverdueBookings();

    expect(availabilityDelete).toHaveBeenCalledTimes(2);
    expect(paramsOf(1)).toContain(STATUS_IDS.awaiting_deposit);
    const pendingCall = vi
      .mocked(manager.query)
      .mock.calls.findIndex(([sql]) => String(sql).includes('AT TIME ZONE'));
    expect(pendingCall).toBe(3);
  });

  it('logs and swallows failures so the cron keeps running', async () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    vi.mocked(manager.query).mockRejectedValueOnce(new Error('database down'));

    await expect(service.expireOverdueBookings()).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledWith(
      'Booking expiry run failed',
      expect.stringContaining('database down'),
    );
  });

  it('logs an error instead of throwing when a status row is missing', async () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    vi.mocked(manager.getRepository).mockReturnValueOnce({
      find: vi.fn(async () => statuses.slice(0, 1)),
    } as never);

    await service.expireOverdueBookings();

    expect(log).toHaveBeenCalledWith(
      'Booking expiry run failed',
      expect.stringContaining('awaiting_deposit'),
    );
    expect(availabilityDelete).not.toHaveBeenCalled();
  });
});
