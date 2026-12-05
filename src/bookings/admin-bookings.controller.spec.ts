import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { AdminBookingsController } from './admin-bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { PERMISSION_CODES } from '../common/constants/app.constants.js';
import { REQUIRE_PERMISSIONS_KEY } from '../common/decorators/require-permissions.decorator.js';
import { QuoteBookingDto } from './dto/quote-booking.dto.js';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto.js';

describe('AdminBookingsController', () => {
  let controller: AdminBookingsController;

  const service = {
    findAllAdmin: vi.fn(),
    changeStatus: vi.fn(),
    quoteBooking: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminBookingsController],
      providers: [{ provide: BookingsService, useValue: service }],
    })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AdminBookingsController);
  });

  it('returns the paginated admin list', async () => {
    const query = { status: 'pending', page: 1, limit: 20 };
    const result = { items: [], total: 0, page: 1, limit: 20 };
    service.findAllAdmin.mockResolvedValue(result);

    await expect(controller.findAll(query)).resolves.toBe(result);
    expect(service.findAllAdmin).toHaveBeenCalledWith(query);
  });

  it('requires bookings.read on GET /admin/bookings', () => {
    expect(Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, controller.findAll)).toEqual([
      PERMISSION_CODES.bookingsRead,
    ]);
  });

  it('updates a status through the service with the target from the body', async () => {
    const result = { id: 'booking-1', status: 'awaiting_deposit' };
    service.changeStatus.mockResolvedValue(result);

    await expect(
      controller.updateStatus('booking-1', { status: 'awaiting_deposit' }),
    ).resolves.toBe(result);
    expect(service.changeStatus).toHaveBeenCalledWith('booking-1', 'awaiting_deposit');
  });

  it('requires bookings.update on PATCH /admin/bookings/:id/status', () => {
    expect(Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, controller.updateStatus)).toEqual([
      PERMISSION_CODES.bookingsUpdate,
    ]);
  });

  it('quotes through the service with the amounts from the body', async () => {
    const dto: QuoteBookingDto = { totalPrice: '1500.50', depositAmount: '450.15' };
    service.quoteBooking.mockResolvedValue({ id: 'booking-1' });

    await expect(controller.quote('booking-1', dto)).resolves.toEqual({ id: 'booking-1' });
    expect(service.quoteBooking).toHaveBeenCalledWith('booking-1', dto);
  });

  it('requires bookings.update on PATCH /admin/bookings/:id/quote', () => {
    expect(Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, controller.quote)).toEqual([
      PERMISSION_CODES.bookingsUpdate,
    ]);
  });

  it('does not expose GET /admin/bookings/:id', () => {
    expect((controller as unknown as { findOne?: unknown }).findOne).toBeUndefined();
  });

  it('accepts only awaiting_deposit rejected and completed in the status body', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    for (const status of ['awaiting_deposit', 'rejected', 'completed']) {
      await expect(
        pipe.transform({ status }, { type: 'body', metatype: UpdateBookingStatusDto }),
      ).resolves.toEqual({ status });
    }
    for (const status of ['confirmed', 'cancelled', 'expired']) {
      await expect(
        pipe.transform({ status }, { type: 'body', metatype: UpdateBookingStatusDto }),
      ).rejects.toThrow();
    }
  });

  it('rejects invalid quote amounts in the body', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        { totalPrice: '100.001', depositAmount: '30.00' },
        { type: 'body', metatype: QuoteBookingDto },
      ),
    ).rejects.toThrow();
    await expect(
      pipe.transform(
        { totalPrice: 100, depositAmount: '30.00' },
        { type: 'body', metatype: QuoteBookingDto },
      ),
    ).rejects.toThrow();
  });
});
