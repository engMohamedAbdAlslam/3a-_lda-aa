import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  RequestTimeoutException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  BOOKING_STATUS,
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
} from '../common/constants/app.constants.js';
import {
  asText,
  decimalStringFromCents,
  isAdmin,
  parseDecimalToCents,
} from '../bookings/booking.utils.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { BookingStatus } from '../booking-statuses/entities/booking-status.entity.js';
import { Payment } from './entities/payment.entity.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import { PaymentResponseDto } from './dto/payment-response.dto.js';
import { PAYMENT_PROVIDER } from './payment.provider.js';
import type { PaymentProvider } from './payment.provider.js';

const DEPOSIT_PAYMENT_TYPE = PAYMENT_TYPES[0];
const PENDING_PAYMENT_STATUS = PAYMENT_STATUSES[0];
const PAID_PAYMENT_STATUS = PAYMENT_STATUSES[1];
const FAILED_PAYMENT_STATUS = PAYMENT_STATUSES[2];

export const PAYMENT_PROVIDER_TIMEOUT_MS = 10_000;

export const PAYMENT_ERROR_CODES = {
  notAllowed: 'PAYMENT_NOT_ALLOWED',
  providerTimeout: 'PAYMENT_PROVIDER_TIMEOUT',
  depositWindowExpired: 'DEPOSIT_WINDOW_EXPIRED',
  depositAlreadyPaid: 'DEPOSIT_ALREADY_PAID',
  bookingAlreadyPaid: 'BOOKING_ALREADY_PAID',
  invalidAmount: 'INVALID_PAYMENT_AMOUNT',
} as const;

function paymentConflict(code: string, message: string): ConflictException {
  return new ConflictException({ code, message });
}

