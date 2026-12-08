import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Theme } from './entities/theme.entity.js';
import { Style } from './entities/style.entity.js';
import { EventPerformance } from './entities/event-performance.entity.js';
import { EventCustomizationController } from './event-customization.controller.js';
import { EventCustomizationService } from './event-customization.service.js';
import { RedisModule } from '../redis/redis.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Theme, Style, EventPerformance]),
    RedisModule,
  ],
  controllers: [EventCustomizationController],
  providers: [EventCustomizationService],
  exports: [EventCustomizationService],
})
export class EventCustomizationModule {}
