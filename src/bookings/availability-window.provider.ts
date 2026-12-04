import { BadRequestException } from '@nestjs/common';
import {
  APP_TIMEZONE,
  WORKING_HOURS_END,
  WORKING_HOURS_START,
} from '../common/constants/app.constants.js';
import { isValidCalendarDate } from './booking.utils.js';

const HHMM_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const OFFSET_PATTERN = /^([+-])(\d{2}):(\d{2})$/;

export interface AvailabilityWindowProvider {
  getWorkingWindow(date: string): { startsAt: Date; endsAt: Date };
}

function parseOffsetMs(timezone: string): number {
  const match = OFFSET_PATTERN.exec(timezone);
  if (!match) {
    throw new Error('APP_TIMEZONE has an invalid format');
  }
  const sign = match[1] === '-' ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3])) * 60_000;
}

function zonedDate(date: string, hhmm: string, timezone = APP_TIMEZONE): Date {
  if (!isValidCalendarDate(date)) {
    throw new BadRequestException('date must be a real calendar date');
  }
  if (!HHMM_PATTERN.test(hhmm)) {
    throw new BadRequestException('working hours must use HH:mm in 24-hour format');
  }
  const value = new Date(`${date}T${hhmm}:00${timezone}`);
  if (Number.isNaN(value.getTime())) {
    throw new BadRequestException('date and working hours do not form a valid date');
  }
  return value;
}

export class DefaultAvailabilityWindowProvider implements AvailabilityWindowProvider {
  getWorkingWindow(date: string): { startsAt: Date; endsAt: Date } {
    const startsAt = zonedDate(date, WORKING_HOURS_START);
    const endsAt = zonedDate(date, WORKING_HOURS_END);
    if (endsAt <= startsAt) {
      throw new BadRequestException('Working hours end must be after start');
    }
    return { startsAt, endsAt };
  }
}

export function formatInAppTimezone(date: Date, timezone = APP_TIMEZONE): string {
  const offsetMs = parseOffsetMs(timezone);
  const shifted = new Date(date.getTime() + offsetMs);
  const iso = shifted.toISOString().slice(0, 19);
  return `${iso}${timezone}`;
}

export function getTodayInAppTimezone(now = new Date(), timezone = APP_TIMEZONE): string {
  const offsetMs = parseOffsetMs(timezone);
  return new Date(now.getTime() + offsetMs).toISOString().slice(0, 10);
}

export function addCalendarDays(date: string, days: number): string {
  if (!isValidCalendarDate(date)) {
    throw new BadRequestException('date must be a real calendar date');
  }

  const [year, month, day] = date.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));

  return shifted.toISOString().slice(0, 10);
}
