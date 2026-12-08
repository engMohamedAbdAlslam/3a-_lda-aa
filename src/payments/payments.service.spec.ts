import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  RequestTimeoutException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  BOOKING_STATUS,
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
} from '../common/constants/app.constants.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { BookingStatus } from '../booking-statuses/entities/booking-status.entity.js';
import { parseDecimalToCents } from '../bookings/booking.utils.js';
import { Payment } from './entities/payment.entity.js';
import { PAYMENT_PROVIDER } from './payment.provider.js';
import {
  PAYMENT_ERROR_CODES,
  PAYMENT_PROVIDER_TIMEOUT_MS,
  PaymentsService,
} from './payments.service.js';

const IDS = {
  owner: '11111111-1111-4111-8111-111111111111',
  otherUser: '12111111-1111-4111-8111-111111111111',
  admin: '13111111-1111-4111-8111-111111111111',
  band: '22222222-2222-4222-8222-222222222222',
  eventType: '44444444-4444-4444-8444-444444444444',
  confirmedStatus: '55555555-5555-4555-8555-555555555555',
  awaitingStatus: '56555555-5555-4555-8555-555555555555',
  expiredStatus: '57555555-5555-4555-8555-555555555555',
  booking: '66666666-6666-4666-8666-666666666666',
};

const DEPOSIT = PAYMENT_TYPES[0];
const FULL = PAYMENT_TYPES[1];
const PAID = PAYMENT_STATUSES[1];
const FAILED = PAYMENT_STATUSES[2];

const NOW = new Date('2030-01-02T10:00:00.000Z');
const FUTURE_DEADLINE = new Date('2030-01-03T10:00:00.000Z');

function bookingFixture(overrides: Partial<Booking> = {}): Booking {
  return {
    id: IDS.booking,
    userId: IDS.owner,
    bandId: IDS.band,
    eventTypeId: IDS.eventType,
    statusId: IDS.confirmedStatus,
    bookingType: 'custom',
    eventDate: '2030-06-15' as unknown as Date,
    startTime: '18:00' as unknown as Date,
    endTime: '21:00' as unknown as Date,
    guestCount: 100,
    durationMinutes: 180,
    venueType: 'Hall',
    venueAddress: 'Street 1',
    totalPrice: '600.00' as unknown as number,
    depositAmount: '180.00' as unknown as number,
    specialRequest: null,
    extraSongRequest: null,
    depositDueAt: FUTURE_DEADLINE,
    createdAt: new Date('2030-01-01T10:00:00.000Z'),
    updatedAt: new Date('2030-01-01T10:00:00.000Z'),
    ...overrides,
  } as Booking;
}

function paymentFixture(overrides: Partial<Payment> = {}): Payment {
  return {
    id: '99999999-9999-4999-8999-999999999999',
    bookingId: IDS.booking,
    amount: '180.00' as unknown as number,
    paymentType: DEPOSIT,
    status: PAID,
    providerReference: 'ref-existing',
    paidAt: new Date('2030-01-02T10:00:00.000Z'),
    createdAt: new Date('2030-01-02T10:00:00.000Z'),
    ...overrides,
  } as Payment;
}

function statusFor(name: string): BookingStatus {
  if (name === BOOKING_STATUS.awaitingDeposit) {
    return { id: IDS.awaitingStatus, name } as BookingStatus;
  }
  if (name === BOOKING_STATUS.expired) {
    return { id: IDS.expiredStatus, name } as BookingStatus;
  }
  return { id: IDS.confirmedStatus, name } as BookingStatus;
}

