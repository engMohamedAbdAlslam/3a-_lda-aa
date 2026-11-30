import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RolesModule } from '../roles/roles.module.js';
import { Band } from './entities/band.entity.js';
import { BandMedia } from './entities/band-media.entity.js';
import { Song } from './entities/song.entity.js';
import { BandPackage } from './entities/band-package.entity.js';
import { Addon } from './entities/addon.entity.js';
import { BandContact } from './entities/band-contact.entity.js';
import { PerformanceType } from './entities/performance-type.entity.js';
import { BandsController } from './bands.controller.js';
import { BandsService } from './bands.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Band, BandMedia, Song, BandPackage, Addon, BandContact, PerformanceType,
    ]),
    RolesModule,
  ],
  controllers: [BandsController],
  providers: [BandsService],
  exports: [BandsService],
})
export class BandsModule {}
