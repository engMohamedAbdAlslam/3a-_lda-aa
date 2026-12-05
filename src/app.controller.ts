import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @SkipThrottle()
  @ApiOkResponse({ description: 'API is running.', schema: { type: 'string', example: 'Hello World' } })
  getHello(): string {
    return this.appService.getHello();
  }
}
