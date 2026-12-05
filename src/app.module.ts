import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createObserveModule } from '@nestjs/observe';
import { ScheduleModule } from '@nestjs/schedule';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';
import { ThrottlerModule } from '@nestjs/throttler';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AppThrottlerGuard } from './common/guards/app-throttler.guard.js';
import { HealthModule } from './health/health.module.js';
import { envValidationSchema } from './config/env.validation.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { PermissionsModule } from './permissions/permissions.module.js';
import { RolesModule } from './roles/roles.module.js';
import { EventTypesModule } from './event-types/event-types.module.js';
import { BookingStatusesModule } from './booking-statuses/booking-statuses.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { BandsModule } from './bands/bands.module.js';
import { EventCustomizationModule } from './event-customization/event-customization.module.js';
import { FavoritesModule } from './favorites/favorites.module.js';
import { StatisticsModule } from './statistics/statistics.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

function readPositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function readNonNegativeInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : fallback;
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        'docker/env/env.postgres',
        '.env',
      ],
      validationSchema: envValidationSchema,
    }),

    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        throttlers: [
          {
            name: 'default',
            ttl: readPositiveInt(configService.get<string>('THROTTLE_TTL_MS'), 60_000),
            limit: readPositiveInt(configService.get<string>('THROTTLE_LIMIT'), 100),
          },
        ],
      }),
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const poolMax = readPositiveInt(configService.get<string>('DB_POOL_MAX'), 20);
        const idleTimeoutMillis = readNonNegativeInt(
          configService.get<string>('DB_POOL_IDLE_TIMEOUT_MS'),
          30_000,
        );
        const connectionTimeoutMillis = readNonNegativeInt(
          configService.get<string>('DB_POOL_CONNECTION_TIMEOUT_MS'),
          5_000,
        );
        const statementTimeoutMs = readNonNegativeInt(
          configService.get<string>('DB_STATEMENT_TIMEOUT_MS'),
          10_000,
        );
        const maxQueryExecutionTime = readNonNegativeInt(
          configService.get<string>('DB_SLOW_QUERY_MS'),
          1_000,
        );

        return {
          type: 'postgres',
          host: configService.getOrThrow<string>('DB_HOST'),
          port: Number(configService.getOrThrow<string>('DB_PORT')),
          username: configService.getOrThrow<string>('DB_USER'),
          password: configService.getOrThrow<string>('DB_PASSWORD'),
          database: configService.getOrThrow<string>('DB_NAME'),
          autoLoadEntities: true,
          maxQueryExecutionTime,
          extra: {
            max: poolMax,
            idleTimeoutMillis,
            connectionTimeoutMillis,
            // App connections only (not migrations/data-source.ts).
            statement_timeout: statementTimeoutMs,
          },
          logging:
            configService.get<string>('DB_LOGGING') === 'true'
              ? ['query', 'error', 'warn']
              : ['error', 'warn'],
          synchronize:
            configService.get<string>('DB_SYNCHRONIZE') === 'true',
        };
      },
    }),

    PrometheusModule.register(),

    ScheduleModule.forRoot(),

    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'oradah-platform-api',
    }),

    HealthModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    EventTypesModule,
    BookingStatusesModule,
    BookingsModule,
    BandsModule,
    EventCustomizationModule,
    PaymentsModule,
    ReviewsModule,
    FavoritesModule,
    StatisticsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
  ],
})
export class AppModule {}
