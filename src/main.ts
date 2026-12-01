import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { static as expressStatic } from 'express';

import { AppModule, ObserveInstrument } from './app.module.js';
import {
  SwaggerModule,
  DocumentBuilder,
} from '@nestjs/swagger';

async function bootstrap() {
  const uploadsDirectory = join(process.cwd(), 'uploads');
  const bandsUploadsDirectory = join(uploadsDirectory, 'bands');

  mkdirSync(bandsUploadsDirectory, { recursive: true });

  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.setGlobalPrefix('api/v1');

  // Serve uploaded files outside the API prefix.
  app.use('/uploads', expressStatic(uploadsDirectory));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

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
      'access-token',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api/docs', app, document);

  await app.listen(process.env.PORT ?? 3000);
}

await bootstrap();
