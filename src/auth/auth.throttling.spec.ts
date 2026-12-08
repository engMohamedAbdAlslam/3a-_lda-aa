import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerModule, Throttle } from '@nestjs/throttler';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { AppThrottlerGuard } from '../common/guards/app-throttler.guard.js';

@Controller('auth')
class TestAuthController {
  @Post('login')
  @Throttle({ default: { ttl: 60_000, limit: 2 } })
  @HttpCode(HttpStatus.OK)
  login() {
    return { ok: true };
  }
}

describe('Auth throttling (e2e-lite)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 100 }])],
      controllers: [TestAuthController],
      providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('rate-limits login after the configured threshold', async () => {
    const server = app.getHttpServer();

    await request(server).post('/auth/login').expect(200);
    await request(server).post('/auth/login').expect(200);
    await request(server).post('/auth/login').expect(429);
  });
});
