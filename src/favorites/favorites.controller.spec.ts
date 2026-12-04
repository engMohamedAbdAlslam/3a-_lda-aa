import { GUARDS_METADATA, HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { FavoritesController } from './favorites.controller.js';
import { FavoritesService } from './favorites.service.js';

const USER = {
  id: '11111111-1111-4111-8111-111111111111',
  phone: '0999000000',
  role: 'user',
};

const OTHER_USER_ID = '12111111-1111-4111-8111-111111111111';
const BAND_ID = '22222222-2222-4222-8222-222222222222';

describe('FavoritesController', () => {
  let controller: FavoritesController;

  const service = {
    add: vi.fn(),
    remove: vi.fn(),
    findAll: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FavoritesController],
      providers: [{ provide: FavoritesService, useValue: service }],
    }).compile();

    controller = module.get(FavoritesController);
  });

  function handlerOf(name: 'findAll' | 'create' | 'remove'): unknown {
    return (controller as unknown as Record<string, unknown>)[name];
  }

  it('lists favorites with the user id taken from the token', async () => {
    const query = { page: 2, limit: 5 };
    const page = {
      items: [],
      total: 0,
      page: 2,
      limit: 5,
    };
    service.findAll.mockResolvedValue(page);

    await expect(controller.findAll(USER, query)).resolves.toEqual(page);
    expect(service.findAll).toHaveBeenCalledWith(USER.id, query);
  });

  it('creates a favorite with the user id taken from the token', async () => {
    const dto = { bandId: BAND_ID };
    const created = { favoritedAt: new Date(), band: { id: BAND_ID } };
    service.add.mockResolvedValue(created);

    await expect(controller.create(USER, dto)).resolves.toEqual(created);
    expect(service.add).toHaveBeenCalledWith(USER.id, dto);
  });

  it('ignores a userId sent in the body and uses the token user', async () => {
    const dto = { bandId: BAND_ID, userId: OTHER_USER_ID };
    service.add.mockResolvedValue({ favoritedAt: new Date(), band: {} });

    await controller.create(USER, dto);

    expect(service.add).toHaveBeenCalledWith(USER.id, dto);
    expect(service.add.mock.calls[0][0]).not.toBe(OTHER_USER_ID);
  });

  it('removes a favorite with the user id and the path band id', async () => {
    service.remove.mockResolvedValue(undefined);

    await expect(controller.remove(USER, BAND_ID)).resolves.toBeUndefined();
    expect(service.remove).toHaveBeenCalledWith(USER.id, BAND_ID);
  });

  it('protects GET /favorites with JwtAuthGuard', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, handlerOf('findAll'))).toEqual([
      JwtAuthGuard,
    ]);
  });

  it('protects POST /favorites with JwtAuthGuard', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, handlerOf('create'))).toEqual([
      JwtAuthGuard,
    ]);
  });

  it('protects DELETE /favorites/:bandId with JwtAuthGuard', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, handlerOf('remove'))).toEqual([
      JwtAuthGuard,
    ]);
  });

  it('answers DELETE /favorites/:bandId with 204', () => {
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, handlerOf('remove'))).toBe(
      204,
    );
  });
});
