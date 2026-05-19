import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.enableCors();
  await app.listen(Number(process.env.APP_PORT ?? process.env.PORT ?? 3000));
}
bootstrap();
