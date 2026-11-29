import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Band } from './entities/band.entity.js';
import { Song } from '../songs/entities/song.entity.js';
import { Genre } from '../genres/entities/genre.entity.js';
import { Category } from '../categories/entities/category.entity.js';
import { BandMedia } from '../band-media/entities/band-media.entity.js';
import { BandContact } from '../band-contacts/entities/band-contact.entity.js';
import { PerformanceType } from '../performance-types/entities/performance-type.entity.js';

import { BandsController } from './bands.controller.js';
import { BandsService } from './bands.service.js';
import { AdminGuard } from '../common/guards/admin.guard.js';
import { RedisModule } from '../redis/redis.module.js';
@Module({
  imports: [
    RedisModule,
    TypeOrmModule.forFeature([
      Band,
      Song,
      Genre,
      Category,
      BandMedia,
      BandContact,
      PerformanceType,
    ]),
  ],
  controllers: [BandsController],
  providers: [BandsService, AdminGuard],
})
export class BandsModule {}
