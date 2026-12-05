import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { json, static as expressStatic, urlencoded } from 'express';
import compression from 'compression';
import helmet from 'helmet';

import { AppModule, ObserveInstrument } from './app.module.js';
import {
  SwaggerModule,
  DocumentBuilder,
} from '@nestjs/swagger';

function parseBoolean(value: string | undefined): boolean | undefined {
  if (value === undefined || value === '') return undefined;
  const normalized = value.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
  return undefined;
}

function parseCorsOrigins(value: string | undefined): string[] | null {
  if (!value) return null;
  const origins = value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return origins.length > 0 ? origins : null;
}

async function bootstrap() {
  const uploadsDirectory = join(process.cwd(), 'uploads');
  const bandsUploadsDirectory = join(uploadsDirectory, 'bands');

  mkdirSync(bandsUploadsDirectory, { recursive: true });

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });

  app.enableShutdownHooks();

  const trustProxy = parseBoolean(process.env.TRUST_PROXY) ?? false;
  app.set('trust proxy', trustProxy ? 1 : false);

  const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGIN);
  if (corsOrigins) {
    app.enableCors({
      origin: corsOrigins,
      credentials: true,
    });
  }

  const bodyLimit = process.env.BODY_LIMIT?.trim() || '1mb';
  app.use(json({ limit: bodyLimit }));
  app.use(urlencoded({ limit: bodyLimit, extended: true }));

  app.use(
    helmet({
      contentSecurityPolicy:
        process.env.NODE_ENV === 'production'
          ? undefined
          : {
              useDefaults: true,
              directives: {
                // Allow Swagger UI assets/docs to render in non-production.
                'script-src': ["'self'", "'unsafe-inline'"],
                'style-src': ["'self'", "'unsafe-inline'", 'https:'],
                'img-src': ["'self'", 'data:', 'https:'],
              },
            },
    }),
  );
  app.use(compression());

  app.setGlobalPrefix('api/v1', {
    exclude: ['health/live', 'health/ready'],
  });

  // Serve uploaded files outside the API prefix.
  app.use('/uploads', expressStatic(uploadsDirectory));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerEnabled =
    parseBoolean(process.env.SWAGGER_ENABLED) ?? process.env.NODE_ENV !== 'production';

  if (swaggerEnabled) {
    const config = new DocumentBuilder()
      .setTitle('3a Al Daa API')
      .setDescription('Backend API Documentation')
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'Authorization',
          in: 'header',
        },
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);

    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(process.env.PORT ?? 3000);
}

await bootstrap();
