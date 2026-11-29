import 'reflect-metadata';
import { DataSource } from 'typeorm';

import { Permission } from './permissions/entities/permission.entity.js';
import { Role } from './roles/entities/role.entity.js';
import { User } from './users/entities/user.entity.js';
import { RefreshToken } from './auth/entities/refresh-token.entity.js';

import { Song } from './songs/entities/song.entity.js';
import { Band } from './bands/entities/band.entity.js';
import { Genre } from './genres/entities/genre.entity.js';
import { Category } from './categories/entities/category.entity.js';
import { BandMedia } from './band-media/entities/band-media.entity.js';
import { BandContact } from './band-contacts/entities/band-contact.entity.js';
import { PerformanceType } from './performance-types/entities/performance-type.entity.js';

import { EventType } from './event-types/entities/event-type.entity.js';
import { BookingStatus } from './booking-statuses/entities/booking-status.entity.js';
import { Booking } from './bookings/entities/booking.entity.js';
import { BookingSong } from './bookings/entities/booking-song.entity.js';
import { BookingAddon } from './bookings/entities/booking-addon.entity.js';
import { Payment } from './payments/entities/payment.entity.js';
import { Review } from './reviews/entities/review.entity.js';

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

    Band,
    Song,
    Genre,
    Category,
    BandMedia,
    BandContact,
    PerformanceType,

    EventType,
    BookingStatus,
    Booking,
    BookingSong,
    BookingAddon,
    Payment,
    Review,
  ],

  migrations: ['dist/database/migrations/*.js'],

  synchronize: false,
});
