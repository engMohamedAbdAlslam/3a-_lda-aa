import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { REQUIRE_PERMISSIONS_KEY } from '../common/decorators/require-permissions.decorator.js';

const USER = {
  id: '11111111-1111-4111-8111-111111111111',
  phone: '0999000000',
  role: 'user',
};

describe('BookingsController', () => {
  let controller: BookingsController;

  const service = {
    create: vi.fn(),
    findMine: vi.fn(),
    findOne: vi.fn(),
    changeStatus: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BookingsController],
      providers: [{ provide: BookingsService, useValue: service }],
    }).compile();

    controller = module.get(BookingsController);
  });

  it('creates a booking with the id taken from the token', async () => {
    const dto = {
      bookingType: 'custom',
      bandId: '22222222-2222-4222-8222-222222222222',
      eventTypeId: '44444444-4444-4444-8444-444444444444',
      eventDate: '2030-06-15',
      startTime: '18:00',
      guestCount: 50,
      durationMinutes: 120,
      venueType: 'Hall',
      venueAddress: 'Street 1',
    } as CreateBookingDto;
    service.create.mockResolvedValue({ id: 'booking-1' });

    await expect(controller.create(USER, dto)).resolves.toEqual({ id: 'booking-1' });
    expect(service.create).toHaveBeenCalledWith(USER.id, dto);
  });

  it('reads my bookings with the id taken from the token', async () => {
    const query = { page: 1, limit: 20 };
    service.findMine.mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 });

    await controller.findMine(USER, query);

    expect(service.findMine).toHaveBeenCalledWith(USER.id, query);
  });

  it('reads one booking passing the user id and role', async () => {
    service.findOne.mockResolvedValue({ id: 'booking-1' });

    await controller.findOne(USER, 'booking-1');

    expect(service.findOne).toHaveBeenCalledWith(USER.id, USER.role, 'booking-1');
  });

  it('has no RequirePermissions metadata on POST /bookings', () => {
    expect(Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, controller.create)).toBeUndefined();
  });

  it('has no RequirePermissions metadata on GET /bookings/me', () => {
    expect(Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, controller.findMine)).toBeUndefined();
  });

  it('has no RequirePermissions metadata on GET /bookings/:id', () => {
    expect(Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, controller.findOne)).toBeUndefined();
  });

  it('cancels with the id and role taken from the token and answers 200', async () => {
    service.changeStatus.mockResolvedValue({ id: 'booking-1', status: 'cancelled' });

    await expect(controller.cancel(USER, 'booking-1')).resolves.toEqual({
      id: 'booking-1',
      status: 'cancelled',
    });
    expect(service.changeStatus).toHaveBeenCalledWith(
      'booking-1',
      'cancelled',
      USER.id,
      USER.role,
    );
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, controller.cancel)).toBe(200);
  });

  it('has no RequirePermissions metadata on POST /bookings/:id/cancel', () => {
    expect(Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, controller.cancel)).toBeUndefined();
  });

  it('rejects userId in the request body through the global validation settings', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const body = {
      bookingType: 'custom',
      bandId: '22222222-2222-4222-8222-222222222222',
      eventTypeId: '44444444-4444-4444-8444-444444444444',
      eventDate: '2030-06-15',
      startTime: '18:00',
      guestCount: 50,
      durationMinutes: 120,
      venueType: 'Hall',
      venueAddress: 'Street 1',
      userId: '11111111-1111-4111-8111-111111111111',
    };

    await expect(
      pipe.transform(body, { type: 'body', metatype: CreateBookingDto }),
    ).rejects.toThrow();
  });
});
