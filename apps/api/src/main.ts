import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

export function getConfiguredCorsOrigins() {
  const defaultOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
    'http://localhost:3000',
    'https://line-oa-bot-nu.vercel.app',
    'https://lineoa-37q9zfzvl-sasipongjiteufeus-projects.vercel.app',
    'https://treasuryline.sru.ac.th',
    'https://lineoa.ngrok.dev',
  ];

  return Array.from(new Set(`${defaultOrigins.join(',')},${process.env.CORS_ORIGINS || ''}`
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => origin.replace(/\/$/, ''))));
}

export function isAllowedVercelPreviewOrigin(origin: string) {
  try {
    const url = new URL(origin);

    if (url.protocol !== 'https:' || !url.hostname.endsWith('.vercel.app')) {
      return false;
    }

    return (
      url.hostname === 'line-oa-bot-nu.vercel.app' ||
      url.hostname.startsWith('line-oa-bot-nu-') ||
      url.hostname.startsWith('lineoa-')
    );
  } catch {
    return false;
  }
}

export function isAllowedCorsOrigin(origin: string, corsOrigins: string[]) {
  const normalizedOrigin = origin.replace(/\/$/, '');

  return (
    corsOrigins.includes(normalizedOrigin) ||
    isAllowedVercelPreviewOrigin(normalizedOrigin)
  );
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const corsOrigins = getConfiguredCorsOrigins();

  app.use((request: { url?: string }, _response: unknown, next: () => void) => {
    if (request.url === '/api') {
      request.url = '/';
    } else if (request.url?.startsWith('/api/')) {
      request.url = request.url.slice(4);
    }

    next();
  });

  app.enableCors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }

      callback(null, isAllowedCorsOrigin(origin, corsOrigins));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Accept',
      'Authorization',
      'Content-Type',
      'Origin',
      'X-Requested-With',
      'ngrok-skip-browser-warning',
      'x-dashboard-user-id',
      'x-line-signature',
    ],
    credentials: true,
    optionsSuccessStatus: 204,
  });

  await app.listen(Number(process.env.APP_PORT ?? process.env.PORT ?? 3000));
}
if (process.env.NODE_ENV !== 'test') {
  void bootstrap();
}
