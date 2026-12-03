import {
  DEPOSIT_PERCENTAGE,
  SEEDED_ROLE_NAMES,
} from '../common/constants/app.constants.js';
import {
  computeBookingTimes,
  decimalStringFromCents,
  depositCentsFromTotal,
  isAdmin,
  isBookingTransitionAllowed,
  isPastEventDate,
  isValidCalendarDate,
  parseDecimalToCents,
  priceToCents,
} from './booking.utils.js';

describe('booking utils', () => {
  describe('computeBookingTimes', () => {
    it('computes startsAt using APP_TIMEZONE and endsAt from duration', () => {
      const result = computeBookingTimes('2030-06-15', '18:00', 180);

      expect(result.startsAt.toISOString()).toBe('2030-06-15T15:00:00.000Z');
      expect(result.endsAt.toISOString()).toBe('2030-06-15T18:00:00.000Z');
      expect(result.endTime).toBe('21:00:00');
    });

    it('allows midnight crossing and keeps eventDate as the start date', () => {
      const result = computeBookingTimes('2030-06-15', '23:00', 120);

      expect(result.endTime).toBe('01:00:00');
      expect(result.startsAt.toISOString()).toBe('2030-06-15T20:00:00.000Z');
    });

    it('rejects an impossible calendar date', () => {
      expect(() => computeBookingTimes('2030-02-30', '18:00', 60)).toThrow();
    });

    it('rejects an invalid HH:mm value', () => {
      expect(() => computeBookingTimes('2030-06-15', '24:00', 60)).toThrow();
    });

    it('rejects a non-positive duration', () => {
      expect(() => computeBookingTimes('2030-06-15', '18:00', 0)).toThrow();
    });
  });

  describe('isValidCalendarDate', () => {
    it('accepts real dates and rejects impossible ones', () => {
      expect(isValidCalendarDate('2028-02-29')).toBe(true);
      expect(isValidCalendarDate('2030-02-30')).toBe(false);
      expect(isValidCalendarDate('2030-13-01')).toBe(false);
    });
  });

  describe('isPastEventDate', () => {
    it('compares against the fixed timezone', () => {
      const now = new Date('2030-06-15T20:30:00.000Z');

      expect(isPastEventDate('2030-06-15', now)).toBe(false);
      expect(isPastEventDate('2030-06-14', now)).toBe(true);
    });
  });

  describe('isAdmin', () => {
    it('uses SEEDED_ROLE_NAMES[0] which equals admin', () => {
      expect(SEEDED_ROLE_NAMES[0]).toBe('admin');
      expect(isAdmin({ role: SEEDED_ROLE_NAMES[0] })).toBe(true);
      expect(isAdmin({ role: 'user' })).toBe(false);
    });
  });

  describe('isBookingTransitionAllowed', () => {
    it('allows exactly the five configured transitions', () => {
      expect(isBookingTransitionAllowed('pending', 'confirmed')).toBe(true);
      expect(isBookingTransitionAllowed('pending', 'rejected')).toBe(true);
      expect(isBookingTransitionAllowed('pending', 'cancelled')).toBe(true);
      expect(isBookingTransitionAllowed('confirmed', 'completed')).toBe(true);
      expect(isBookingTransitionAllowed('confirmed', 'cancelled')).toBe(true);
    });

    it('rejects every other transition including cancelled as an admin update', () => {
      expect(isBookingTransitionAllowed('pending', 'pending')).toBe(false);
      expect(isBookingTransitionAllowed('pending', 'completed')).toBe(false);
      expect(isBookingTransitionAllowed('confirmed', 'confirmed')).toBe(false);
      expect(isBookingTransitionAllowed('confirmed', 'rejected')).toBe(false);
      for (const from of ['rejected', 'cancelled', 'completed']) {
        for (const to of ['pending', 'confirmed', 'rejected', 'cancelled', 'completed']) {
          expect(isBookingTransitionAllowed(from, to)).toBe(false);
        }
      }
    });
  });

  describe('money helpers', () => {
    it('parses decimal strings into integer cents without float arithmetic', () => {
      expect(parseDecimalToCents('1500.50')).toBe(150050);
      expect(parseDecimalToCents('450.15')).toBe(45015);
      expect(parseDecimalToCents('7')).toBe(700);
      expect(parseDecimalToCents('0.09')).toBe(9);
    });

    it('rejects malformed or unsafe amounts', () => {
      expect(() => parseDecimalToCents('100.001')).toThrow();
      expect(() => parseDecimalToCents('-1.00')).toThrow();
      expect(() => parseDecimalToCents(100 as unknown as string)).toThrow();
      expect(() => parseDecimalToCents('99999999999.99')).toThrow();
    });

    it('converts prices to integer cents', () => {
      expect(priceToCents(1000)).toBe(100000);
      expect(priceToCents(0.1)).toBe(10);
      expect(priceToCents(0.2)).toBe(20);
    });

    it('rejects a non-finite price', () => {
      expect(() => priceToCents(Number.NaN)).toThrow();
    });

    it('rounds the deposit to two decimals', () => {
      expect(depositCentsFromTotal(140000)).toBe(28000);
      expect(depositCentsFromTotal(30)).toBe(6);
      expect(depositCentsFromTotal(25)).toBe(5);
    });

    it('computes the deposit from DEPOSIT_PERCENTAGE', () => {
      const totalCents = 12345;
      const expected = Math.round((totalCents * DEPOSIT_PERCENTAGE) / 100);

      expect(depositCentsFromTotal(totalCents)).toBe(expected);
    });

    it('formats cents as a decimal string with two decimals', () => {
      expect(decimalStringFromCents(140000)).toBe('1400.00');
      expect(decimalStringFromCents(30)).toBe('0.30');
      expect(decimalStringFromCents(0)).toBe('0.00');
    });
  });
});
