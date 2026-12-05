import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, MoreThanOrEqual, LessThanOrEqual, Repository } from 'typeorm';
import {
  BOOKING_STATUS,
  BOOKING_STATUS_NAMES,
} from '../common/constants/app.constants.js';
import { PaginatedResult } from '../common/pagination/paginated-result.type.js';
import { BANDS_GATEWAY } from '../integrations/bands/bands.gateway.js';
import type { BandsGateway } from '../integrations/bands/bands.gateway.js';
import { BookingStatus } from '../booking-statuses/entities/booking-status.entity.js';
import { EventType } from '../event-types/entities/event-type.entity.js';
import { Payment } from '../payments/entities/payment.entity.js';
import { Booking } from './entities/booking.entity.js';
import { BookingAddon } from './entities/booking-addon.entity.js';
import { BookingSong } from './entities/booking-song.entity.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import {
  AdminBookingListQueryDto,
  BookingListQueryDto,
} from './dto/booking-list-query.dto.js';
import { BookingResponseDto } from './dto/booking-response.dto.js';
import { QuoteBookingDto } from './dto/quote-booking.dto.js';
import {
  asText,
  computeBookingTimes,
  computeDepositDueAt,
  decimalStringFromCents,
  depositCentsFromTotal,
  isAdmin,
  isBookingTransitionAllowed,
  parseDecimalToCents,
  isPastEventDate,
  isValidCalendarDate,
  isValidUuid,
  priceToCents,
} from './booking.utils.js';

const PENDING_STATUS_NAME = BOOKING_STATUS.pending;

