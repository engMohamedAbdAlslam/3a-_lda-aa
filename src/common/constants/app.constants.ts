export const SEEDED_ROLE_NAMES = ['admin', 'user'] as const;
export type SeededRoleName = (typeof SEEDED_ROLE_NAMES)[number];

export const APP_TIMEZONE = '+03:00';

/**
 * Whole-hour offset of APP_TIMEZONE, used by SQL that shifts local wall time
 * to UTC. PostgreSQL reads a numeric zone like '+03:00' with the opposite
 * POSIX sign, so the expiry queries subtract this offset explicitly.
 */
export const APP_TIMEZONE_OFFSET_HOURS = Number(APP_TIMEZONE.slice(0, 3));
export const DEPOSIT_PERCENTAGE = 20;

/** Hours a booking stays in awaiting_deposit before the hold expires. */
export const DEPOSIT_WINDOW_HOURS = 24;

/** No deposit can be paid once the event is this close. */
export const DEPOSIT_CUTOFF_BEFORE_EVENT_HOURS = 1;

export const WORKING_HOURS_START = '09:00';
export const WORKING_HOURS_END = '23:00';
export const SLOT_INTERVAL_MINUTES = 15;

export const BOOKING_STATUS = {
  pending: 'pending',
  awaitingDeposit: 'awaiting_deposit',
  confirmed: 'confirmed',
  expired: 'expired',
  rejected: 'rejected',
  cancelled: 'cancelled',
  completed: 'completed',
} as const;

export type BookingStatusName =
  (typeof BOOKING_STATUS)[keyof typeof BOOKING_STATUS];

export const BOOKING_STATUS_NAMES = [
  BOOKING_STATUS.pending,
  BOOKING_STATUS.awaitingDeposit,
  BOOKING_STATUS.confirmed,
  BOOKING_STATUS.expired,
  BOOKING_STATUS.rejected,
  BOOKING_STATUS.cancelled,
  BOOKING_STATUS.completed,
] as const;

export const EVENT_TYPE_SEED_NAMES = [
  'Wedding',
  'Birthday',
  'Corporate Event',
  'Graduation',
] as const;

export const PAYMENT_TYPES = ['deposit', 'full'] as const;
export const PAYMENT_STATUSES = ['pending', 'paid', 'failed'] as const;
export const BOOKING_TYPES = ['package', 'custom'] as const;

export const ADMIN_BOOKING_STATUS_UPDATES = [
  'awaiting_deposit',
  'rejected',
  'completed',
] as const;

export const BOOKING_TRANSITIONS: Record<
  BookingStatusName,
  readonly BookingStatusName[]
> = {
  pending: [
    BOOKING_STATUS.awaitingDeposit,
    BOOKING_STATUS.rejected,
    BOOKING_STATUS.cancelled,
    BOOKING_STATUS.expired,
  ],
  awaiting_deposit: [
    BOOKING_STATUS.confirmed,
    BOOKING_STATUS.expired,
    BOOKING_STATUS.rejected,
    BOOKING_STATUS.cancelled,
  ],
  confirmed: [BOOKING_STATUS.completed, BOOKING_STATUS.cancelled],
  expired: [],
  rejected: [],
  cancelled: [],
  completed: [],
} as const;

export const PERMISSION_CODES = {
  eventTypesCreate: 'event_types.create',
  eventTypesUpdate: 'event_types.update',
  eventTypesDelete: 'event_types.delete',
  bookingsRead: 'bookings.read',
  bookingsUpdate: 'bookings.update',
} as const;
