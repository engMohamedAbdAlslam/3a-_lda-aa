import 'reflect-metadata';
import { DataSource } from 'typeorm';

import { Permission } from './permissions/entities/permission.entity.js';
import { Role } from './roles/entities/role.entity.js';
import { User } from './users/entities/user.entity.js';
import { RefreshToken } from './auth/entities/refresh-token.entity.js';

import { EventType } from './event-types/entities/event-type.entity.js';
import { BookingStatus } from './booking-statuses/entities/booking-status.entity.js';
import { Booking } from './bookings/entities/booking.entity.js';
import { BookingSong } from './bookings/entities/booking-song.entity.js';
import { BookingAddon } from './bookings/entities/booking-addon.entity.js';
import { Payment } from './payments/entities/payment.entity.js';
import { Review } from './reviews/entities/review.entity.js';

import { Band } from './bands/entities/band.entity.js';
import { BandMedia } from './bands/entities/band-media.entity.js';
import { Availability } from './integrations/bands/availability.entity.js';
import { Song } from './bands/entities/song.entity.js';
import { BandPackage } from './bands/entities/band-package.entity.js';
import { Addon } from './bands/entities/addon.entity.js';
import { BandContact } from './bands/entities/band-contact.entity.js';
import { PerformanceType } from './bands/entities/performance-type.entity.js';
import { Theme } from './event-customization/entities/theme.entity.js';
import { Style } from './event-customization/entities/style.entity.js';
import { EventPerformance } from './event-customization/entities/event-performance.entity.js';
import { UserFavoriteBand } from './favorites/entities/user-favorite-band.entity.js';


export default new DataSource({
  type: 'postgres',

  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),

  username:
    process.env.DB_USER ??
    process.env.DB_USERNAME ??
    'postgres',

  password: process.env.DB_PASSWORD ?? '',

  database:
    process.env.DB_NAME ??
    process.env.DB_DATABASE ??
    'oradah_db',

  entities: [
    User,
    RefreshToken,
    Role,
    Permission,

    EventType,
    BookingStatus,
    Booking,
    BookingSong,
    BookingAddon,
    Payment,
    Review,
    Band,
    BandMedia,
    Availability,
    Song,
    BandPackage,
    Addon,
    BandContact,
    PerformanceType,
    Theme,
    Style,
    EventPerformance,
    UserFavoriteBand,
  ],

  migrations: ['dist/database/migrations/*.js'],

  synchronize: false,
});
