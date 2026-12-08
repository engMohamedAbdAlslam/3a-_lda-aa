import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  BOOKING_STATUS_NAMES,
  BOOKING_TRANSITIONS,
} from '../common/constants/app.constants.js';
import { BookingStatus } from '../booking-statuses/entities/booking-status.entity.js';
import { EventType } from '../event-types/entities/event-type.entity.js';
import { BANDS_GATEWAY } from '../integrations/bands/bands.gateway.js';
import { Payment } from '../payments/entities/payment.entity.js';
import { BookingsService } from './bookings.service.js';
import { Booking } from './entities/booking.entity.js';
import { BookingAddon } from './entities/booking-addon.entity.js';
import { BookingSong } from './entities/booking-song.entity.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { AdminBookingListQueryDto } from './dto/booking-list-query.dto.js';
import { QuoteBookingDto } from './dto/quote-booking.dto.js';

const IDS = {
  user: '11111111-1111-4111-8111-111111111111',
  otherUser: '12111111-1111-4111-8111-111111111111',
  band: '22222222-2222-4222-8222-222222222222',
  packageId: '33333333-3333-4333-8333-333333333333',
  packageOtherBand: '33333333-3333-4333-8333-333333333334',
  packageInactive: '33333333-3333-4333-8333-333333333335',
  eventType: '44444444-4444-4444-8444-444444444444',
  status: '55555555-5555-4555-8555-555555555555',
  booking: '66666666-6666-4666-8666-666666666666',
  song1: '77777777-7777-4777-8777-777777777771',
  song2: '77777777-7777-4777-8777-777777777772',
  songOtherBand: '77777777-7777-4777-8777-777777777773',
  addon1: '88888888-8888-4888-8888-888888888881',
  addon2: '88888888-8888-4888-8888-888888888882',
  addonMissing: '88888888-8888-4888-8888-888888888883',
};

function packageDto(overrides: Partial<CreateBookingDto> = {}): CreateBookingDto {
  return {
    bookingType: 'package',
    bandId: IDS.band,
    packageId: IDS.packageId,
    eventTypeId: IDS.eventType,
    eventDate: '2030-06-15',
    startTime: '18:00',
    guestCount: 100,
    venueType: 'Hall',
    venueAddress: 'Street 1',
    ...overrides,
  };
}

function customDto(overrides: Partial<CreateBookingDto> = {}): CreateBookingDto {
  return {
    bookingType: 'custom',
    bandId: IDS.band,
    eventTypeId: IDS.eventType,
    eventDate: '2030-06-15',
    startTime: '18:00',
    guestCount: 100,
    durationMinutes: 120,
    venueType: 'Hall',
    venueAddress: 'Street 1',
    ...overrides,
  };
}

function bookingFixture(overrides: Partial<Booking> = {}): Booking {
  return {
    id: IDS.booking,
    userId: IDS.user,
    bandId: IDS.band,
    packageId: IDS.packageId,
    eventTypeId: IDS.eventType,
    statusId: IDS.status,
    status: { id: IDS.status, name: 'pending' } as BookingStatus,
    bookingType: 'package',
    eventDate: '2030-06-15' as unknown as Date,
    startTime: '18:00:00' as unknown as Date,
    endTime: '21:00:00' as unknown as Date,
    guestCount: 100,
    durationMinutes: 180,
    venueType: 'Hall',
    venueAddress: 'Street 1',
    totalPrice: '1400.00' as unknown as number,
    depositAmount: '280.00' as unknown as number,
    specialRequest: null,
    extraSongRequest: null,
    depositDueAt: null,
    createdAt: new Date('2030-01-01T10:00:00.000Z'),
    updatedAt: new Date('2030-01-01T10:00:00.000Z'),
    ...overrides,
  } as Booking;
}

