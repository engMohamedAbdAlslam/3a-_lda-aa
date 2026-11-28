import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  BOOKING_STATUS_NAMES,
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

const CONFIRMED_STATUS_NAME = BOOKING_STATUS_NAMES[1];
const DEPOSIT_PAYMENT_TYPE = PAYMENT_TYPES[0];
const PENDING_PAYMENT_STATUS = PAYMENT_STATUSES[0];
const PAID_PAYMENT_STATUS = PAYMENT_STATUSES[1];
const FAILED_PAYMENT_STATUS = PAYMENT_STATUSES[2];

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

      const currentStatus = await manager
        .getRepository(BookingStatus)
        .findOne({ where: { id: lockedBooking.statusId } });

      if (!currentStatus) {
        throw new InternalServerErrorException('Booking status is missing');
      }

      if (currentStatus.name !== CONFIRMED_STATUS_NAME) {
        throw new ConflictException(
          `Payment requires a confirmed booking, current status is ${currentStatus.name}`,
        );
      }

      const totalCents = parseDecimalToCents(asText(lockedBooking.totalPrice));
      if (totalCents <= 0) {
        throw new ConflictException('Booking totalPrice must be greater than zero');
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
          throw new ConflictException('A paid deposit already exists for this booking');
        }

        const depositCents = parseDecimalToCents(asText(lockedBooking.depositAmount));
        if (depositCents <= 0) {
          throw new ConflictException('depositAmount must be greater than zero');
        }
        if (depositCents > remainingCents) {
          throw new ConflictException('Deposit amount exceeds the remaining total');
        }
        amountCents = depositCents;
      } else {
        amountCents = remainingCents;
        if (amountCents <= 0) {
          throw new ConflictException('The booking is already paid in full');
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
      const chargeResult = await this.paymentProvider.charge(chargeAmount, bookingId);

      return paymentsRepository.save({
        ...pendingPayment,
        status: chargeResult.success ? PAID_PAYMENT_STATUS : FAILED_PAYMENT_STATUS,
        providerReference: chargeResult.providerReference ?? null,
        paidAt: chargeResult.success ? new Date() : null,
      });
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
