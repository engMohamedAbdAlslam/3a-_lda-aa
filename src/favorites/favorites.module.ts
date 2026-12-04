import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Band } from '../bands/entities/band.entity.js';
import { FavoritesController } from './favorites.controller.js';
import { FavoritesService } from './favorites.service.js';
import { UserFavoriteBand } from './entities/user-favorite-band.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserFavoriteBand, Band])],
  controllers: [FavoritesController],
  providers: [FavoritesService],
})
export class FavoritesModule {}