describe('PaymentsService', () => {
  let service: PaymentsService;

  const outerRepositories = {
    bookings: { findOne: vi.fn() },
    payments: { find: vi.fn() },
  };

  const managerRepositories = {
    bookings: { findOne: vi.fn(), save: vi.fn() },
    statuses: { findOne: vi.fn() },
    payments: { create: vi.fn(), save: vi.fn(), find: vi.fn() },
  };

  const readOrder: string[] = [];
  let currentStatusName: string = BOOKING_STATUS.confirmed;
  let databaseNow = NOW;
  let savedCount = 0;
  const committed: Payment[] = [];

  const manager = {
    query: vi.fn(async () => {
      readOrder.push('databaseNow');
      return [{ now: databaseNow }];
    }),
    getRepository: vi.fn((entity: unknown) => {
      if (entity === Booking) return managerRepositories.bookings;
      if (entity === BookingStatus) return managerRepositories.statuses;
      if (entity === Payment) return managerRepositories.payments;
      throw new Error('Unexpected repository');
    }),
  };

  const dataSource = {
    transaction: vi.fn(async (callback: (manager: unknown) => unknown) => {
      const snapshot = committed.map((payment) => ({ ...payment }));
      try {
        return await callback(manager);
      } catch (error) {
        committed.length = 0;
        committed.push(...snapshot);
        throw error;
      }
    }),
  };

  const provider = {
    charge: vi.fn(),
  };

  function lockBooking(booking: Booking | null) {
    managerRepositories.bookings.findOne.mockImplementation(async () => {
      readOrder.push('lock');
      return booking;
    });
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    readOrder.length = 0;
    committed.length = 0;
    savedCount = 0;
    currentStatusName = BOOKING_STATUS.confirmed;
    databaseNow = NOW;

    provider.charge.mockResolvedValue({
      providerReference: 'ref-1',
      success: true,
    });

    managerRepositories.bookings.save.mockImplementation(async (data: Booking) => {
      readOrder.push('bookingSave');
      return data;
    });
    managerRepositories.statuses.findOne.mockImplementation(async (options: any) => {
      if (options.where.name !== undefined) {
        readOrder.push('targetStatus');
        return statusFor(options.where.name);
      }
      readOrder.push('status');
      return statusFor(currentStatusName);
    });
    managerRepositories.payments.create.mockImplementation(
      (data: Record<string, unknown>) => ({ ...data }),
    );
    managerRepositories.payments.find.mockImplementation(async (options: any) => {
      readOrder.push('paidRead');
      return committed.filter(
        (payment) =>
          payment.bookingId === options.where.bookingId &&
          payment.status === options.where.status,
      );
    });
    managerRepositories.payments.save.mockImplementation(async (data: Payment) => {
      const stored = {
        ...data,
        id: data.id ?? `pay-${++savedCount}`,
        createdAt: data.createdAt ?? new Date('2030-01-02T10:00:00.000Z'),
      } as Payment;
      const index = committed.findIndex((payment) => payment.id === stored.id);
      if (index >= 0) {
        committed[index] = stored;
      } else {
        committed.push(stored);
      }
      return stored;
    });
    lockBooking(bookingFixture());

    outerRepositories.bookings.findOne.mockResolvedValue(bookingFixture());
    outerRepositories.payments.find.mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: getRepositoryToken(Payment), useValue: outerRepositories.payments },
        { provide: getRepositoryToken(Booking), useValue: outerRepositories.bookings },
        { provide: DataSource, useValue: dataSource },
        { provide: PAYMENT_PROVIDER, useValue: provider },
      ],
    }).compile();

    service = module.get(PaymentsService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('POST /bookings/:id/payments', () => {
    it('throws 404 when the booking does not exist', async () => {
      lockBooking(null);

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(provider.charge).not.toHaveBeenCalled();
    });

    it('throws 404 for another user', async () => {
      lockBooking(bookingFixture({ userId: IDS.otherUser }));

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws 404 for an admin who is not the owner', async () => {
      await expect(
        service.create(IDS.admin, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(provider.charge).not.toHaveBeenCalled();
    });

    it('throws 409 for a pending booking and names the current status', async () => {
      currentStatusName = BOOKING_STATUS.pending;

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toThrow('current status is pending');
      expect(provider.charge).not.toHaveBeenCalled();
    });

    it('throws 409 for a rejected booking', async () => {
      currentStatusName = BOOKING_STATUS.rejected;

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('throws 409 for a cancelled booking', async () => {
      currentStatusName = BOOKING_STATUS.cancelled;

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('throws 409 for a completed booking', async () => {
      currentStatusName = BOOKING_STATUS.completed;

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('throws 409 for an expired booking', async () => {
      currentStatusName = BOOKING_STATUS.expired;

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('returns the not-allowed error code for a pending booking', async () => {
      currentStatusName = BOOKING_STATUS.pending;

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toMatchObject({
        response: { code: PAYMENT_ERROR_CODES.notAllowed },
      });
    });

    it('throws 500 when the booking status row is missing', async () => {
      managerRepositories.statuses.findOne.mockResolvedValue(null);

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    });

    it('locks the booking with pessimistic_write and no relations', async () => {
      await service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT });

      expect(managerRepositories.bookings.findOne.mock.calls[0][0]).toEqual({
        where: { id: IDS.booking },
        lock: { mode: 'pessimistic_write' },
      });
    });
  });

  describe('awaiting_deposit', () => {
    beforeEach(() => {
      currentStatusName = BOOKING_STATUS.awaitingDeposit;
      lockBooking(
        bookingFixture({
          statusId: IDS.awaitingStatus,
          depositDueAt: FUTURE_DEADLINE,
        }),
      );
    });

    it('allows a deposit before the deadline and confirms the booking', async () => {
      const result = await service.create(IDS.owner, IDS.booking, {
        paymentType: DEPOSIT,
      });

      expect(result).toMatchObject({
        bookingId: IDS.booking,
        amount: '180.00',
        paymentType: DEPOSIT,
        status: PAID,
        providerReference: 'ref-1',
      });
      expect(managerRepositories.bookings.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: IDS.booking,
          statusId: IDS.confirmedStatus,
        }),
      );
    });

    it('allows a full payment before the deadline and confirms the booking', async () => {
      const result = await service.create(IDS.owner, IDS.booking, {
        paymentType: FULL,
      });

      expect(result.amount).toBe('600.00');
      expect(provider.charge).toHaveBeenCalledWith(600, IDS.booking);
      expect(managerRepositories.bookings.save).toHaveBeenCalledWith(
        expect.objectContaining({ statusId: IDS.confirmedStatus }),
      );
    });

    it('checks the deadline using the database clock', async () => {
      await service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT });

      expect(manager.query).toHaveBeenCalledWith('SELECT now() AS now');
      expect(readOrder).toEqual([
        'lock',
        'status',
        'databaseNow',
        'targetStatus',
        'paidRead',
        'bookingSave',
      ]);
    });

    it('rejects a payment exactly at the deadline', async () => {
      databaseNow = new Date(FUTURE_DEADLINE);

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toMatchObject({
        response: { code: PAYMENT_ERROR_CODES.depositWindowExpired },
      });
      expect(provider.charge).not.toHaveBeenCalled();
      expect(managerRepositories.bookings.save).not.toHaveBeenCalled();
    });

    it('rejects a payment after the deadline', async () => {
      databaseNow = new Date(FUTURE_DEADLINE.getTime() + 1);

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(provider.charge).not.toHaveBeenCalled();
    });

    it('rejects a booking with no deposit deadline', async () => {
      lockBooking(
        bookingFixture({
          statusId: IDS.awaitingStatus,
          depositDueAt: null,
        }),
      );

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toMatchObject({
        response: { code: PAYMENT_ERROR_CODES.depositWindowExpired },
      });
      expect(provider.charge).not.toHaveBeenCalled();
    });

    it('leaves the booking awaiting_deposit when the charge fails', async () => {
      provider.charge.mockResolvedValue({ providerReference: 'ref-failed', success: false });

      const result = await service.create(IDS.owner, IDS.booking, {
        paymentType: DEPOSIT,
      });

      expect(result.status).toBe(FAILED);
      expect(managerRepositories.bookings.save).not.toHaveBeenCalled();
    });
  });

  describe('confirmed balance payments', () => {
    it('saves a deposit for the exact depositAmount', async () => {
      const result = await service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT });

      expect(result).toMatchObject({
        bookingId: IDS.booking,
        amount: '180.00',
        paymentType: DEPOSIT,
        status: PAID,
        providerReference: 'ref-1',
      });
      expect(result.paidAt).toBeInstanceOf(Date);
      expect(committed).toHaveLength(1);
      expect(committed[0].status).toBe(PAID);
    });

    it('saves a full payment equal to the total when no payment exists', async () => {
      const result = await service.create(IDS.owner, IDS.booking, { paymentType: FULL });

      expect(result.amount).toBe('600.00');
      expect(provider.charge).toHaveBeenCalledWith(600, IDS.booking);
    });

    it('charges only the remaining amount for a full payment after a deposit', async () => {
      committed.push(paymentFixture());

      const result = await service.create(IDS.owner, IDS.booking, { paymentType: FULL });

      expect(result.amount).toBe('420.00');
      expect(provider.charge).toHaveBeenCalledWith(420, IDS.booking);
    });

    it('does not change the booking status for a balance payment', async () => {
      committed.push(paymentFixture());

      await service.create(IDS.owner, IDS.booking, { paymentType: FULL });

      expect(managerRepositories.bookings.save).not.toHaveBeenCalled();
    });

    it('does not read the database clock for a balance payment', async () => {
      await service.create(IDS.owner, IDS.booking, { paymentType: FULL });

      expect(manager.query).not.toHaveBeenCalled();
      expect(readOrder).toEqual(['lock', 'status', 'paidRead']);
    });

    it('allows a deposit after a failed deposit because failed payments are ignored', async () => {
      committed.push(paymentFixture({ status: FAILED }));

      const result = await service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT });

      expect(result.status).toBe(PAID);
      expect(result.amount).toBe('180.00');
      expect(committed.filter((payment) => payment.status === PAID)).toHaveLength(1);
    });

    it('adds 0.1 and 0.2 without floating point error', async () => {
      lockBooking(
        bookingFixture({
          totalPrice: '0.30' as unknown as number,
          depositAmount: '0.10' as unknown as number,
        }),
      );

      const deposit = await service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT });
      const full = await service.create(IDS.owner, IDS.booking, { paymentType: FULL });

      expect(deposit.amount).toBe('0.10');
      expect(full.amount).toBe('0.20');
      expect(provider.charge.mock.calls.map((call) => call[0])).toEqual([0.1, 0.2]);
      expect(
        committed.reduce((sum, payment) => sum + parseDecimalToCents(String(payment.amount)), 0),
      ).toBe(30);
    });
  });

  describe('amount validation', () => {
    it('throws 409 when totalPrice is zero', async () => {
      lockBooking(bookingFixture({ totalPrice: '0.00' as unknown as number }));

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: FULL }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(provider.charge).not.toHaveBeenCalled();
    });

    it('throws 409 when depositAmount is zero', async () => {
      lockBooking(bookingFixture({ depositAmount: '0.00' as unknown as number }));

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toThrow('depositAmount must be greater than zero');
    });

    it('throws 409 when the deposit exceeds the remaining total', async () => {
      lockBooking(bookingFixture({ totalPrice: '100.00' as unknown as number }));
      committed.push(paymentFixture({ paymentType: FULL, amount: '50.00' as unknown as number }));

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toThrow('exceeds the remaining total');
    });

    it('throws 409 when a full payment finds no remaining amount', async () => {
      committed.push(paymentFixture({ paymentType: FULL, amount: '600.00' as unknown as number }));

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: FULL }),
      ).rejects.toThrow('already paid in full');
    });
  });

  describe('double payment protection', () => {
    it('rejects a paid deposit with DEPOSIT_ALREADY_PAID', async () => {
      committed.push(paymentFixture());

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toMatchObject({
        response: { code: PAYMENT_ERROR_CODES.depositAlreadyPaid },
      });
      expect(provider.charge).not.toHaveBeenCalled();
    });

    it('rejects a retry after a successful deposit with DEPOSIT_ALREADY_PAID', async () => {
      currentStatusName = BOOKING_STATUS.confirmed;
      committed.push(paymentFixture());

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toMatchObject({
        response: {
          code: PAYMENT_ERROR_CODES.depositAlreadyPaid,
          message: 'A paid deposit already exists for this booking',
        },
      });
      expect(provider.charge).not.toHaveBeenCalled();
    });

    it('rejects a retry after full payment with BOOKING_ALREADY_PAID', async () => {
      committed.push(paymentFixture({ paymentType: FULL, amount: '600.00' as unknown as number }));

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: FULL }),
      ).rejects.toMatchObject({
        response: { code: PAYMENT_ERROR_CODES.bookingAlreadyPaid },
      });
      expect(provider.charge).not.toHaveBeenCalled();
    });
  });

  describe('provider handling', () => {
    it('saves a failed payment without paidAt when charge reports failure', async () => {
      provider.charge.mockResolvedValue({ providerReference: 'ref-failed', success: false });

      const result = await service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT });

      expect(result.status).toBe(FAILED);
      expect(result.paidAt).toBeNull();
      expect(result.providerReference).toBe('ref-failed');
      expect(committed[0].status).toBe(FAILED);
    });

    it('rolls back everything when charge throws', async () => {
      provider.charge.mockRejectedValue(new Error('provider down'));

      await expect(
        service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      ).rejects.toThrow('provider down');
      expect(committed).toHaveLength(0);
      expect(managerRepositories.payments.save).toHaveBeenCalledTimes(1);
    });

    it('times out a slow provider without committing the payment', async () => {
      vi.useFakeTimers();
      provider.charge.mockImplementation(() => new Promise(() => undefined));

      const request = service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT });
      const assertion = expect(request).rejects.toBeInstanceOf(RequestTimeoutException);

      await vi.advanceTimersByTimeAsync(PAYMENT_PROVIDER_TIMEOUT_MS);
      await assertion;
      expect(committed).toHaveLength(0);
    });

    it('calls charge once with the provider amount and booking id', async () => {
      await service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT });

      expect(provider.charge).toHaveBeenCalledTimes(1);
      expect(provider.charge).toHaveBeenCalledWith(180, IDS.booking);
    });

    it('never commits a pending row', async () => {
      await service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT });

      expect(committed.some((payment) => payment.status === PAYMENT_STATUSES[0])).toBe(false);
    });
  });

  describe('GET /bookings/:id/payments', () => {
    it('returns payments sorted by createdAt ascending for the owner', async () => {
      const payments = [
        paymentFixture({ id: 'pay-1', createdAt: new Date('2030-01-02T10:00:00.000Z') }),
        paymentFixture({
          id: 'pay-2',
          paymentType: FULL,
          amount: '420.00' as unknown as number,
          createdAt: new Date('2030-01-03T10:00:00.000Z'),
        }),
      ];
      outerRepositories.payments.find.mockResolvedValue(payments);

      const result = await service.findAll(IDS.owner, 'user', IDS.booking);

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({ id: 'pay-1', bookingId: IDS.booking, amount: '180.00' });
      expect(result[1]).toMatchObject({ id: 'pay-2', amount: '420.00' });
      expect(outerRepositories.payments.find).toHaveBeenCalledWith({
        where: { bookingId: IDS.booking },
        order: { createdAt: 'ASC' },
      });
    });

    it('allows an admin to read another user payments', async () => {
      outerRepositories.bookings.findOne.mockResolvedValue(
        bookingFixture({ userId: IDS.otherUser }),
      );

      await expect(service.findAll(IDS.admin, 'admin', IDS.booking)).resolves.toEqual([]);
    });

    it('throws 404 for another user', async () => {
      await expect(service.findAll(IDS.otherUser, 'user', IDS.booking)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(outerRepositories.payments.find).not.toHaveBeenCalled();
    });

    it('throws 404 for a missing booking', async () => {
      outerRepositories.bookings.findOne.mockResolvedValue(null);

      await expect(service.findAll(IDS.owner, 'user', IDS.booking)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});

describe('PaymentsService concurrency', () => {
  async function buildConcurrentService(initialStatus: string) {
    let queue = Promise.resolve();
    const payments: Payment[] = [];
    let counter = 0;
    let statusName = initialStatus;

    const booking = bookingFixture({
      statusId:
        initialStatus === BOOKING_STATUS.awaitingDeposit
          ? IDS.awaitingStatus
          : IDS.confirmedStatus,
      depositDueAt: FUTURE_DEADLINE,
    });

    const manager = {
      query: vi.fn(async () => [{ now: NOW }]),
      getRepository: vi.fn((entity: unknown) => {
        if (entity === Booking) {
          return {
            findOne: vi.fn(async () => ({ ...booking, statusId: statusFor(statusName).id })),
            save: vi.fn(async (data: Booking) => {
              statusName = BOOKING_STATUS.confirmed;
              return data;
            }),
          };
        }
        if (entity === BookingStatus) {
          return {
            findOne: vi.fn(async (options: any) => {
              if (options.where.name !== undefined) {
                return statusFor(options.where.name);
              }
              return statusFor(statusName);
            }),
          };
        }
        return {
          create: vi.fn((data: Record<string, unknown>) => ({ ...data })),
          find: vi.fn(async (options: any) =>
            payments.filter(
              (payment) =>
                payment.bookingId === options.where.bookingId &&
                payment.status === options.where.status,
            ),
          ),
          save: vi.fn(async (data: Payment) => {
            const stored = {
              ...data,
              id: data.id ?? `pay-${++counter}`,
              createdAt: data.createdAt ?? new Date(),
            } as Payment;
            const index = payments.findIndex((payment) => payment.id === stored.id);
            if (index >= 0) {
              payments[index] = stored;
            } else {
              payments.push(stored);
            }
            return stored;
          }),
        };
      }),
    };

    const dataSource = {
      transaction: vi.fn((callback: (manager: unknown) => unknown) => {
        const run = queue.then(() => callback(manager));
        queue = run.then(
          () => undefined,
          () => undefined,
        );
        return run;
      }),
    };

    const provider = {
      charge: vi.fn(async () => ({ providerReference: 'ref-concurrent', success: true })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: getRepositoryToken(Payment), useValue: { find: vi.fn() } },
        { provide: getRepositoryToken(Booking), useValue: { findOne: vi.fn() } },
        { provide: DataSource, useValue: dataSource },
        { provide: PAYMENT_PROVIDER, useValue: provider },
      ],
    }).compile();

    return { service: module.get(PaymentsService), payments, provider };
  }

  it('two concurrent deposits allow one payment and reject the other with 409', async () => {
    const { service, payments, provider } = await buildConcurrentService(
      BOOKING_STATUS.confirmed,
    );

    const results = await Promise.allSettled([
      service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(
      (results.find((result) => result.status === 'rejected') as PromiseRejectedResult).reason,
    ).toBeInstanceOf(ConflictException);
    expect(payments.filter((payment) => payment.status === PAID)).toHaveLength(1);
    expect(provider.charge).toHaveBeenCalledTimes(1);
  });

  it('two concurrent deposits while awaiting_deposit confirm once and reject the retry', async () => {
    const { service, payments, provider } = await buildConcurrentService(
      BOOKING_STATUS.awaitingDeposit,
    );

    const results = await Promise.allSettled([
      service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    );
    expect(rejected?.reason).toBeInstanceOf(ConflictException);
    expect(rejected?.reason.response.code).toBe(
      PAYMENT_ERROR_CODES.depositAlreadyPaid,
    );
    expect(payments.filter((payment) => payment.status === PAID)).toHaveLength(1);
    expect(provider.charge).toHaveBeenCalledTimes(1);
  });

  it('two concurrent full payments allow one payment and reject the other with 409', async () => {
    const { service, payments } = await buildConcurrentService(BOOKING_STATUS.confirmed);

    const results = await Promise.allSettled([
      service.create(IDS.owner, IDS.booking, { paymentType: FULL }),
      service.create(IDS.owner, IDS.booking, { paymentType: FULL }),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const paidCents = payments
      .filter((payment) => payment.status === PAID)
      .reduce((sum, payment) => sum + parseDecimalToCents(String(payment.amount)), 0);
    expect(paidCents).toBe(60000);
  });

  it('concurrent deposit and full never exceed the total', async () => {
    const { service, payments } = await buildConcurrentService(BOOKING_STATUS.confirmed);

    const results = await Promise.allSettled([
      service.create(IDS.owner, IDS.booking, { paymentType: DEPOSIT }),
      service.create(IDS.owner, IDS.booking, { paymentType: FULL }),
    ]);

    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    );
    expect(rejected.length).toBeLessThanOrEqual(1);
    expect(rejected.every((result) => result.reason instanceof ConflictException)).toBe(true);
    const paidCents = payments
      .filter((payment) => payment.status === PAID)
      .reduce((sum, payment) => sum + parseDecimalToCents(String(payment.amount)), 0);
    expect(paidCents).toBeLessThanOrEqual(60000);
    expect(paidCents).toBe(60000);
  });
});
