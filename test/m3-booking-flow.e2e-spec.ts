import { ConflictException } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { Addon } from '../src/bands/entities/addon.entity.js';
import { Song } from '../src/bands/entities/song.entity.js';
import {
  computeBookingTimes,
  decimalStringFromCents,
  depositCentsFromTotal,
  priceToCents,
} from '../src/bookings/booking.utils.js';
import type { BookingResponseDto } from '../src/bookings/dto/booking-response.dto.js';
import { Booking } from '../src/bookings/entities/booking.entity.js';
import { BookingExpiryService } from '../src/bookings/booking-expiry.service.js';
import { BookingsService } from '../src/bookings/bookings.service.js';
import { APP_TIMEZONE_OFFSET_HOURS } from '../src/common/constants/app.constants.js';
import { EventType } from '../src/event-types/entities/event-type.entity.js';
import { BANDS_GATEWAY } from '../src/integrations/bands/bands.gateway.js';
import type { BandsGateway } from '../src/integrations/bands/bands.gateway.js';
import { Availability } from '../src/integrations/bands/availability.entity.js';
import { Payment } from '../src/payments/entities/payment.entity.js';
import { PAYMENT_PROVIDER } from '../src/payments/payment.provider.js';
import { PaymentsService } from '../src/payments/payments.service.js';
import { Role } from '../src/roles/entities/role.entity.js';
import { User } from '../src/users/entities/user.entity.js';

/**
 * M3 integration tests against the real PostgreSQL database and the real
 * RealBandsGateway. They insert only rows owned by a dedicated test user and
 * delete them in afterAll, so the rest of the database is never modified.
 *
 * Writes are refused unless M3_ALLOW_DB_WRITES=true is set explicitly.
 * The database name must match M3_EXPECTED_DB_NAME (party_bands_v1 by default).
 */
const BAND_ID = 'd6265dd2-48a6-4db4-88cf-6878b69d1732';
const PACKAGE_ID = '6feefb21-d105-460c-93d7-e54b0506f7e5';
const TEST_PHONE_PREFIX = 'm3-e2e-';
const MAIN_DATE = '2031-12-10';
const CONCURRENT_DATE = '2031-12-11';
const TEST_WINDOW_START = new Date('2031-12-09T00:00:00.000Z');
const TEST_WINDOW_END = new Date('2031-12-13T00:00:00.000Z');
const TEST_TIMEOUT = 30_000;

