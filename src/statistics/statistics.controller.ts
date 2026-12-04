import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HomeStatisticsResponseDto } from './dto/home-statistics-response.dto.js';
import { StatisticsService } from './statistics.service.js';

@ApiTags('Statistics')
@Controller('statistics')
export class StatisticsController {
  constructor(private readonly statisticsService: StatisticsService) {}

  @Get('home')
  @ApiOperation({ summary: 'Get public home page statistics' })
  @ApiOkResponse({
    description: 'Home statistics retrieved successfully.',
    type: HomeStatisticsResponseDto,
  })
  getHomeStatistics(): Promise<HomeStatisticsResponseDto> {
    return this.statisticsService.getHomeStatistics();
  }
}