async function chargeWithTimeout(
  provider: PaymentProvider,
  amount: number,
  bookingId: string,
): Promise<Awaited<ReturnType<PaymentProvider['charge']>>> {
  let timer: NodeJS.Timeout | undefined;

  try {
    return await Promise.race([
      provider.charge(amount, bookingId),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(
            new RequestTimeoutException({
              code: PAYMENT_ERROR_CODES.providerTimeout,
              message: 'Payment provider timed out',
            }),
          );
        }, PAYMENT_PROVIDER_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentsRepository: Repository<Payment>,
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
    private readonly dataSource: DataSource,
    @Inject(PAYMENT_PROVIDER)
    private readonly paymentProvider: PaymentProvider,
  ) {}

  async create(
    userId: string,
    bookingId: string,
    dto: CreatePaymentDto,
  ): Promise<PaymentResponseDto> {
    const payment = await this.dataSource.transaction(async (manager) => {
      const bookingsRepository = manager.getRepository(Booking);
      const lockedBooking = await bookingsRepository.findOne({
        where: { id: bookingId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedBooking || lockedBooking.userId !== userId) {
        throw new NotFoundException('Booking not found');
      }

      const statusesRepository = manager.getRepository(BookingStatus);
      const currentStatus = await statusesRepository.findOne({
        where: { id: lockedBooking.statusId },
      });

      if (!currentStatus) {
        throw new InternalServerErrorException('Booking status is missing');
      }

      const isAwaitingDeposit =
        currentStatus.name === BOOKING_STATUS.awaitingDeposit;
      const isConfirmed = currentStatus.name === BOOKING_STATUS.confirmed;

      if (!isAwaitingDeposit && !isConfirmed) {
        throw paymentConflict(
          PAYMENT_ERROR_CODES.notAllowed,
          `Payment requires an awaiting_deposit or confirmed booking, current status is ${currentStatus.name}`,
        );
      }

      let confirmedStatus: BookingStatus | null = null;

      if (isAwaitingDeposit) {
        if (!lockedBooking.depositDueAt) {
          throw paymentConflict(
            PAYMENT_ERROR_CODES.depositWindowExpired,
            'This booking has no deposit deadline',
          );
        }

        const [{ now }] = await manager.query<{ now: Date }[]>(
          'SELECT now() AS now',
        );
        const databaseNow = now instanceof Date ? now : new Date(now);
        const depositDueAt =
          lockedBooking.depositDueAt instanceof Date
            ? lockedBooking.depositDueAt
            : new Date(lockedBooking.depositDueAt);

        if (databaseNow.getTime() >= depositDueAt.getTime()) {
          throw paymentConflict(
            PAYMENT_ERROR_CODES.depositWindowExpired,
            'The deposit deadline has passed',
          );
        }

        confirmedStatus = await statusesRepository.findOne({
          where: { name: BOOKING_STATUS.confirmed },
        });

        if (!confirmedStatus) {
          throw new InternalServerErrorException(
            'Booking status confirmed is missing',
          );
        }
      }

      const totalCents = parseDecimalToCents(asText(lockedBooking.totalPrice));
      if (totalCents <= 0) {
        throw paymentConflict(
          PAYMENT_ERROR_CODES.invalidAmount,
          'Booking totalPrice must be greater than zero',
        );
      }

      const paymentsRepository = manager.getRepository(Payment);
      const paidPayments = await paymentsRepository.find({
        where: { bookingId, status: PAID_PAYMENT_STATUS },
      });

      const paidCents = paidPayments.reduce(
        (sum, paidPayment) => sum + parseDecimalToCents(asText(paidPayment.amount)),
        0,
      );
      const remainingCents = totalCents - paidCents;

      let amountCents: number;
      if (dto.paymentType === DEPOSIT_PAYMENT_TYPE) {
        if (paidPayments.some((paidPayment) => paidPayment.paymentType === DEPOSIT_PAYMENT_TYPE)) {
          throw paymentConflict(
            PAYMENT_ERROR_CODES.depositAlreadyPaid,
            'A paid deposit already exists for this booking',
          );
        }

        const depositCents = parseDecimalToCents(asText(lockedBooking.depositAmount));
        if (depositCents <= 0) {
          throw paymentConflict(
            PAYMENT_ERROR_CODES.invalidAmount,
            'depositAmount must be greater than zero',
          );
        }
        if (depositCents > remainingCents) {
          throw paymentConflict(
            PAYMENT_ERROR_CODES.invalidAmount,
            'Deposit amount exceeds the remaining total',
          );
        }
        amountCents = depositCents;
      } else {
        amountCents = remainingCents;
        if (amountCents <= 0) {
          throw paymentConflict(
            PAYMENT_ERROR_CODES.bookingAlreadyPaid,
            'The booking is already paid in full',
          );
        }
      }

      const pendingPayment = await paymentsRepository.save(
        paymentsRepository.create({
          bookingId,
          amount: decimalStringFromCents(amountCents) as unknown as number,
          paymentType: dto.paymentType,
          status: PENDING_PAYMENT_STATUS,
          providerReference: null,
          paidAt: null,
        }),
      );

      const chargeAmount = Number(decimalStringFromCents(amountCents));
      const chargeResult = await chargeWithTimeout(
        this.paymentProvider,
        chargeAmount,
        bookingId,
      );

      const savedPayment = await paymentsRepository.save({
        ...pendingPayment,
        status: chargeResult.success ? PAID_PAYMENT_STATUS : FAILED_PAYMENT_STATUS,
        providerReference: chargeResult.providerReference ?? null,
        paidAt: chargeResult.success ? new Date() : null,
      });

      if (chargeResult.success && isAwaitingDeposit && confirmedStatus) {
        await bookingsRepository.save({
          ...lockedBooking,
          statusId: confirmedStatus.id,
          updatedAt: new Date(),
        } as Booking);
      }

      return savedPayment;
    });

    return this.toResponse(payment);
  }

  async findAll(
    userId: string,
    role: string,
    bookingId: string,
  ): Promise<PaymentResponseDto[]> {
    const booking = await this.bookingsRepository.findOne({ where: { id: bookingId } });

    if (!booking || (booking.userId !== userId && !isAdmin({ role }))) {
      throw new NotFoundException('Booking not found');
    }

    const payments = await this.paymentsRepository.find({
      where: { bookingId },
      order: { createdAt: 'ASC' },
    });

    return payments.map((payment) => this.toResponse(payment));
  }

  private toResponse(payment: Payment): PaymentResponseDto {
    return {
      id: payment.id,
      bookingId: payment.bookingId,
      amount: asText(payment.amount),
      paymentType: payment.paymentType,
      status: payment.status,
      providerReference: payment.providerReference ?? null,
      paidAt: payment.paidAt ?? null,
      createdAt: payment.createdAt,
    };
  }
}
