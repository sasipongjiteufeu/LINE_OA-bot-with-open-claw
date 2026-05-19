import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

function getConfiguredCorsOrigins() {
  return (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const corsOrigins = getConfiguredCorsOrigins();

  app.enableCors({
    origin: corsOrigins.length ? corsOrigins : true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Authorization',
      'Content-Type',
      'ngrok-skip-browser-warning',
      'x-line-signature',
    ],
    optionsSuccessStatus: 204,
  });

  await app.listen(Number(process.env.APP_PORT ?? process.env.PORT ?? 3000));
}
bootstrap();