describe.sequential(
  'M3 booking, availability and payment flow (real PostgreSQL)',
  () => {
    let app: INestApplication;
    let dataSource: DataSource;
    let bookingsService: BookingsService;
    let paymentsService: PaymentsService;
    let expiryService: BookingExpiryService;
    let gateway: BandsGateway;

    let testUserId: string;
    let testEventTypeId: string;
    let selectedSongIds: string[];
    let selectedAddonId: string;
    let expectedTotal: string;
    let expectedDeposit: string;
    let expectedTotalCents: number;
    let expectedDepositCents: number;

    let firstBooking: BookingResponseDto;
    let overlappingBooking: BookingResponseDto;
    let adjacentBooking: BookingResponseDto;
    let paymentBooking: BookingResponseDto;
    let pendingPaymentBooking: BookingResponseDto;
    let expiryBooking: BookingResponseDto;
    let stalePendingBooking: BookingResponseDto;

    const chargeMock = vi.fn();
    const paymentProvider = { charge: chargeMock };

    function delay(milliseconds: number): Promise<void> {
      return new Promise((resolve) => setTimeout(resolve, milliseconds));
    }

    async function cleanupTestUsers(): Promise<void> {
      if (!dataSource?.isInitialized) {
        return;
      }

      await dataSource.transaction(async (manager) => {
        await manager.query(
          'DELETE FROM bookings WHERE user_id IN (SELECT id FROM users WHERE phone LIKE $1)',
          [`${TEST_PHONE_PREFIX}%`],
        );
        await manager.query('DELETE FROM users WHERE phone LIKE $1', [
          `${TEST_PHONE_PREFIX}%`,
        ]);
      });
    }

    async function createBooking(
      startTime: string,
      eventDate = MAIN_DATE,
    ): Promise<BookingResponseDto> {
      return bookingsService.create(testUserId, {
        bookingType: 'package',
        bandId: BAND_ID,
        packageId: PACKAGE_ID,
        eventTypeId: testEventTypeId,
        eventDate,
        startTime,
        guestCount: 60,
        venueType: 'Hall',
        venueAddress: 'M3 integration test venue',
        songIds: selectedSongIds,
        addons: [{ addonId: selectedAddonId, quantity: 1 }],
      });
    }

    async function readStatus(bookingId: string): Promise<string> {
      const booking = await dataSource.getRepository(Booking).findOne({
        where: { id: bookingId },
        relations: { status: true },
      });

      if (!booking?.status) {
        throw new Error(`Booking ${bookingId} has no status`);
      }

      return booking.status.name;
    }

    async function findAvailability(
      bookingId: string,
    ): Promise<Availability | null> {
      return dataSource
        .getRepository(Availability)
        .findOne({ where: { bookingId } });
    }

    async function countPayments(bookingId: string): Promise<number> {
      return dataSource.getRepository(Payment).count({ where: { bookingId } });
    }

    async function waitForAdvisoryLock(
      timeoutMilliseconds = 5_000,
    ): Promise<boolean> {
      const deadline = Date.now() + timeoutMilliseconds;

      while (Date.now() < deadline) {
        const rows: Array<{ count: number }> = await dataSource.query(
          `SELECT count(*)::int AS count
         FROM pg_stat_activity
         WHERE wait_event_type = 'Lock'
           AND wait_event = 'advisory'
           AND query ILIKE '%pg_advisory_xact_lock%'`,
        );

        if (rows[0].count > 0) {
          return true;
        }

        await delay(50);
      }

      return false;
    }

    beforeAll(async () => {
      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(PAYMENT_PROVIDER)
        .useValue(paymentProvider)
        .compile();

      app = moduleFixture.createNestApplication();
      await app.init();

      dataSource = app.get(DataSource);
      bookingsService = app.get(BookingsService);
      paymentsService = app.get(PaymentsService);
      expiryService = app.get(BookingExpiryService);
      gateway = app.get<BandsGateway>(BANDS_GATEWAY);

      if (process.env.M3_ALLOW_DB_WRITES !== 'true') {
        throw new Error(
          'Refusing to run M3 write tests: set M3_ALLOW_DB_WRITES=true explicitly',
        );
      }

      const [databaseRow] = await dataSource.query(
        'SELECT current_database() AS name',
      );
      const databaseName = databaseRow.name as string;
      const expectedDatabase =
        process.env.M3_EXPECTED_DB_NAME ?? 'party_bands_v1';

      if (databaseName !== expectedDatabase) {
        throw new Error(
          `Refusing to run M3 write tests on ${databaseName}; expected ${expectedDatabase}`,
        );
      }

      console.log(`[M3] database=${databaseName} writes=true`);

      await cleanupTestUsers();

      const conflicts: Array<{ count: number }> = await dataSource.query(
        `SELECT count(*)::int AS count
       FROM availability
       WHERE band_id = $1
         AND starts_at < $2
         AND ends_at > $3`,
        [BAND_ID, TEST_WINDOW_END, TEST_WINDOW_START],
      );

      if (conflicts[0].count !== 0) {
        throw new Error('M3 test window already has availability rows');
      }

      const bandPackage = await gateway.getPackage(PACKAGE_ID);

      if (!bandPackage) {
        throw new Error(`Package ${PACKAGE_ID} was not found`);
      }

      if (bandPackage.bandId !== BAND_ID || !bandPackage.isActive) {
        throw new Error('The demo package is not the expected active package');
      }

      const songs = await dataSource.getRepository(Song).find({
        where: { bandId: BAND_ID },
        order: { id: 'ASC' },
      });
      const addons = await dataSource.getRepository(Addon).find({
        where: { bandId: BAND_ID, isActive: true },
        order: { id: 'ASC' },
      });

      if (songs.length === 0 || addons.length === 0) {
        throw new Error(
          'The test band needs at least one song and one active addon',
        );
      }

      selectedSongIds = songs
        .slice(0, Math.min(2, songs.length))
        .map((song) => song.id);
      selectedAddonId = addons[0].id;

      const addonPrice = await gateway.getBandAddonPrice(
        BAND_ID,
        selectedAddonId,
      );

      if (!addonPrice) {
        throw new Error('The selected addon is not offered by the band');
      }

      expectedTotalCents =
        priceToCents(bandPackage.price) + priceToCents(addonPrice.price);
      expectedDepositCents = depositCentsFromTotal(expectedTotalCents);
      expectedTotal = decimalStringFromCents(expectedTotalCents);
      expectedDeposit = decimalStringFromCents(expectedDepositCents);

      const eventTypes = await dataSource.getRepository(EventType).find({
        take: 1,
        order: { name: 'ASC' },
      });

      if (eventTypes.length === 0) {
        throw new Error('No event type is available for the test booking');
      }

      testEventTypeId = eventTypes[0].id;

      const userRole = await dataSource
        .getRepository(Role)
        .findOne({ where: { name: 'user' } });

      if (!userRole) {
        throw new Error('The user role is missing');
      }

      const testUser = await dataSource.getRepository(User).save({
        fullName: 'M3 E2E User',
        phone: `${TEST_PHONE_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        passwordHash: 'm3-not-used',
        roleId: userRole.id,
        isActive: true,
      });

      testUserId = testUser.id;
      console.log(
        `[M3] test user=${testUserId} package=${PACKAGE_ID} songs=${selectedSongIds.length} addon=${selectedAddonId}`,
      );
    }, TEST_TIMEOUT);

    beforeEach(() => {
      chargeMock.mockReset();
      chargeMock.mockResolvedValue({
        providerReference: 'm3-default',
        success: true,
      });
    });

    afterAll(async () => {
      let cleanupError: unknown;

      try {
        if (dataSource?.isInitialized) {
          await cleanupTestUsers();

          const [remaining] = await dataSource.query(
            `SELECT
             (SELECT count(*)::int FROM users WHERE phone LIKE $1) AS users,
             (SELECT count(*)::int FROM bookings b
                JOIN users u ON u.id = b.user_id
                WHERE u.phone LIKE $1) AS bookings,
             (SELECT count(*)::int FROM availability a
                WHERE a.booking_id IN (
                  SELECT b.id FROM bookings b
                  JOIN users u ON u.id = b.user_id
                  WHERE u.phone LIKE $1
                )) AS availability`,
            [`${TEST_PHONE_PREFIX}%`],
          );

          console.log('[M3] cleanup remaining', remaining);
        }
      } catch (error) {
        cleanupError = error;
      }

      try {
        if (app) {
          await app.close();
        }
      } catch (error) {
        cleanupError ??= error;
      }

      if (cleanupError) {
        throw cleanupError;
      }
    }, TEST_TIMEOUT);

    it(
      'creates a valid pending booking with the demo package and the fixed 20% deposit',
      async () => {
        firstBooking = await createBooking('15:00');

        expect(firstBooking.status).toBe('pending');
        expect(firstBooking.bandId).toBe(BAND_ID);
        expect(firstBooking.packageId).toBe(PACKAGE_ID);
        expect(firstBooking.durationMinutes).toBe(120);
        expect(firstBooking.totalPrice).toBe(expectedTotal);
        expect(firstBooking.depositAmount).toBe(expectedDeposit);
        expect(expectedDepositCents).toBe(Math.round(expectedTotalCents * 0.2));

        const stored = await dataSource
          .getRepository(Booking)
          .findOne({ where: { id: firstBooking.id } });

        expect(stored).not.toBeNull();
        expect(stored?.bandId).toBe(BAND_ID);

        console.log('[M3] booking created', {
          id: firstBooking.id,
          totalPrice: firstBooking.totalPrice,
          depositAmount: firstBooking.depositAmount,
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'creates a second pending booking for the same overlapping slot before either is confirmed',
      async () => {
        overlappingBooking = await createBooking('15:00');

        expect(overlappingBooking.status).toBe('pending');
        expect(await findAvailability(overlappingBooking.id)).toBeNull();
      },
      TEST_TIMEOUT,
    );

    it(
      'approves the first booking into awaiting_deposit and creates an availability hold linked to its id',
      async () => {
        const approved = await bookingsService.changeStatus(
          firstBooking.id,
          'awaiting_deposit',
        );

        expect(approved.status).toBe('awaiting_deposit');
        expect(approved.depositDueAt).toBeInstanceOf(Date);
        expect(approved.depositDueAt!.getTime()).toBeGreaterThan(Date.now());

        const row = await findAvailability(firstBooking.id);

        expect(row).not.toBeNull();

        if (!row) {
          throw new Error('Availability row was not created');
        }

        const times = computeBookingTimes(MAIN_DATE, '15:00', 120);

        expect(row.bandId).toBe(BAND_ID);
        expect(row.startsAt.getTime()).toBe(times.startsAt.getTime());
        expect(row.endsAt.getTime()).toBe(times.endsAt.getTime());

        console.log('[M3] availability hold created', {
          bookingId: firstBooking.id,
          availabilityId: row.id,
          depositDueAt: approved.depositDueAt!.toISOString(),
          startsAt: row.startsAt.toISOString(),
          endsAt: row.endsAt.toISOString(),
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'rejects the overlapping approval with ConflictException and rolls its status back to pending',
      async () => {
        await expect(
          bookingsService.changeStatus(overlappingBooking.id, 'awaiting_deposit'),
        ).rejects.toBeInstanceOf(ConflictException);

        const status = await readStatus(overlappingBooking.id);

        expect(status).toBe('pending');
        expect(await findAvailability(overlappingBooking.id)).toBeNull();

        console.log('[M3] overlapping approval rejected and rolled back', {
          bookingId: overlappingBooking.id,
          status,
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'allows an adjacent booking whose start equals the first booking end',
      async () => {
        adjacentBooking = await createBooking('17:00');

        const approved = await bookingsService.changeStatus(
          adjacentBooking.id,
          'awaiting_deposit',
        );

        expect(approved.status).toBe('awaiting_deposit');

        const firstRow = await findAvailability(firstBooking.id);
        const adjacentRow = await findAvailability(adjacentBooking.id);

        expect(firstRow).not.toBeNull();
        expect(adjacentRow).not.toBeNull();

        if (!firstRow || !adjacentRow) {
          throw new Error('Adjacent availability rows were not created');
        }

        expect(firstRow.endsAt.getTime()).toBe(adjacentRow.startsAt.getTime());

        const total = await dataSource.getRepository(Availability).count({
          where: { bookingId: In([firstBooking.id, adjacentBooking.id]) },
        });

        expect(total).toBe(2);

        console.log('[M3] adjacent reservations allowed', {
          firstEndsAt: firstRow.endsAt.toISOString(),
          adjacentStartsAt: adjacentRow.startsAt.toISOString(),
          rows: total,
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'deletes only the cancelled booking availability row',
      async () => {
        const cancelled = await bookingsService.changeStatus(
          firstBooking.id,
          'cancelled',
          testUserId,
          'user',
        );

        expect(cancelled.status).toBe('cancelled');
        expect(await findAvailability(firstBooking.id)).toBeNull();
        expect(await findAvailability(adjacentBooking.id)).not.toBeNull();

        console.log('[M3] availability released on cancellation', {
          bookingId: firstBooking.id,
          remainingForAdjacent: Boolean(
            await findAvailability(adjacentBooking.id),
          ),
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'records a successful deposit and confirms the booking without reserving the slot again',
      async () => {
        chargeMock.mockResolvedValue({
          providerReference: 'm3-paid-ref',
          success: true,
        });

        const availabilityBefore = await findAvailability(adjacentBooking.id);
        const payment = await paymentsService.create(
          testUserId,
          adjacentBooking.id,
          { paymentType: 'deposit' },
        );

        expect(payment.status).toBe('paid');
        expect(payment.amount).toBe(expectedDeposit);
        expect(payment.paidAt).toBeInstanceOf(Date);
        expect(payment.providerReference).toBe('m3-paid-ref');
        expect(await readStatus(adjacentBooking.id)).toBe('confirmed');

        const availabilityAfter = await findAvailability(adjacentBooking.id);
        expect(availabilityAfter?.id).toBe(availabilityBefore?.id);

        console.log('[M3] deposit confirmed booking', {
          bookingId: adjacentBooking.id,
          paymentStatus: payment.status,
          amount: payment.amount,
          bookingStatus: await readStatus(adjacentBooking.id),
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'rejects a second deposit after the first one succeeded',
      async () => {
        const error = await paymentsService
          .create(testUserId, adjacentBooking.id, { paymentType: 'deposit' })
          .catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ConflictException);
        expect((error as ConflictException).getResponse()).toMatchObject({
          code: 'DEPOSIT_ALREADY_PAID',
        });

        console.log('[M3] duplicate deposit rejected', {
          bookingId: adjacentBooking.id,
          bookingStatus: await readStatus(adjacentBooking.id),
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'charges only the remaining balance on the confirmed booking',
      async () => {
        chargeMock.mockResolvedValue({
          providerReference: 'm3-balance-ref',
          success: true,
        });

        const payment = await paymentsService.create(
          testUserId,
          adjacentBooking.id,
          { paymentType: 'full' },
        );

        expect(payment.status).toBe('paid');
        expect(payment.amount).toBe(
          decimalStringFromCents(expectedTotalCents - expectedDepositCents),
        );
        expect(await readStatus(adjacentBooking.id)).toBe('confirmed');

        console.log('[M3] balance payment', {
          bookingId: adjacentBooking.id,
          paymentStatus: payment.status,
          amount: payment.amount,
          bookingStatus: await readStatus(adjacentBooking.id),
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'records a failed payment without changing the awaiting_deposit status',
      async () => {
        paymentBooking = await createBooking('19:00');

        expect(paymentBooking.status).toBe('pending');

        const approved = await bookingsService.changeStatus(
          paymentBooking.id,
          'awaiting_deposit',
        );

        expect(approved.status).toBe('awaiting_deposit');

        chargeMock.mockResolvedValue({
          providerReference: 'm3-failed-ref',
          success: false,
        });

        const payment = await paymentsService.create(
          testUserId,
          paymentBooking.id,
          { paymentType: 'deposit' },
        );

        expect(payment.status).toBe('failed');
        expect(payment.paidAt).toBeNull();
        expect(payment.providerReference).toBe('m3-failed-ref');
        expect(await readStatus(paymentBooking.id)).toBe('awaiting_deposit');

        console.log('[M3] payment failure', {
          bookingId: paymentBooking.id,
          paymentStatus: payment.status,
          bookingStatus: await readStatus(paymentBooking.id),
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'rejects a payment attempt for a pending booking and keeps it pending',
      async () => {
        pendingPaymentBooking = await createBooking('21:00');
        chargeMock.mockClear();

        await expect(
          paymentsService.create(testUserId, pendingPaymentBooking.id, {
            paymentType: 'deposit',
          }),
        ).rejects.toBeInstanceOf(ConflictException);

        expect(chargeMock).not.toHaveBeenCalled();
        expect(await readStatus(pendingPaymentBooking.id)).toBe('pending');

        console.log('[M3] pending payment rejected', {
          bookingId: pendingPaymentBooking.id,
          bookingStatus: await readStatus(pendingPaymentBooking.id),
          chargeCalls: chargeMock.mock.calls.length,
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'rolls back the payment transaction when the provider throws',
      async () => {
        const before = await countPayments(paymentBooking.id);

        chargeMock.mockRejectedValue(new Error('m3 provider down'));

        await expect(
          paymentsService.create(testUserId, paymentBooking.id, {
            paymentType: 'deposit',
          }),
        ).rejects.toThrow('m3 provider down');

        const after = await countPayments(paymentBooking.id);
        const pending = await dataSource.getRepository(Payment).count({
          where: { bookingId: paymentBooking.id, status: 'pending' },
        });

        expect(after).toBe(before);
        expect(pending).toBe(0);
        expect(await readStatus(paymentBooking.id)).toBe('awaiting_deposit');

        console.log('[M3] payment rollback', {
          bookingId: paymentBooking.id,
          paymentsBefore: before,
          paymentsAfter: after,
          pendingPayments: pending,
          bookingStatus: await readStatus(paymentBooking.id),
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'expires an unpaid booking after its deadline and releases the hold',
      async () => {
        expiryBooking = await createBooking('13:00');
        const approved = await bookingsService.changeStatus(
          expiryBooking.id,
          'awaiting_deposit',
        );

        expect(approved.status).toBe('awaiting_deposit');
        expect(await findAvailability(expiryBooking.id)).not.toBeNull();

        await dataSource.query(
          `UPDATE bookings
           SET deposit_due_at = now() - interval '1 minute'
           WHERE id = $1`,
          [expiryBooking.id],
        );

        await expiryService.expireOverdueBookings();

        expect(await readStatus(expiryBooking.id)).toBe('expired');
        expect(await findAvailability(expiryBooking.id)).toBeNull();

        console.log('[M3] deposit expiry released hold', {
          bookingId: expiryBooking.id,
          bookingStatus: await readStatus(expiryBooking.id),
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'expires a pending booking whose event already started',
      async () => {
        stalePendingBooking = await createBooking('09:00');

        await dataSource.query(
          `UPDATE bookings
           SET event_date = ((now() AT TIME ZONE 'UTC'
             - make_interval(hours => $2))::date - 1)
           WHERE id = $1`,
          [stalePendingBooking.id, APP_TIMEZONE_OFFSET_HOURS],
        );

        await expiryService.expireOverdueBookings();

        expect(await readStatus(stalePendingBooking.id)).toBe('expired');
        expect(await findAvailability(stalePendingBooking.id)).toBeNull();

        console.log('[M3] stale pending expired', {
          bookingId: stalePendingBooking.id,
          bookingStatus: await readStatus(stalePendingBooking.id),
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'computes the pending expiry instant exactly like computeBookingTimes',
      async () => {
        const cases = [
          {
            eventDate: '2031-12-10',
            startTime: '15:00',
            durationMinutes: 120,
            now: new Date('2031-12-10T11:59:59.000Z'),
          },
          {
            eventDate: '2031-12-10',
            startTime: '15:00',
            durationMinutes: 120,
            now: new Date('2031-12-10T12:00:00.000Z'),
          },
          {
            eventDate: '2031-12-10',
            startTime: '23:30',
            durationMinutes: 180,
            now: new Date('2031-12-10T20:29:59.000Z'),
          },
          {
            eventDate: '2031-12-10',
            startTime: '23:30',
            durationMinutes: 180,
            now: new Date('2031-12-10T20:30:00.000Z'),
          },
          {
            eventDate: '2031-12-10',
            startTime: '00:00',
            durationMinutes: 60,
            now: new Date('2031-12-09T20:59:59.000Z'),
          },
        ];

        for (const testCase of cases) {
          const [row]: Array<{ starts_at: Date; expired: boolean }> =
            await dataSource.query(
              `SELECT
                 (((($1::date + $2::time) AT TIME ZONE 'UTC')
                   - make_interval(hours => $3))) AS starts_at,
                 (((($1::date + $2::time) AT TIME ZONE 'UTC')
                   - make_interval(hours => $3))) <= $4::timestamptz AS expired`,
              [
                testCase.eventDate,
                testCase.startTime,
                APP_TIMEZONE_OFFSET_HOURS,
                testCase.now,
              ],
            );

          const times = computeBookingTimes(
            testCase.eventDate,
            testCase.startTime,
            testCase.durationMinutes,
          );

          expect(new Date(row.starts_at).getTime()).toBe(
            times.startsAt.getTime(),
          );
          expect(row.expired).toBe(
            times.startsAt.getTime() <= testCase.now.getTime(),
          );
        }

        console.log('[M3] pending expiry SQL matches computeBookingTimes', {
          cases: cases.length,
        });
      },
      TEST_TIMEOUT,
    );

    it(
      'serializes two overlapping reservations on two independent PostgreSQL connections',
      async () => {
        const concurrentOne = await createBooking('15:00', CONCURRENT_DATE);
        const concurrentTwo = await createBooking('15:00', CONCURRENT_DATE);
        const times = computeBookingTimes(CONCURRENT_DATE, '15:00', 120);

        const firstRunner = dataSource.createQueryRunner();
        const secondRunner = dataSource.createQueryRunner();

        try {
          await firstRunner.connect();
          await secondRunner.connect();
          await firstRunner.startTransaction();
          await secondRunner.startTransaction();

          const firstPidRows: Array<{ pid: number }> = await firstRunner.query(
            'SELECT pg_backend_pid() AS pid',
          );
          const secondPidRows: Array<{ pid: number }> =
            await secondRunner.query('SELECT pg_backend_pid() AS pid');

          const firstPid = firstPidRows[0].pid;
          const secondPid = secondPidRows[0].pid;

          expect(firstPid).not.toBe(secondPid);

          console.log('[M3] concurrent connections', { firstPid, secondPid });

          await gateway.reserveSlot(
            BAND_ID,
            times.startsAt,
            times.endsAt,
            concurrentOne.id,
            firstRunner.manager,
          );

          let secondSettled = false;
          const secondOutcome = gateway
            .reserveSlot(
              BAND_ID,
              times.startsAt,
              times.endsAt,
              concurrentTwo.id,
              secondRunner.manager,
            )
            .then(
              () => {
                secondSettled = true;
                return { ok: true as const };
              },
              (error: unknown) => {
                secondSettled = true;
                return { ok: false as const, error };
              },
            );

          const waitedOnAdvisoryLock = await waitForAdvisoryLock();

          expect(waitedOnAdvisoryLock).toBe(true);
          expect(secondSettled).toBe(false);

          console.log('[M3] second transaction waiting on advisory lock', {
            waitedOnAdvisoryLock,
            secondSettled,
          });

          await firstRunner.commitTransaction();

          const outcome = await secondOutcome;

          expect(outcome.ok).toBe(false);

          if (!outcome.ok) {
            expect(outcome.error).toBeInstanceOf(ConflictException);
          }

          await secondRunner.rollbackTransaction();

          const rows = await dataSource.getRepository(Availability).find({
            where: { bookingId: In([concurrentOne.id, concurrentTwo.id]) },
          });

          expect(rows).toHaveLength(1);
          expect(rows[0].bookingId).toBe(concurrentOne.id);

          console.log('[M3] concurrent reservation outcome', {
            firstCommitted: concurrentOne.id,
            secondRejected: concurrentTwo.id,
            availabilityRows: rows.length,
          });
        } finally {
          if (firstRunner.isTransactionActive) {
            await firstRunner.rollbackTransaction().catch(() => undefined);
          }
          if (secondRunner.isTransactionActive) {
            await secondRunner.rollbackTransaction().catch(() => undefined);
          }
          await firstRunner.release().catch(() => undefined);
          await secondRunner.release().catch(() => undefined);
        }
      },
      TEST_TIMEOUT,
    );
  },
);