describe('BookingsService', () => {
  let service: BookingsService;

  const outerRepositories = {
    bookings: { findOne: vi.fn(), findAndCount: vi.fn() },
    songs: { find: vi.fn() },
    addons: { find: vi.fn() },
    payments: { find: vi.fn() },
    eventTypes: { findOne: vi.fn() },
    statuses: { findOne: vi.fn() },
  };

  const managerRepositories = {
    bookings: { create: vi.fn(), save: vi.fn(), findOne: vi.fn() },
    songs: { insert: vi.fn() },
    addons: { save: vi.fn() },
    statuses: { findOne: vi.fn() },
    payments: { find: vi.fn() },
  };

  const writeOrder: string[] = [];
  const gatewayOrder: string[] = [];
  const readOrder: string[] = [];
  let currentStatusName = 'pending';
  const manager = {
    query: vi.fn(),
    getRepository: vi.fn((entity: unknown) => {
      if (entity === Booking) return managerRepositories.bookings;
      if (entity === BookingSong) return managerRepositories.songs;
      if (entity === BookingAddon) return managerRepositories.addons;
      if (entity === BookingStatus) return managerRepositories.statuses;
      if (entity === Payment) return managerRepositories.payments;
      throw new Error('Unexpected repository');
    }),
  };
  const dataSource = {
    transaction: vi.fn(async (callback: (manager: unknown) => unknown) => callback(manager)),
  };

  const gateway = {
    bandExists: vi.fn(),
    getPackage: vi.fn(),
    getBandAddonPrice: vi.fn(),
    songsBelongToBand: vi.fn(),
    isBandAvailable: vi.fn(),
    reserveSlot: vi.fn(),
    releaseSlot: vi.fn(),
  };

  function lockBooking(booking: Booking | null) {
    managerRepositories.bookings.findOne.mockImplementation(async () => {
      readOrder.push('lock');
      return booking;
    });
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    writeOrder.length = 0;
    gatewayOrder.length = 0;
    readOrder.length = 0;
    currentStatusName = 'pending';

    outerRepositories.songs.find.mockResolvedValue([]);
    outerRepositories.addons.find.mockResolvedValue([]);
    outerRepositories.payments.find.mockResolvedValue([]);

    gateway.bandExists.mockResolvedValue(true);
    gateway.getPackage.mockResolvedValue({
      id: IDS.packageId,
      bandId: IDS.band,
      name: 'Wedding package',
      price: 1000,
      durationMinutes: 180,
      includedSongsCount: 10,
      isActive: true,
    });
    gateway.getBandAddonPrice.mockResolvedValue({ price: 200 });
    gateway.songsBelongToBand.mockResolvedValue(true);
    gateway.isBandAvailable.mockImplementation(async () => {
      gatewayOrder.push('available');
      return true;
    });
    gateway.reserveSlot.mockImplementation(async () => {
      gatewayOrder.push('reserve');
    });
    gateway.releaseSlot.mockImplementation(async () => {
      gatewayOrder.push('release');
    });

    outerRepositories.eventTypes.findOne.mockResolvedValue({
      id: IDS.eventType,
      name: 'Wedding',
    });
    outerRepositories.statuses.findOne.mockResolvedValue({
      id: IDS.status,
      name: 'pending',
    });

    managerRepositories.bookings.create.mockImplementation((data: unknown) => ({ ...data }));
    managerRepositories.bookings.save.mockImplementation(async (data: Record<string, unknown>) => {
      writeOrder.push('booking');
      return {
        ...data,
        id: IDS.booking,
        createdAt: new Date('2030-01-01T10:00:00.000Z'),
        updatedAt: new Date('2030-01-01T10:00:00.000Z'),
      };
    });
    managerRepositories.songs.insert.mockImplementation(async () => {
      writeOrder.push('songs');
    });
    managerRepositories.addons.save.mockImplementation(async () => {
      writeOrder.push('addons');
    });
    managerRepositories.bookings.findOne.mockImplementation(async () => {
      readOrder.push('lock');
      return bookingFixture();
    });
    managerRepositories.statuses.findOne.mockImplementation(async (options: any) => {
      if (options.where.name !== undefined) {
        readOrder.push('targetStatus');
        return {
          id: `status-${options.where.name}`,
          name: options.where.name,
        } as BookingStatus;
      }
      readOrder.push('currentStatus');
      return { id: IDS.status, name: currentStatusName } as BookingStatus;
    });
    managerRepositories.payments.find.mockResolvedValue([]);
    manager.query.mockResolvedValue([
      { now: new Date('2030-06-14T10:00:00.000Z') },
    ]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: getRepositoryToken(Booking), useValue: outerRepositories.bookings },
        { provide: getRepositoryToken(BookingSong), useValue: outerRepositories.songs },
        { provide: getRepositoryToken(BookingAddon), useValue: outerRepositories.addons },
        { provide: getRepositoryToken(Payment), useValue: outerRepositories.payments },
        { provide: getRepositoryToken(EventType), useValue: outerRepositories.eventTypes },
        { provide: getRepositoryToken(BookingStatus), useValue: outerRepositories.statuses },
        { provide: BANDS_GATEWAY, useValue: gateway },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get(BookingsService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('step 1 - input validation', () => {
    it('creates a package booking successfully', async () => {
      const result = await service.create(IDS.user, packageDto());

      expect(result.id).toBe(IDS.booking);
      expect(result.status).toBe('pending');
      expect(result.userId).toBe(IDS.user);
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    });

    it('rejects a past event date', async () => {
      await expect(service.create(IDS.user, packageDto({ eventDate: '2020-01-01' }))).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects an impossible event date', async () => {
      await expect(
        service.create(IDS.user, packageDto({ eventDate: '2030-02-30' })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects guestCount equal to zero', async () => {
      await expect(service.create(IDS.user, packageDto({ guestCount: 0 }))).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects addon quantity equal to zero', async () => {
      await expect(
        service.create(
          IDS.user,
          packageDto({ addons: [{ addonId: IDS.addon1, quantity: 0 }] }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects duplicate addonId', async () => {
      await expect(
        service.create(
          IDS.user,
          packageDto({
            addons: [
              { addonId: IDS.addon1, quantity: 1 },
              { addonId: IDS.addon1, quantity: 2 },
            ],
          }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects duplicate songId', async () => {
      await expect(
        service.create(IDS.user, packageDto({ songIds: [IDS.song1, IDS.song1] })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects durationMinutes on a package booking', async () => {
      await expect(
        service.create(IDS.user, packageDto({ durationMinutes: 60 })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects packageId on a custom booking', async () => {
      await expect(
        service.create(IDS.user, customDto({ packageId: IDS.packageId })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a package booking without packageId', async () => {
      await expect(
        service.create(IDS.user, packageDto({ packageId: undefined })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a custom booking without durationMinutes', async () => {
      await expect(
        service.create(IDS.user, customDto({ durationMinutes: undefined })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('steps 2 to 4 - band, event type and package', () => {
    it('rejects a missing band with 404', async () => {
      gateway.bandExists.mockResolvedValue(false);

      await expect(service.create(IDS.user, packageDto())).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rejects a missing event type with 404', async () => {
      outerRepositories.eventTypes.findOne.mockResolvedValue(null);

      await expect(service.create(IDS.user, packageDto())).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rejects a missing package with 404', async () => {
      gateway.getPackage.mockResolvedValue(null);

      await expect(service.create(IDS.user, packageDto())).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('rejects a package from another band with 400', async () => {
      gateway.getPackage.mockResolvedValue({
        id: IDS.packageOtherBand,
        bandId: IDS.otherUser,
        name: 'Other band package',
        price: 700,
        durationMinutes: 120,
        includedSongsCount: 8,
        isActive: true,
      });

      await expect(service.create(IDS.user, packageDto())).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects an inactive package with 400', async () => {
      gateway.getPackage.mockResolvedValue({
        id: IDS.packageInactive,
        bandId: IDS.band,
        name: 'Inactive package',
        price: 500,
        durationMinutes: 60,
        includedSongsCount: 5,
        isActive: false,
      });

      await expect(service.create(IDS.user, packageDto())).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('takes durationMinutes from the package', async () => {
      await service.create(IDS.user, packageDto());

      const saved = managerRepositories.bookings.create.mock.calls[0][0];
      expect(saved.durationMinutes).toBe(180);
    });
  });

  describe('steps 5 and 6 - songs and addons', () => {
    it('rejects songs from another band with 400', async () => {
      gateway.songsBelongToBand.mockResolvedValue(false);

      await expect(
        service.create(IDS.user, packageDto({ songIds: [IDS.songOtherBand] })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects extra songs beyond includedSongsCount with a clear message', async () => {
      const dto = packageDto({ songIds: [IDS.song1, IDS.song2] });
      gateway.getPackage.mockResolvedValue({
        id: IDS.packageId,
        bandId: IDS.band,
        name: 'Small package',
        price: 1000,
        durationMinutes: 180,
        includedSongsCount: 1,
        isActive: true,
      });

      await expect(service.create(IDS.user, dto)).rejects.toThrow(/extraSongRequest/);
    });

    it('accepts songs belonging to the band', async () => {
      await service.create(IDS.user, packageDto({ songIds: [IDS.song1, IDS.song2] }));

      expect(gateway.songsBelongToBand).toHaveBeenCalledWith(IDS.band, [IDS.song1, IDS.song2]);
      expect(managerRepositories.songs.insert).toHaveBeenCalledTimes(1);
    });

    it('rejects an addon not offered by the band with 400', async () => {
      gateway.getBandAddonPrice.mockResolvedValue(null);

      await expect(
        service.create(
          IDS.user,
          packageDto({ addons: [{ addonId: IDS.addonMissing, quantity: 1 }] }),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('stores unitPrice as a snapshot at creation time', async () => {
      await service.create(
        IDS.user,
        packageDto({ addons: [{ addonId: IDS.addon1, quantity: 2 }] }),
      );

      expect(managerRepositories.addons.save).toHaveBeenCalledWith([
        {
          bookingId: IDS.booking,
          addonId: IDS.addon1,
          quantity: 2,
          unitPrice: '200.00',
        },
      ]);
    });
  });

  describe('step 7 - timezone and midnight crossing', () => {
    it('computes startsAt from eventDate and startTime in APP_TIMEZONE', async () => {
      const result = await service.create(IDS.user, packageDto());

      expect(result.startTime).toBe('18:00:00');
      expect(gateway.isBandAvailable.mock.calls[0][1].toISOString()).toBe(
        '2030-06-15T15:00:00.000Z',
      );
    });

    it('crosses midnight correctly while keeping eventDate', async () => {
      const result = await service.create(
        IDS.user,
        customDto({ startTime: '23:00', durationMinutes: 120 }),
      );

      expect(result.endTime).toBe('01:00:00');
      expect(result.eventDate).toBe('2030-06-15');
      expect(gateway.isBandAvailable.mock.calls[0][2].toISOString()).toBe(
        '2030-06-15T22:00:00.000Z',
      );
    });
  });

  describe('step 8 - availability', () => {
    it('rejects an unavailable band with 409', async () => {
      gateway.isBandAvailable.mockResolvedValue(false);

      await expect(service.create(IDS.user, packageDto())).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('passes the computed range to the gateway on success', async () => {
      await service.create(IDS.user, packageDto());

      expect(gateway.isBandAvailable).toHaveBeenCalledTimes(1);
      expect(gateway.isBandAvailable.mock.calls[0][0]).toBe(IDS.band);
    });
  });

  describe('steps 9 and 10 - money', () => {
    it('adds package price and addon totals', async () => {
      const result = await service.create(
        IDS.user,
        packageDto({ addons: [{ addonId: IDS.addon1, quantity: 2 }] }),
      );

      expect(result.totalPrice).toBe('1400.00');
    });

    it('uses only addon totals for custom bookings', async () => {
      const result = await service.create(
        IDS.user,
        customDto({ addons: [{ addonId: IDS.addon1, quantity: 3 }] }),
      );

      expect(result.totalPrice).toBe('600.00');
    });

    it('allows a custom booking with zero total and zero deposit', async () => {
      const result = await service.create(IDS.user, customDto());

      expect(result.totalPrice).toBe('0.00');
      expect(result.depositAmount).toBe('0.00');
    });

    it('rounds the deposit to two decimals', async () => {
      const result = await service.create(
        IDS.user,
        customDto({ addons: [{ addonId: IDS.addon1, quantity: 1 }] }),
      );

      expect(result.depositAmount).toBe('40.00');
    });

    it('avoids floating point errors for 0.1 and 0.2 prices', async () => {
      gateway.getBandAddonPrice
        .mockResolvedValueOnce({ price: 0.1 })
        .mockResolvedValueOnce({ price: 0.2 });

      const result = await service.create(
        IDS.user,
        customDto({
          addons: [
            { addonId: IDS.addon1, quantity: 1 },
            { addonId: IDS.addon2, quantity: 1 },
          ],
        }),
      );

      expect(result.totalPrice).toBe('0.30');
      expect(result.depositAmount).toBe('0.06');
    });
  });

  describe('step 11 - transaction', () => {
    it('inserts booking then songs then addons inside one transaction', async () => {
      await service.create(
        IDS.user,
        packageDto({
          songIds: [IDS.song1],
          addons: [{ addonId: IDS.addon1, quantity: 1 }],
        }),
      );

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(writeOrder).toEqual(['booking', 'songs', 'addons']);
      expect(outerRepositories.bookings.findOne).not.toHaveBeenCalled();
    });

    it('propagates a mid-transaction failure without writing outside the transaction', async () => {
      managerRepositories.addons.save.mockRejectedValue(new Error('insert failed'));

      await expect(
        service.create(
          IDS.user,
          packageDto({ addons: [{ addonId: IDS.addon1, quantity: 1 }] }),
        ),
      ).rejects.toThrow('insert failed');

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(managerRepositories.bookings.save).toHaveBeenCalledTimes(1);
      expect(managerRepositories.addons.save).toHaveBeenCalledTimes(1);
    });

    it('does not call reserveSlot or releaseSlot', async () => {
      await service.create(IDS.user, packageDto());

      expect(gateway.reserveSlot).not.toHaveBeenCalled();
      expect(gateway.releaseSlot).not.toHaveBeenCalled();
    });

    it('fails clearly when the pending status is missing', async () => {
      outerRepositories.statuses.findOne.mockResolvedValue(null);

      await expect(service.create(IDS.user, packageDto())).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });
  });

  describe('step 12 and reads', () => {
    it('returns the full detail with songs addons and empty payments to the owner', async () => {
      outerRepositories.bookings.findOne.mockResolvedValue(bookingFixture());
      outerRepositories.songs.find.mockResolvedValue([{ songId: IDS.song1 }]);
      outerRepositories.addons.find.mockResolvedValue([
        { addonId: IDS.addon1, quantity: 2, unitPrice: '200.00' },
      ]);
      outerRepositories.payments.find.mockResolvedValue([]);

      const result = await service.findOne(IDS.user, 'user', IDS.booking);

      expect(result.songs).toEqual([{ songId: IDS.song1 }]);
      expect(result.addons).toEqual([
        { addonId: IDS.addon1, quantity: 2, unitPrice: '200.00' },
      ]);
      expect(result.payments).toEqual([]);
    });

    it('includes payments when present', async () => {
      outerRepositories.bookings.findOne.mockResolvedValue(bookingFixture());
      outerRepositories.songs.find.mockResolvedValue([]);
      outerRepositories.addons.find.mockResolvedValue([]);
      outerRepositories.payments.find.mockResolvedValue([
        {
          id: IDS.booking,
          bookingId: IDS.booking,
          amount: '280.00',
          paymentType: 'deposit',
          status: 'paid',
          providerReference: 'ref-1',
          paidAt: new Date('2030-01-02T10:00:00.000Z'),
          createdAt: new Date('2030-01-02T10:00:00.000Z'),
        } as Payment,
      ]);

      const result = await service.findOne(IDS.user, 'user', IDS.booking);

      expect(result.payments?.[0]).toEqual({
        id: IDS.booking,
        bookingId: IDS.booking,
        amount: '280.00',
        paymentType: 'deposit',
        status: 'paid',
        providerReference: 'ref-1',
        paidAt: new Date('2030-01-02T10:00:00.000Z'),
        createdAt: new Date('2030-01-02T10:00:00.000Z'),
      });
    });

    it('allows an admin to read any booking', async () => {
      outerRepositories.bookings.findOne.mockResolvedValue(
        bookingFixture({ userId: IDS.otherUser }),
      );
      outerRepositories.songs.find.mockResolvedValue([]);
      outerRepositories.addons.find.mockResolvedValue([]);
      outerRepositories.payments.find.mockResolvedValue([]);

      await expect(service.findOne(IDS.user, 'admin', IDS.booking)).resolves.toBeDefined();
    });

    it('returns 404 to another user', async () => {
      outerRepositories.bookings.findOne.mockResolvedValue(
        bookingFixture({ userId: IDS.otherUser }),
      );

      await expect(service.findOne(IDS.user, 'user', IDS.booking)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('returns 404 for a missing booking', async () => {
      outerRepositories.bookings.findOne.mockResolvedValue(null);

      await expect(service.findOne(IDS.user, 'user', IDS.booking)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('returns only the current user bookings with pagination', async () => {
      outerRepositories.bookings.findAndCount.mockResolvedValue([[bookingFixture()], 1]);

      const result = await service.findMine(IDS.user, { page: 2, limit: 5, status: 'pending' });

      expect(result).toMatchObject({ total: 1, page: 2, limit: 5 });
      expect(outerRepositories.bookings.findAndCount.mock.calls[0][0].where).toEqual({
        userId: IDS.user,
        status: { name: 'pending' },
      });
      expect(result.items[0].songs).toBeUndefined();
    });

    it('rejects an invalid status filter on my bookings', async () => {
      await expect(service.findMine(IDS.user, { status: 'unknown' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('applies every admin filter', async () => {
      outerRepositories.bookings.findAndCount.mockResolvedValue([[bookingFixture()], 1]);
      const query: AdminBookingListQueryDto = {
        status: 'pending',
        bandId: IDS.band,
        userId: IDS.user,
        fromDate: '2030-06-01',
        toDate: '2030-06-30',
      };

      const result = await service.findAllAdmin(query);

      expect(result).toMatchObject({ total: 1, page: 1, limit: 20 });
      const options = outerRepositories.bookings.findAndCount.mock.calls[0][0];
      expect(options.where.status).toEqual({ name: 'pending' });
      expect(options.where.bandId).toBe(IDS.band);
      expect(options.where.userId).toBe(IDS.user);
      expect(options.where.eventDate).toBeDefined();
    });

    it('rejects fromDate later than toDate', async () => {
      await expect(
        service.findAllAdmin({ fromDate: '2030-07-01', toDate: '2030-06-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a non-uuid band filter', async () => {
      await expect(service.findAllAdmin({ bandId: 'not-a-uuid' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('step 13 - admin status changes', () => {
    it('allows pending to awaiting_deposit and reserves the slot after the availability check', async () => {
      const result = await service.changeStatus(IDS.booking, 'awaiting_deposit');

      expect(result.status).toBe('awaiting_deposit');
      expect(result.depositDueAt).toEqual(new Date('2030-06-15T10:00:00.000Z'));
      expect(managerRepositories.bookings.findOne.mock.calls[0][0]).toEqual({
        where: { id: IDS.booking },
        lock: { mode: 'pessimistic_write' },
      });
      expect(manager.query).toHaveBeenCalledWith('SELECT now() AS now');
      expect(readOrder).toEqual(['lock', 'currentStatus', 'targetStatus']);
      const startsAt = new Date('2030-06-15T15:00:00.000Z');
      const endsAt = new Date('2030-06-15T18:00:00.000Z');
      expect(gateway.isBandAvailable).toHaveBeenCalledWith(IDS.band, startsAt, endsAt, manager);
      expect(gateway.reserveSlot).toHaveBeenCalledWith(
        IDS.band,
        startsAt,
        endsAt,
        IDS.booking,
        manager,
      );
      expect(gatewayOrder).toEqual(['available', 'reserve']);
    });

    it('computes the deposit deadline from the database clock', async () => {
      manager.query.mockResolvedValue([
        { now: new Date('2030-06-15T05:00:00.000Z') },
      ]);

      const result = await service.changeStatus(IDS.booking, 'awaiting_deposit');

      expect(result.depositDueAt).toEqual(new Date('2030-06-15T14:00:00.000Z'));
    });

    it('rejects pending to confirmed because only a paid deposit confirms', async () => {
      await expect(service.changeStatus(IDS.booking, 'confirmed')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(managerRepositories.bookings.save).not.toHaveBeenCalled();
      expect(gateway.reserveSlot).not.toHaveBeenCalled();
    });

    it('allows pending to rejected without touching the band', async () => {
      const result = await service.changeStatus(IDS.booking, 'rejected');

      expect(result.status).toBe('rejected');
      expect(gateway.isBandAvailable).not.toHaveBeenCalled();
      expect(gateway.reserveSlot).not.toHaveBeenCalled();
      expect(gateway.releaseSlot).not.toHaveBeenCalled();
    });

    it('rejects pending to completed', async () => {
      await expect(service.changeStatus(IDS.booking, 'completed')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(managerRepositories.bookings.save).not.toHaveBeenCalled();
    });

    it('rejects an unquoted custom booking on approval', async () => {
      lockBooking(
        bookingFixture({ bookingType: 'custom', totalPrice: '0.00' as unknown as number }),
      );

      await expect(service.changeStatus(IDS.booking, 'awaiting_deposit')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(gateway.isBandAvailable).not.toHaveBeenCalled();
    });

    it('rejects approval when the band is unavailable', async () => {
      gateway.isBandAvailable.mockResolvedValue(false);

      await expect(service.changeStatus(IDS.booking, 'awaiting_deposit')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(gateway.reserveSlot).not.toHaveBeenCalled();
    });

    it('rejects approval when the event has started or is too close', async () => {
      manager.query.mockResolvedValue([
        { now: new Date('2030-06-15T15:00:00.000Z') },
      ]);

      await expect(service.changeStatus(IDS.booking, 'awaiting_deposit')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(gateway.isBandAvailable).not.toHaveBeenCalled();
      expect(gateway.reserveSlot).not.toHaveBeenCalled();
    });

    it('allows confirmed to completed after the event ends', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2030-06-16T00:00:00.000Z'));
      currentStatusName = 'confirmed';

      const result = await service.changeStatus(IDS.booking, 'completed');

      expect(result.status).toBe('completed');
      expect(gateway.isBandAvailable).not.toHaveBeenCalled();
      expect(gateway.releaseSlot).not.toHaveBeenCalled();
    });

    it('rejects confirmed to completed before the event ends', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2030-06-15T10:00:00.000Z'));
      currentStatusName = 'confirmed';

      await expect(service.changeStatus(IDS.booking, 'completed')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(managerRepositories.bookings.save).not.toHaveBeenCalled();
    });

    it('rejects every transition out of a terminal status', async () => {
      for (const from of ['rejected', 'cancelled', 'completed', 'expired']) {
        currentStatusName = from;
        readOrder.length = 0;

        await expect(
          service.changeStatus(IDS.booking, 'awaiting_deposit'),
        ).rejects.toBeInstanceOf(ConflictException);
        expect(readOrder).toEqual(['lock', 'currentStatus']);
      }
      expect(managerRepositories.bookings.save).not.toHaveBeenCalled();
    });

    it('rejects an unknown target status', async () => {
      await expect(service.changeStatus(IDS.booking, 'pending')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('keeps the committed availability when building the response fails', async () => {
      const errorLog = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
      outerRepositories.songs.find.mockRejectedValue(new Error('read failed'));

      await expect(service.changeStatus(IDS.booking, 'awaiting_deposit')).rejects.toThrow(
        'read failed',
      );

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(managerRepositories.bookings.save).toHaveBeenCalledTimes(1);
      expect(managerRepositories.bookings.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: IDS.booking,
          statusId: 'status-awaiting_deposit',
          depositDueAt: new Date('2030-06-15T10:00:00.000Z'),
        }),
      );
      expect(gateway.reserveSlot).toHaveBeenCalledTimes(1);
      expect(gateway.releaseSlot).not.toHaveBeenCalled();
      expect(errorLog).not.toHaveBeenCalled();
    });

    it('does not release a slot when no reservation was made', async () => {
      currentStatusName = 'rejected';

      await expect(service.changeStatus(IDS.booking, 'awaiting_deposit')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(gateway.releaseSlot).not.toHaveBeenCalled();
    });

    it('rejects a missing booking', async () => {
      lockBooking(null);

      await expect(service.changeStatus(IDS.booking, 'awaiting_deposit')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('step 14 - cancellation', () => {
    it('lets the owner cancel a pending booking without releasing a slot', async () => {
      const result = await service.changeStatus(IDS.booking, 'cancelled', IDS.user, 'user');

      expect(result.status).toBe('cancelled');
      expect(readOrder).toEqual(['lock', 'currentStatus', 'targetStatus']);
      expect(gateway.releaseSlot).not.toHaveBeenCalled();
    });

    it('lets an admin cancel another user booking', async () => {
      lockBooking(
        bookingFixture({ userId: IDS.otherUser }),
      );

      const result = await service.changeStatus(IDS.booking, 'cancelled', IDS.user, 'admin');

      expect(result.status).toBe('cancelled');
    });

    it('returns 404 to another user before reading the status', async () => {
      lockBooking(
        bookingFixture({ userId: IDS.otherUser }),
      );

      await expect(
        service.changeStatus(IDS.booking, 'cancelled', IDS.user, 'user'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(readOrder).toEqual(['lock']);
      expect(managerRepositories.statuses.findOne).not.toHaveBeenCalled();
    });

    it('releases the slot when cancelling a confirmed booking', async () => {
      currentStatusName = 'confirmed';

      const result = await service.changeStatus(IDS.booking, 'cancelled', IDS.user, 'user');

      expect(result.status).toBe('cancelled');
      expect(gateway.releaseSlot).toHaveBeenCalledWith(IDS.booking, manager);
      expect(gateway.reserveSlot).not.toHaveBeenCalled();
    });

    it('releases the hold when cancelling an awaiting_deposit booking', async () => {
      currentStatusName = 'awaiting_deposit';

      const result = await service.changeStatus(IDS.booking, 'cancelled', IDS.user, 'user');

      expect(result.status).toBe('cancelled');
      expect(gateway.releaseSlot).toHaveBeenCalledWith(IDS.booking, manager);
      expect(gateway.reserveSlot).not.toHaveBeenCalled();
    });

    it('releases the hold when an admin rejects an awaiting_deposit booking', async () => {
      currentStatusName = 'awaiting_deposit';

      const result = await service.changeStatus(IDS.booking, 'rejected');

      expect(result.status).toBe('rejected');
      expect(gateway.releaseSlot).toHaveBeenCalledWith(IDS.booking, manager);
    });

    it('warns about paid payments without creating a refund', async () => {
      const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
      managerRepositories.payments.find.mockResolvedValue([
        { amount: '280.00', status: 'paid' } as Payment,
      ]);

      await service.changeStatus(IDS.booking, 'cancelled', IDS.user, 'user');

      expect(managerRepositories.payments.find).toHaveBeenCalledWith({
        where: { bookingId: IDS.booking, status: 'paid' },
      });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('280.00');
      expect(warn.mock.calls[0][0]).toContain('no refund');
    });

    it('does not warn when no payment was paid', async () => {
      const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});

      await service.changeStatus(IDS.booking, 'cancelled', IDS.user, 'user');

      expect(warn).not.toHaveBeenCalled();
    });

    it('rejects cancelling a booking that is already cancelled', async () => {
      currentStatusName = 'cancelled';

      await expect(
        service.changeStatus(IDS.booking, 'cancelled', IDS.user, 'user'),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('step 15 - quote', () => {
    it('stores quoted amounts as exact decimal strings for a pending custom booking', async () => {
      lockBooking(
        bookingFixture({
          bookingType: 'custom',
          totalPrice: '0.00' as unknown as number,
          depositAmount: '0.00' as unknown as number,
        }),
      );
      const dto: QuoteBookingDto = { totalPrice: '1500.50', depositAmount: '450.15' };

      const result = await service.quoteBooking(IDS.booking, dto);

      expect(result.status).toBe('pending');
      expect(managerRepositories.bookings.findOne.mock.calls[0][0]).toEqual({
        where: { id: IDS.booking },
        lock: { mode: 'pessimistic_write' },
      });
      expect(readOrder).toEqual(['lock', 'currentStatus']);
      expect(managerRepositories.bookings.save.mock.calls[0][0]).toMatchObject({
        totalPrice: '1500.50',
        depositAmount: '450.15',
      });
      expect(gateway.isBandAvailable).not.toHaveBeenCalled();
      expect(gateway.reserveSlot).not.toHaveBeenCalled();
    });

    it('accepts a deposit equal to the total', async () => {
      lockBooking(
        bookingFixture({ bookingType: 'custom' }),
      );

      await expect(
        service.quoteBooking(IDS.booking, { totalPrice: '100.00', depositAmount: '100.00' }),
      ).resolves.toBeDefined();
    });

    it('rejects a quote for a package booking', async () => {
      await expect(
        service.quoteBooking(IDS.booking, { totalPrice: '100.00', depositAmount: '30.00' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(managerRepositories.bookings.save).not.toHaveBeenCalled();
    });

    it('rejects a quote when the booking is not pending', async () => {
      lockBooking(
        bookingFixture({ bookingType: 'custom' }),
      );
      currentStatusName = 'confirmed';

      await expect(
        service.quoteBooking(IDS.booking, { totalPrice: '100.00', depositAmount: '30.00' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects a zero total', async () => {
      lockBooking(
        bookingFixture({ bookingType: 'custom' }),
      );

      await expect(
        service.quoteBooking(IDS.booking, { totalPrice: '0.00', depositAmount: '0.00' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a deposit greater than the total', async () => {
      lockBooking(
        bookingFixture({ bookingType: 'custom' }),
      );

      await expect(
        service.quoteBooking(IDS.booking, { totalPrice: '100.00', depositAmount: '100.01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects an amount with more than two decimals', async () => {
      await expect(
        service.quoteBooking(IDS.booking, { totalPrice: '100.001', depositAmount: '30.00' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a quote for a missing booking', async () => {
      lockBooking(null);

      await expect(
        service.quoteBooking(IDS.booking, { totalPrice: '100.00', depositAmount: '30.00' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('fails clearly when the current status is missing', async () => {
      lockBooking(
        bookingFixture({ bookingType: 'custom' }),
      );
      managerRepositories.statuses.findOne.mockResolvedValue(null);

      await expect(
        service.quoteBooking(IDS.booking, { totalPrice: '100.00', depositAmount: '30.00' }),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    });
  });
});
