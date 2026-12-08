import { BadRequestException } from '@nestjs/common';
import {
  APP_TIMEZONE,
  BOOKING_TRANSITIONS,
  DEPOSIT_CUTOFF_BEFORE_EVENT_HOURS,
  DEPOSIT_PERCENTAGE,
  DEPOSIT_WINDOW_HOURS,
  SEEDED_ROLE_NAMES,
} from '../common/constants/app.constants.js';
import type { BookingStatusName } from '../common/constants/app.constants.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseOffset(timezone: string): number {
  const match = /^([+-])(\d{2}):(\d{2})$/.exec(timezone);

  if (!match) {
    throw new Error('APP_TIMEZONE has an invalid format');
  }

  const sign = match[1] === '-' ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3])) * 60_000;
}

const OFFSET_MS = parseOffset(APP_TIMEZONE);

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function isValidCalendarDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const candidate = new Date(Date.UTC(year, month - 1, day));

  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

export function isPastEventDate(eventDate: string, now = new Date()): boolean {
  const todayInZone = new Date(now.getTime() + OFFSET_MS).toISOString().slice(0, 10);
  return eventDate < todayInZone;
}

export function computeBookingTimes(
  eventDate: string,
  startTime: string,
  durationMinutes: number,
): { startsAt: Date; endsAt: Date; endTime: string } {
  if (!isValidCalendarDate(eventDate)) {
    throw new BadRequestException('eventDate must be a real calendar date');
  }

  if (!TIME_PATTERN.test(startTime)) {
    throw new BadRequestException('startTime must use HH:mm in 24-hour format');
  }

  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    throw new BadRequestException('durationMinutes must be a positive integer');
  }

  const [hours, minutes] = startTime.split(':');
  const startsAt = new Date(`${eventDate}T${hours}:${minutes}:00${APP_TIMEZONE}`);

  if (Number.isNaN(startsAt.getTime())) {
    throw new BadRequestException('eventDate and startTime do not form a valid date');
  }

  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);
  const shiftedEnd = new Date(endsAt.getTime() + OFFSET_MS);

  return {
    startsAt,
    endsAt,
    endTime: shiftedEnd.toISOString().slice(11, 19),
  };
}

const HOUR_MS = 60 * 60 * 1000;
const DEPOSIT_EVENT_GUARD_MS = 1_000;

/**
 * Computes the deposit deadline for a booking approved at `now`.
 *
 * - Returns null when the event started or starts within one second, meaning
 *   approval must be rejected.
 * - Otherwise the deadline is min(now + 24h, event start - 1h), except inside
 *   the last hour, where it is the last instant before the event.
 */
export function computeDepositDueAt(startsAt: Date, now: Date): Date | null {
  const lastInstantBeforeEvent = startsAt.getTime() - DEPOSIT_EVENT_GUARD_MS;

  if (lastInstantBeforeEvent <= now.getTime()) {
    return null;
  }

  const cutoff = startsAt.getTime() - DEPOSIT_CUTOFF_BEFORE_EVENT_HOURS * HOUR_MS;

  if (cutoff > now.getTime()) {
    return new Date(
      Math.min(now.getTime() + DEPOSIT_WINDOW_HOURS * HOUR_MS, cutoff),
    );
  }

  return new Date(lastInstantBeforeEvent);
}

export function priceToCents(price: number): number {
  if (typeof price !== 'number' || !Number.isFinite(price)) {
    throw new BadRequestException('Invalid price returned by the bands gateway');
  }

  return Math.round(price * 100);
}

export function depositCentsFromTotal(totalCents: number): number {
  return Math.round((totalCents * DEPOSIT_PERCENTAGE) / 100);
}

export function decimalStringFromCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(Math.trunc(cents));
  return `${sign}${Math.trunc(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
}

export function asText(value: unknown): string {
  return typeof value === 'string' ? value : String(value);
}

export function parseDecimalToCents(value: string): number {
  if (typeof value !== 'string' || !/^\d{1,10}(\.\d{1,2})?$/.test(value)) {
    throw new BadRequestException('Amount must be a decimal string with at most two decimals');
  }

  const [whole, fraction = ''] = value.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));

  if (!Number.isSafeInteger(cents)) {
    throw new BadRequestException('Amount is too large');
  }

  return cents;
}

export function isBookingTransitionAllowed(from: string, to: string): boolean {
  return (
    BOOKING_TRANSITIONS[from as keyof typeof BOOKING_TRANSITIONS]?.includes(
      to as BookingStatusName,
    ) ?? false
  );
}

export function isAdmin(user: { role: string }): boolean {
  return user.role === SEEDED_ROLE_NAMES[0];
}
