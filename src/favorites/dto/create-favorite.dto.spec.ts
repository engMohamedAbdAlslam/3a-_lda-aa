import { ValidationPipe } from '@nestjs/common';
import { CreateFavoriteDto } from './create-favorite.dto.js';
import { FavoriteListQueryDto } from './favorite-list-query.dto.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const BAND_ID = '22222222-2222-4222-8222-222222222222';

function validateBody(body: Record<string, unknown>) {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  return pipe.transform(body, { type: 'body', metatype: CreateFavoriteDto });
}

function validateQuery(query: Record<string, unknown>) {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  return pipe.transform(query, { type: 'query', metatype: FavoriteListQueryDto });
}

describe('CreateFavoriteDto', () => {
  it('accepts a valid bandId uuid', async () => {
    await expect(validateBody({ bandId: BAND_ID })).resolves.toEqual({
      bandId: BAND_ID,
    });
  });

  it.each(['not-a-uuid', '', 42])('rejects the bandId %s', async (bandId) => {
    await expect(validateBody({ bandId })).rejects.toThrow();
  });

  it('rejects a missing bandId', async () => {
    await expect(validateBody({})).rejects.toThrow();
  });

  it('rejects userId in the body', async () => {
    await expect(
      validateBody({ bandId: BAND_ID, userId: USER_ID }),
    ).rejects.toThrow();
  });

  it('rejects any other unknown field in the body', async () => {
    await expect(
      validateBody({ bandId: BAND_ID, unexpected: true }),
    ).rejects.toThrow();
  });
});

describe('FavoriteListQueryDto', () => {
  it('accepts an empty query', async () => {
    await expect(validateQuery({})).resolves.toEqual({});
  });

  it('transforms page and limit strings into numbers', async () => {
    await expect(
      validateQuery({ page: '3', limit: '50' }),
    ).resolves.toEqual({ page: 3, limit: 50 });
  });

  it.each([1, 100])('accepts the limit %i', async (limit) => {
    await expect(validateQuery({ limit })).resolves.toBeDefined();
  });

  it.each([0, 101])('rejects the limit %i', async (limit) => {
    await expect(validateQuery({ limit })).rejects.toThrow();
  });

  it('rejects page 0', async () => {
    await expect(validateQuery({ page: 0 })).rejects.toThrow();
  });

  it('rejects userId in the query', async () => {
    await expect(validateQuery({ userId: USER_ID })).rejects.toThrow();
  });

  it('rejects an unknown query parameter', async () => {
    await expect(validateQuery({ unexpected: 'true' })).rejects.toThrow();
  });
});
