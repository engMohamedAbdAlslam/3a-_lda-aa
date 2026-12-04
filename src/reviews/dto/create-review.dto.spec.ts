import { ValidationPipe } from '@nestjs/common';
import { CreateReviewDto } from './create-review.dto.js';

const BOOKING_ID = '66666666-6666-4666-8666-666666666666';
const USER_ID = '11111111-1111-4111-8111-111111111111';
const BAND_ID = '22222222-2222-4222-8222-222222222222';

function validate(body: Record<string, unknown>) {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  return pipe.transform(body, { type: 'body', metatype: CreateReviewDto });
}

describe('CreateReviewDto', () => {
  it.each([1, 5])('accepts the rating %i', async (rating) => {
    await expect(
      validate({ bookingId: BOOKING_ID, rating }),
    ).resolves.toBeDefined();
  });

  it('accepts a comment at the 1000 character limit', async () => {
    await expect(
      validate({
        bookingId: BOOKING_ID,
        rating: 4,
        comment: 'a'.repeat(1000),
      }),
    ).resolves.toBeDefined();
  });

  it('accepts an omitted comment', async () => {
    const result = await validate({ bookingId: BOOKING_ID, rating: 4 });

    expect(result.comment).toBeUndefined();
  });

  it.each([0, 6, 3.5])('rejects the rating %s', async (rating) => {
    await expect(
      validate({ bookingId: BOOKING_ID, rating }),
    ).rejects.toThrow();
  });

  it('rejects a rating sent as a string', async () => {
    await expect(
      validate({ bookingId: BOOKING_ID, rating: '5' }),
    ).rejects.toThrow();
  });

  it('rejects a comment longer than 1000 characters', async () => {
    await expect(
      validate({
        bookingId: BOOKING_ID,
        rating: 4,
        comment: 'a'.repeat(1001),
      }),
    ).rejects.toThrow();
  });

  it('rejects an invalid bookingId', async () => {
    await expect(
      validate({ bookingId: 'not-a-uuid', rating: 4 }),
    ).rejects.toThrow();
  });

  it('rejects userId in the body', async () => {
    await expect(
      validate({ bookingId: BOOKING_ID, rating: 4, userId: USER_ID }),
    ).rejects.toThrow();
  });

  it('rejects bandId in the body', async () => {
    await expect(
      validate({ bookingId: BOOKING_ID, rating: 4, bandId: BAND_ID }),
    ).rejects.toThrow();
  });
});