interface ResolvedAddon {
  addonId: string;
  quantity: number;
  unitPriceCents: number;
}

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
    @InjectRepository(BookingSong)
    private readonly bookingSongsRepository: Repository<BookingSong>,
    @InjectRepository(BookingAddon)
    private readonly bookingAddonsRepository: Repository<BookingAddon>,
    @InjectRepository(Payment)
    private readonly paymentsRepository: Repository<Payment>,
    @InjectRepository(EventType)
    private readonly eventTypesRepository: Repository<EventType>,
    @InjectRepository(BookingStatus)
    private readonly bookingStatusesRepository: Repository<BookingStatus>,
    @Inject(BANDS_GATEWAY)
    private readonly bandsGateway: BandsGateway,
    private readonly dataSource: DataSource,
  ) {}

  async create(userId: string, dto: CreateBookingDto): Promise<BookingResponseDto> {
    this.validateCreateInput(dto);

    const bandExists = await this.bandsGateway.bandExists(dto.bandId);
    if (!bandExists) {
      throw new NotFoundException('Band not found');
    }

    const eventType = await this.eventTypesRepository.findOne({
      where: { id: dto.eventTypeId },
    });
    if (!eventType) {
      throw new NotFoundException('Event type not found');
    }

    let durationMinutes: number;
    let packagePriceCents = 0;
    let includedSongsCount: number | null = null;

    if (dto.bookingType === 'package') {
      const bookingPackage = await this.bandsGateway.getPackage(dto.packageId!);

      if (!bookingPackage) {
        throw new NotFoundException('Package not found');
      }

      if (bookingPackage.bandId !== dto.bandId) {
        throw new BadRequestException('Package does not belong to the band');
      }

      if (!bookingPackage.isActive) {
        throw new BadRequestException('Package is not active');
      }

      durationMinutes = bookingPackage.durationMinutes;
      packagePriceCents = priceToCents(bookingPackage.price);
      includedSongsCount = bookingPackage.includedSongsCount;
    } else {
      durationMinutes = dto.durationMinutes!;
    }

    const songIds = dto.songIds ?? [];

    if (songIds.length > 0) {
      const songsBelong = await this.bandsGateway.songsBelongToBand(dto.bandId, songIds);

      if (!songsBelong) {
        throw new BadRequestException('Songs do not belong to the band');
      }

      if (includedSongsCount !== null && songIds.length > includedSongsCount) {
        throw new BadRequestException(
          'Song count exceeds includedSongsCount; write the extra songs in extraSongRequest',
        );
      }
    }

    const addons: ResolvedAddon[] = [];

    for (const addon of dto.addons ?? []) {
      const price = await this.bandsGateway.getBandAddonPrice(dto.bandId, addon.addonId);

      if (price === null) {
        throw new BadRequestException('Addon is not offered by the band');
      }

      addons.push({
        addonId: addon.addonId,
        quantity: addon.quantity,
        unitPriceCents: priceToCents(price.price),
      });
    }

    const times = computeBookingTimes(dto.eventDate, dto.startTime, durationMinutes);
    const available = await this.bandsGateway.isBandAvailable(
      dto.bandId,
      times.startsAt,
      times.endsAt,
    );

    if (!available) {
      throw new ConflictException('Band is not available at the requested time');
    }

    let totalCents = packagePriceCents;
    for (const addon of addons) {
      totalCents += addon.unitPriceCents * addon.quantity;
    }
    const depositCents = depositCentsFromTotal(totalCents);

    const status = await this.bookingStatusesRepository.findOne({
      where: { name: PENDING_STATUS_NAME },
    });
    if (!status) {
      throw new InternalServerErrorException(
        'Pending booking status is missing. Run the booking statuses seeder first.',
      );
    }

    const booking = await this.dataSource.transaction(async (manager) => {
      const bookingRepository = manager.getRepository(Booking);
      const newBooking = bookingRepository.create({
        userId,
        bandId: dto.bandId,
        packageId: dto.bookingType === 'package' ? dto.packageId! : null,
        eventTypeId: dto.eventTypeId,
        statusId: status.id,
        bookingType: dto.bookingType,
        eventDate: dto.eventDate as unknown as Date,
        startTime: `${dto.startTime}:00` as unknown as Date,
        endTime: times.endTime as unknown as Date,
        guestCount: dto.guestCount,
        durationMinutes,
        venueType: dto.venueType,
        venueAddress: dto.venueAddress,
        totalPrice: decimalStringFromCents(totalCents) as unknown as number,
        depositAmount: decimalStringFromCents(depositCents) as unknown as number,
        specialRequest: dto.specialRequest ?? null,
        extraSongRequest: dto.extraSongRequest ?? null,
      });
      const savedBooking = await bookingRepository.save(newBooking);

      if (songIds.length > 0) {
        await manager.getRepository(BookingSong).insert(
          songIds.map((songId) => ({ bookingId: savedBooking.id, songId })),
        );
      }

      if (addons.length > 0) {
        await manager.getRepository(BookingAddon).save(
          addons.map((addon) => ({
            bookingId: savedBooking.id,
            addonId: addon.addonId,
            quantity: addon.quantity,
            unitPrice: decimalStringFromCents(addon.unitPriceCents) as unknown as number,
          })),
        );
      }

      return savedBooking;
    });

    return this.toResponse(booking, PENDING_STATUS_NAME, [], [], [], true);
  }

  async findOne(
    userId: string,
    role: string,
    id: string,
  ): Promise<BookingResponseDto> {
    const booking = await this.bookingsRepository.findOne({
      where: { id },
      relations: { status: true },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.userId !== userId && !isAdmin({ role })) {
      throw new NotFoundException('Booking not found');
    }

    return this.buildDetail(booking, asText(booking.status?.name));
  }

  async findMine(
    userId: string,
    query: BookingListQueryDto,
  ): Promise<PaginatedResult<BookingResponseDto>> {
    this.validateStatusFilter(query.status);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const where: Record<string, unknown> = { userId };
    if (query.status !== undefined) {
      where.status = { name: query.status };
    }

    const [items, total] = await this.bookingsRepository.findAndCount({
      where,
      relations: { status: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: items.map((item) => this.toResponse(item, asText(item.status?.name))),
      total,
      page,
      limit,
    };
  }

  async findAllAdmin(
    query: AdminBookingListQueryDto,
  ): Promise<PaginatedResult<BookingResponseDto>> {
    this.validateStatusFilter(query.status);
    this.validateAdminFilters(query);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const where: Record<string, unknown> = {};
    if (query.status !== undefined) {
      where.status = { name: query.status };
    }
    if (query.bandId !== undefined) {
      where.bandId = query.bandId;
    }
    if (query.userId !== undefined) {
      where.userId = query.userId;
    }
    if (query.fromDate !== undefined && query.toDate !== undefined) {
      where.eventDate = Between(query.fromDate, query.toDate);
    } else if (query.fromDate !== undefined) {
      where.eventDate = MoreThanOrEqual(query.fromDate);
    } else if (query.toDate !== undefined) {
      where.eventDate = LessThanOrEqual(query.toDate);
    }

    const [items, total] = await this.bookingsRepository.findAndCount({
      where,
      relations: { status: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: items.map((item) => this.toResponse(item, asText(item.status?.name))),
      total,
      page,
      limit,
    };
  }

  async changeStatus(
    id: string,
    target: string,
    userId?: string,
    role = 'admin',
  ): Promise<BookingResponseDto> {
    const { booking, paidPayments } = await this.dataSource.transaction(async (manager) => {
      const bookingsRepository = manager.getRepository(Booking);
      let paidPayments: Payment[] = [];

      const lockedBooking = await bookingsRepository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedBooking) {
        throw new NotFoundException('Booking not found');
      }

      if (target === 'cancelled' && lockedBooking.userId !== userId && !isAdmin({ role })) {
        throw new NotFoundException('Booking not found');
      }

      const currentStatus = await manager
        .getRepository(BookingStatus)
        .findOne({ where: { id: lockedBooking.statusId } });

      if (!currentStatus) {
        throw new InternalServerErrorException('Booking status is missing');
      }

      const from = currentStatus.name;

      if (!isBookingTransitionAllowed(from, target)) {
        throw new ConflictException(`Transition from ${from} to ${target} is not allowed`);
      }

      const targetStatus = await manager
        .getRepository(BookingStatus)
        .findOne({ where: { name: target } });

      if (!targetStatus) {
        throw new InternalServerErrorException(`Booking status ${target} is missing`);
      }

      let depositDueAt = lockedBooking.depositDueAt ?? null;

      if (target === BOOKING_STATUS.awaitingDeposit) {
        const totalCents = parseDecimalToCents(asText(lockedBooking.totalPrice));

        if (lockedBooking.bookingType === 'custom' && totalCents <= 0) {
          throw new ConflictException('A custom booking requires a quote before confirmation');
        }

        const times = this.getStoredTimes(lockedBooking);
        const [{ now }] = await manager.query<{ now: Date }[]>(
          'SELECT now() AS now',
        );
        const databaseNow = now instanceof Date ? now : new Date(now);

        depositDueAt = computeDepositDueAt(times.startsAt, databaseNow);

        if (depositDueAt === null) {
          throw new ConflictException(
            'The event has already started or is too close to accept a deposit',
          );
        }

        const available = await this.bandsGateway.isBandAvailable(
          lockedBooking.bandId,
          times.startsAt,
          times.endsAt,
          manager,
        );

        if (!available) {
          throw new ConflictException('Band is not available at the requested time');
        }
      }

      if (from === 'confirmed' && target === 'completed') {
        const times = this.getStoredTimes(lockedBooking);

        if (new Date() <= times.endsAt) {
          throw new ConflictException('The event has not ended yet');
        }
      }

      const saved = await bookingsRepository.save({
        ...lockedBooking,
        statusId: targetStatus.id,
        depositDueAt,
        updatedAt: new Date(),
      } as Booking);

      if (target === BOOKING_STATUS.awaitingDeposit) {
        const times = this.getStoredTimes(lockedBooking);
        await this.bandsGateway.reserveSlot(
          lockedBooking.bandId,
          times.startsAt,
          times.endsAt,
          lockedBooking.id,
          manager,
        );
      }

      const releasesHold =
        (from === BOOKING_STATUS.awaitingDeposit &&
          (target === BOOKING_STATUS.expired ||
            target === BOOKING_STATUS.rejected ||
            target === BOOKING_STATUS.cancelled)) ||
        (from === BOOKING_STATUS.confirmed &&
          target === BOOKING_STATUS.cancelled);

      if (releasesHold) {
        await this.bandsGateway.releaseSlot(lockedBooking.id, manager);
      }

      if (target === 'cancelled') {
        paidPayments = await manager.getRepository(Payment).find({
          where: { bookingId: lockedBooking.id, status: 'paid' },
        });
      }

      return { booking: saved, paidPayments };
    });

    if (target === 'cancelled' && paidPayments.length > 0) {
      const paidCents = paidPayments.reduce(
        (sum, payment) => sum + parseDecimalToCents(asText(payment.amount)),
        0,
      );
      this.logger.warn(
        `Booking ${id} cancelled with paid amount ${decimalStringFromCents(paidCents)}; no refund created`,
      );
    }

    // Response reads happen after commit and must not undo the committed reservation.
    return await this.buildDetail(booking, target);
  }

  async quoteBooking(id: string, dto: QuoteBookingDto): Promise<BookingResponseDto> {
    const totalCents = parseDecimalToCents(dto.totalPrice);
    const depositCents = parseDecimalToCents(dto.depositAmount);

    if (totalCents <= 0) {
      throw new BadRequestException('totalPrice must be greater than zero');
    }

    if (depositCents < 0 || depositCents > totalCents) {
      throw new BadRequestException('depositAmount must be between zero and totalPrice');
    }

    let statusName = PENDING_STATUS_NAME;

    const booking = await this.dataSource.transaction(async (manager) => {
      const bookingsRepository = manager.getRepository(Booking);
      const lockedBooking = await bookingsRepository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedBooking) {
        throw new NotFoundException('Booking not found');
      }

      if (lockedBooking.bookingType !== 'custom') {
        throw new BadRequestException('Quote is only allowed for custom bookings');
      }

      const currentStatus = await manager
        .getRepository(BookingStatus)
        .findOne({ where: { id: lockedBooking.statusId } });

      if (!currentStatus) {
        throw new InternalServerErrorException('Booking status is missing');
      }

      if (currentStatus.name !== PENDING_STATUS_NAME) {
        throw new ConflictException(
          `Cannot quote a booking in status ${currentStatus.name}`,
        );
      }

      statusName = currentStatus.name;

      return bookingsRepository.save({
        ...lockedBooking,
        totalPrice: decimalStringFromCents(totalCents) as unknown as number,
        depositAmount: decimalStringFromCents(depositCents) as unknown as number,
        updatedAt: new Date(),
      } as Booking);
    });

    return this.buildDetail(booking, statusName);
  }

  private getStoredTimes(booking: Booking) {
    return computeBookingTimes(
      asText(booking.eventDate),
      asText(booking.startTime),
      booking.durationMinutes,
    );
  }

  private async buildDetail(
    booking: Booking,
    statusName: string,
  ): Promise<BookingResponseDto> {
    const [songs, addons, payments] = await Promise.all([
      this.bookingSongsRepository.find({ where: { bookingId: booking.id } }),
      this.bookingAddonsRepository.find({ where: { bookingId: booking.id } }),
      this.paymentsRepository.find({
        where: { bookingId: booking.id },
        order: { createdAt: 'DESC' },
      }),
    ]);

    return this.toResponse(booking, statusName, songs, addons, payments, true);
  }

  private validateCreateInput(dto: CreateBookingDto): void {
    if (!dto || typeof dto !== 'object') {
      throw new BadRequestException('Request body is required');
    }

    if (dto.bookingType !== 'package' && dto.bookingType !== 'custom') {
      throw new BadRequestException('bookingType must be package or custom');
    }

    if (!isValidUuid(dto.bandId)) {
      throw new BadRequestException('bandId must be a uuid');
    }

    if (!isValidUuid(dto.eventTypeId)) {
      throw new BadRequestException('eventTypeId must be a uuid');
    }

    if (dto.bookingType === 'package') {
      if (!isValidUuid(dto.packageId)) {
        throw new BadRequestException('packageId is required for package bookings');
      }
      if (dto.durationMinutes !== undefined) {
        throw new BadRequestException('durationMinutes is forbidden for package bookings');
      }
    } else {
      if (dto.packageId !== undefined) {
        throw new BadRequestException('packageId is forbidden for custom bookings');
      }
      if (!Number.isInteger(dto.durationMinutes) || (dto.durationMinutes ?? 0) <= 0) {
        throw new BadRequestException('durationMinutes is required for custom bookings');
      }
    }

    if (!isValidCalendarDate(dto.eventDate)) {
      throw new BadRequestException('eventDate must be a real calendar date');
    }
    if (isPastEventDate(dto.eventDate)) {
      throw new BadRequestException('eventDate cannot be in the past');
    }

    if (!Number.isInteger(dto.guestCount) || dto.guestCount <= 0) {
      throw new BadRequestException('guestCount must be a positive integer');
    }

    if (typeof dto.venueType !== 'string' || dto.venueType.length === 0 || dto.venueType.length > 50) {
      throw new BadRequestException('venueType is required and must not exceed 50 characters');
    }
    if (typeof dto.venueAddress !== 'string' || dto.venueAddress.length === 0) {
      throw new BadRequestException('venueAddress is required');
    }

    const songIds = dto.songIds ?? [];
    if (!Array.isArray(songIds) || songIds.some((id) => !isValidUuid(id))) {
      throw new BadRequestException('songIds must contain uuid values');
    }
    if (new Set(songIds).size !== songIds.length) {
      throw new BadRequestException('songIds must not contain duplicates');
    }

    const addons = dto.addons ?? [];
    if (!Array.isArray(addons)) {
      throw new BadRequestException('addons must be an array');
    }
    const addonIds: string[] = [];
    for (const addon of addons) {
      if (!addon || !isValidUuid(addon.addonId)) {
        throw new BadRequestException('addons.addonId must be a uuid');
      }
      if (!Number.isInteger(addon.quantity) || addon.quantity <= 0) {
        throw new BadRequestException('addons.quantity must be a positive integer');
      }
      addonIds.push(addon.addonId);
    }
    if (new Set(addonIds).size !== addonIds.length) {
      throw new BadRequestException('addons must not contain duplicates');
    }
  }

  private validateStatusFilter(status: string | undefined): void {
    if (status !== undefined && !BOOKING_STATUS_NAMES.includes(status as never)) {
      throw new BadRequestException('status is not a valid booking status');
    }
  }

  private validateAdminFilters(query: AdminBookingListQueryDto): void {
    if (query.bandId !== undefined && !isValidUuid(query.bandId)) {
      throw new BadRequestException('bandId must be a uuid');
    }
    if (query.userId !== undefined && !isValidUuid(query.userId)) {
      throw new BadRequestException('userId must be a uuid');
    }
    if (query.fromDate !== undefined && !isValidCalendarDate(query.fromDate)) {
      throw new BadRequestException('fromDate must be a real calendar date');
    }
    if (query.toDate !== undefined && !isValidCalendarDate(query.toDate)) {
      throw new BadRequestException('toDate must be a real calendar date');
    }
    if (
      query.fromDate !== undefined &&
      query.toDate !== undefined &&
      query.fromDate > query.toDate
    ) {
      throw new BadRequestException('fromDate cannot be later than toDate');
    }
  }

  private toResponse(
    booking: Booking,
    statusName: string,
    songs: BookingSong[] = [],
    addons: BookingAddon[] = [],
    payments: Payment[] = [],
    detailed = false,
  ): BookingResponseDto {
    const base: BookingResponseDto = {
      id: booking.id,
      userId: booking.userId,
      bandId: booking.bandId,
      packageId: booking.packageId ?? null,
      eventTypeId: booking.eventTypeId,
      status: statusName,
      bookingType: booking.bookingType,
      eventDate: asText(booking.eventDate),
      startTime: asText(booking.startTime),
      endTime: asText(booking.endTime),
      guestCount: booking.guestCount,
      durationMinutes: booking.durationMinutes,
      venueType: booking.venueType,
      venueAddress: booking.venueAddress,
      totalPrice: asText(booking.totalPrice),
      depositAmount: asText(booking.depositAmount),
      specialRequest: booking.specialRequest ?? null,
      extraSongRequest: booking.extraSongRequest ?? null,
      depositDueAt: booking.depositDueAt ?? null,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
    };

    if (!detailed) {
      return base;
    }

    return {
      ...base,
      songs: songs.map((song) => ({ songId: song.songId })),
      addons: addons.map((addon) => ({
        addonId: addon.addonId,
        quantity: addon.quantity,
        unitPrice: asText(addon.unitPrice),
      })),
      payments: payments.map((payment) => ({
        id: payment.id,
        bookingId: payment.bookingId,
        amount: asText(payment.amount),
        paymentType: payment.paymentType,
        status: payment.status,
        providerReference: payment.providerReference ?? null,
        paidAt: payment.paidAt ?? null,
        createdAt: payment.createdAt,
      })),
    };
  }
}
