import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { GUARDS_METADATA, HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PAYMENT_TYPES } from '../common/constants/app.constants.js';
import { REQUIRE_PERMISSIONS_KEY } from '../common/decorators/require-permissions.decorator.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

const USER = {
  id: '11111111-1111-4111-8111-111111111111',
  phone: '0999000000',
  role: 'user',
};
const BOOKING_ID = '66666666-6666-4666-8666-666666666666';

function validationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
}

describe('PaymentsController', () => {
  let controller: PaymentsController;

  const service = {
    create: vi.fn(),
    findAll: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentsController],
      providers: [{ provide: PaymentsService, useValue: service }],
    }).compile();

    controller = module.get(PaymentsController);
  });

  it('POST delegates with the id and user id from the token', async () => {
    const dto: CreatePaymentDto = { paymentType: PAYMENT_TYPES[0] };
    service.create.mockResolvedValue({ id: 'pay-1' });

    await expect(controller.create(USER, BOOKING_ID, dto)).resolves.toEqual({ id: 'pay-1' });
    expect(service.create).toHaveBeenCalledWith(USER.id, BOOKING_ID, dto);
  });

  it('GET delegates with the id user id and role', async () => {
    service.findAll.mockResolvedValue([]);

    await expect(controller.findAll(USER, BOOKING_ID)).resolves.toEqual([]);
    expect(service.findAll).toHaveBeenCalledWith(USER.id, USER.role, BOOKING_ID);
  });

  it('POST has no RequirePermissions metadata', () => {
    expect(Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, controller.create)).toBeUndefined();
  });

  it('GET has no RequirePermissions metadata', () => {
    expect(Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, controller.findAll)).toBeUndefined();
  });

  it('POST applies JwtAuthGuard', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, controller.create)).toContain(JwtAuthGuard);
  });

  it('GET applies JwtAuthGuard', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, controller.findAll)).toContain(JwtAuthGuard);
  });

  it('POST keeps the default 201 status', () => {
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, controller.create)).toBeUndefined();
  });

  it('accepts deposit and full in the body', async () => {
    for (const paymentType of PAYMENT_TYPES) {
      await expect(
        validationPipe().transform(
          { paymentType },
          { type: 'body', metatype: CreatePaymentDto },
        ),
      ).resolves.toEqual({ paymentType });
    }
  });

  it('rejects an unknown paymentType', async () => {
    await expect(
      validationPipe().transform(
        { paymentType: 'partial' },
        { type: 'body', metatype: CreatePaymentDto },
      ),
    ).rejects.toThrow();
  });

  it('rejects a missing paymentType', async () => {
    await expect(
      validationPipe().transform({}, { type: 'body', metatype: CreatePaymentDto }),
    ).rejects.toThrow();
  });

  it('rejects an amount field in the body', async () => {
    await expect(
      validationPipe().transform(
        { paymentType: PAYMENT_TYPES[0], amount: '300.00' },
        { type: 'body', metatype: CreatePaymentDto },
      ),
    ).rejects.toThrow();
  });

  it('rejects a userId field in the body', async () => {
    await expect(
      validationPipe().transform(
        { paymentType: PAYMENT_TYPES[0], userId: USER.id },
        { type: 'body', metatype: CreatePaymentDto },
      ),
    ).rejects.toThrow();
  });
});
