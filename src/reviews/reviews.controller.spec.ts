import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { BandReviewsController } from './band-reviews.controller.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';

const USER = {
  id: '11111111-1111-4111-8111-111111111111',
  phone: '0999000000',
  role: 'user',
};

const BAND_ID = '22222222-2222-4222-8222-222222222222';

describe('ReviewsController', () => {
  let controller: ReviewsController;

  const service = {
    create: vi.fn(),
    findByBand: vi.fn(),
    getSummary: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReviewsController, BandReviewsController],
      providers: [{ provide: ReviewsService, useValue: service }],
    }).compile();

    controller = module.get(ReviewsController);
  });

  it('creates a review with the user id taken from the token', async () => {
    const dto = {
      bookingId: '66666666-6666-4666-8666-666666666666',
      rating: 5,
      comment: 'خدمة ممتازة',
    };
    service.create.mockResolvedValue({ id: 'review-1' });

    await expect(controller.create(USER, dto)).resolves.toEqual({
      id: 'review-1',
    });
    expect(service.create).toHaveBeenCalledWith(USER.id, dto);
  });

  it('protects POST /reviews with JwtAuthGuard', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, controller.create)).toEqual([
      JwtAuthGuard,
    ]);
  });
});

describe('BandReviewsController', () => {
  let controller: BandReviewsController;

  const service = {
    create: vi.fn(),
    findByBand: vi.fn(),
    getSummary: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReviewsController, BandReviewsController],
      providers: [{ provide: ReviewsService, useValue: service }],
    }).compile();

    controller = module.get(BandReviewsController);
  });

  it('lists band reviews without authentication', async () => {
    const query = { page: 1, limit: 20 };
    service.findByBand.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 20,
    });

    await controller.findAll(BAND_ID, query);

    expect(service.findByBand).toHaveBeenCalledWith(BAND_ID, query);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, controller.findAll),
    ).toBeUndefined();
  });

  it('returns the band review summary without authentication', async () => {
    service.getSummary.mockResolvedValue({
      averageRating: 4.5,
      reviewCount: 2,
    });

    await expect(controller.getSummary(BAND_ID)).resolves.toEqual({
      averageRating: 4.5,
      reviewCount: 2,
    });
    expect(service.getSummary).toHaveBeenCalledWith(BAND_ID);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, controller.getSummary),
    ).toBeUndefined();
  });
});
