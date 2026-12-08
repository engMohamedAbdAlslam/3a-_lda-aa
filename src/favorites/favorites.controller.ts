import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { PaginatedResult } from '../common/pagination/paginated-result.type.js';
import { CreateFavoriteDto } from './dto/create-favorite.dto.js';
import {
  CreateFavoriteResponseDto,
  FavoriteBandResponseDto,
} from './dto/favorite-band-response.dto.js';
import { FavoriteListQueryDto } from './dto/favorite-list-query.dto.js';
import { FavoritesService } from './favorites.service.js';

@ApiTags('Favorites')
@ApiBearerAuth()
@ApiExtraModels(FavoriteBandResponseDto)
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List the current user favorite bands' })
  @ApiOkResponse({
    description: 'Favorite bands retrieved successfully.',
    schema: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: { $ref: getSchemaPath(FavoriteBandResponseDto) },
        },
        total: { type: 'number', example: 3 },
        page: { type: 'number', example: 1 },
        limit: { type: 'number', example: 20 },
      },
    },
  })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: FavoriteListQueryDto,
  ): Promise<PaginatedResult<FavoriteBandResponseDto>> {
    return this.favoritesService.findAll(user.id, query);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Add a band to the current user favorites' })
  @ApiCreatedResponse({
    description: 'Band added to favorites successfully.',
    type: CreateFavoriteResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Band not found.' })
  @ApiConflictResponse({ description: 'Band already in favorites.' })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateFavoriteDto,
  ): Promise<CreateFavoriteResponseDto> {
    return this.favoritesService.add(user.id, dto);
  }

  @Delete(':bandId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a band from the current user favorites' })
  @ApiParam({ name: 'bandId', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Band removed from favorites successfully.' })
  @ApiNotFoundResponse({ description: 'Favorite not found.' })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bandId', ParseUUIDPipe) bandId: string,
  ): Promise<void> {
    await this.favoritesService.remove(user.id, bandId);
  }
}
