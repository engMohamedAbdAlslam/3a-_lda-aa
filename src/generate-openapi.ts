import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stringify } from 'yaml';
import { AppModule } from './app.module.js';

async function generateOpenApi() {
  const app = await NestFactory.create(AppModule, { logger: false });

  try {
    app.setGlobalPrefix('api/v1');

    const config = new DocumentBuilder()
      .setTitle('3a Al Daa API')
      .setDescription('Oradah Platform API Documentation')
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        'bearer',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);

    const metricsOperation = document.paths['/api/v1/metrics']?.get;

    if (metricsOperation) {
      metricsOperation.responses['200'] = {
        description: 'Prometheus metrics in text exposition format.',
        content: {
          'text/plain': {
            schema: {
              type: 'string',
              example: '# HELP process_cpu_user_seconds_total Total user CPU time.',
            },
          },
        },
      };
    }

document.servers = [
  {
    url: 'http://localhost:3000',
    description: 'Local development server',
  },
];
    const protectedAuthPaths = new Set([
      '/api/v1/auth/logout',
      '/api/v1/auth/me',
    ]);

    for (const [path, pathItem] of Object.entries(document.paths ?? {})) {
      if (!pathItem) continue;

      for (const operation of Object.values(pathItem)) {
        if (
          !operation ||
          typeof operation !== 'object' ||
          !('operationId' in operation)
        ) {
          continue;
        }

        const op = operation as {
          operationId?: string;
          summary?: string;
          security?: Array<Record<string, string[]>>;
        };

        if (!op.summary && op.operationId) {
          op.summary = op.operationId
            .replace(/Controller_/, '')
            .replace(/([a-z0-9])([A-Z])/g, '$1 $2');
        }

        if (op.security === undefined) {
          op.security = protectedAuthPaths.has(path)
            ? [{ bearer: [] }]
            : [];
        }
      }
    }

    const docsDirectory = join(process.cwd(), 'docs');
    mkdirSync(docsDirectory, { recursive: true });

    writeFileSync(
      join(docsDirectory, 'openapi.json'),
      JSON.stringify(document, null, 2) + '\n',
      'utf8',
    );

    writeFileSync(
      join(docsDirectory, 'openapi.yaml'),
      stringify(document),
      'utf8',
    );

    console.log('OpenAPI files generated successfully.');
  } finally {
    await app.close();
  }
}

generateOpenApi().catch((error) => {
  console.error('OpenAPI generation failed:', error);
  process.exitCode = 1;
});
