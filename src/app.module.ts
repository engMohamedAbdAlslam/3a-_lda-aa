import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createObserveModule } from '@nestjs/observe';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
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

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        'docker/env/env.postgres',
        '.env',
      ],
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        return {
          type: 'postgres',
          host: configService.getOrThrow<string>('DB_HOST'),
          port: Number(configService.getOrThrow<string>('DB_PORT')),
          username: configService.getOrThrow<string>('DB_USER'),
          password: configService.getOrThrow<string>('DB_PASSWORD'),
          database: configService.getOrThrow<string>('DB_NAME'),
          autoLoadEntities: true,
          logging:
            configService.get<string>('DB_LOGGING') === 'true'
              ? ['query']
              : false,
          synchronize:
            configService.get<string>('DB_SYNCHRONIZE') === 'true',
        };
      },
    }),

    PrometheusModule.register(),

    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'oradah-platform-api',
    }),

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
  providers: [AppService],
})
export class AppModule {}
